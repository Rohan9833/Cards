import Foundation
import Network

/// Scanner side. Browses `_carddisplay._tcp`, connects ONLY to a Display whose
/// advertised mode equals `scannerKey`, then verifies the mode again over TCP.
///
/// ROOT CAUSE of `metadata: <none>`: `NWBrowser.Descriptor.bonjour(...)` never
/// delivers TXT records. `NWBrowser.Descriptor.bonjourWithTXTRecord(...)` must be
/// used to receive them in `NWBrowser.Result.metadata`.
///
/// Mode isolation (all available signals must agree, at least one is required):
///   1. TXT record        mode=<mode>
///   2. Service name tag  "Card Display [<mode>]"
///   3. TCP handshake     Display's first message must be
///                        {"type":"bonjour-hello","role":"display","mode":<mode>}
///      `onConnectionReady` fires only after this check passes.
///
/// Reliability additions in this revision:
///   - Heartbeat: after the handshake, if the Display's hello advertises
///     `"heartbeat": 1`, the Scanner sends `{"type":"bonjour-ping","seq":N}`
///     every `heartbeatInterval` seconds and drops the connection if no
///     `bonjour-pong` arrives for `heartbeatTimeout` seconds. Ping/pong are
///     handled internally and never reach `onMessage`.
///   - Endpoint blocks after a failed verification are TEMPORARY and expire,
///     so a Display that keeps advertising is retried. Mode validation is
///     unchanged: a mismatched Display never becomes "ready".
///   - Discovery events no longer bypass the reconnect backoff.
///   - Endpoints whose attempts keep failing are tried after healthier ones
///     (helps with duplicate / ghost Bonjour registrations).
///   - Backoff has jitter; browser restarts use bounded exponential backoff.
///   - A repeated `.ready` can no longer start a second handshake or receive loop.
///   - An established connection stuck in `.waiting` is dropped after a grace period.
final class BonjourBrowserService {

    static let shared = BonjourBrowserService()

    // MARK: - Protocol constants (MUST match BonjourSignalingService.swift)

    static let serviceType = "_carddisplay._tcp"
    static let serviceBaseName = "Card Display"
    static let txtModeKey = "mode"
    static let supportedModes: Set<String> = [
        "rotate",
        "sequence",
        "equalizer",
        "remove",
        "animation",
        "puzzle",
        "questionnaire"
    ]

    private static let helloType = "bonjour-hello"
    private static let pingType = "bonjour-ping"
    private static let pongType = "bonjour-pong"
    private static let protocolVersion = 1

    private static let attemptTimeout: TimeInterval = 10
    private static let waitingGrace: TimeInterval = 10

    /// Heartbeat configuration (seconds).
    private static let heartbeatInterval: TimeInterval = 4
    private static let heartbeatTimeout: TimeInterval = 15

    private static let reconnectBaseDelay: TimeInterval = 1
    private static let reconnectMaxDelay: TimeInterval = 8
    private static let browserRestartBaseDelay: TimeInterval = 2
    private static let browserRestartMaxDelay: TimeInterval = 30

    /// How long an endpoint stays blocked after it failed verification.
    private static let endpointBlockDuration: TimeInterval = 20

    private static let maxBufferedBytes = 1_048_576

    /// Extracts the mode from "Card Display [rotate]" or "Card Display [rotate] (2)".
    static func mode(fromServiceName name: String) -> String? {

        guard name.hasPrefix(serviceBaseName),
              let open = name.firstIndex(of: "["),
              let close = name[open...].firstIndex(of: "]") else {
            return nil
        }

        let tag = String(name[name.index(after: open)..<close])

        return tag.isEmpty ? nil : tag
    }

    // MARK: - State (only touched on `queue`)

    private let queue = DispatchQueue(label: "bonjour.browser")

    private var browser: NWBrowser?
    private var connection: NWConnection?
    private var scannerKey: String?
    private var receiveBuffer = Data()

    private var shouldRun = false
    private var currentEndpoint: NWEndpoint?
    private var matchingEndpoints: [NWEndpoint] = []

    /// Endpoint -> uptime (ns) at which the block expires.
    private var blockedEndpoints: [NWEndpoint: UInt64] = [:]
    /// Endpoint -> consecutive failed attempts (used to rank candidates).
    private var failureCounts: [NWEndpoint: Int] = [:]

    private var isHandshakeComplete = false
    private var handshakeBegun = false
    private var reconnectAttempts = 0
    private var browserRestartAttempts = 0

    private var heartbeatEnabled = false
    private var heartbeatSeq = 0
    private var lastPongUptime: UInt64 = 0

    private var attemptTimeoutWork: DispatchWorkItem?
    private var waitingGraceWork: DispatchWorkItem?
    private var pingTimerWork: DispatchWorkItem?
    private var pongTimeoutWork: DispatchWorkItem?
    private var reconnectWork: DispatchWorkItem?
    private var browserRestartWork: DispatchWorkItem?

    /// True only after the mode handshake succeeded.
    private(set) var isConnected = false

    var onDisplayFound: ((NWEndpoint) -> Void)?
    var onDisplayLost: (() -> Void)?
    var onConnectionReady: (() -> Void)?
    var onConnectionLost: (() -> Void)?
    var onMessage: (([String: Any]) -> Void)?

    private init() {}

    // MARK: - Helpers

    private func nowUptime() -> UInt64 {
        return DispatchTime.now().uptimeNanoseconds
    }

    /// base + up to 25% jitter.
    private func jittered(_ base: TimeInterval) -> TimeInterval {
        return base + Double.random(in: 0...(base * 0.25))
    }

    // MARK: - Start

    func start(scannerKey: String) {
        queue.async {
            self.startOnQueue(scannerKey: scannerKey)
        }
    }

    private func startOnQueue(scannerKey requestedKey: String) {

        guard Self.supportedModes.contains(requestedKey) else {
            print(
                "[Scanner Bonjour] Refusing to start: unsupported mode '\(requestedKey)'. Supported:",
                Self.supportedModes.sorted()
            )
            return
        }

        if browser != nil {

            if scannerKey == requestedKey {
                print("[Scanner Bonjour] Browser already running")
                return
            }

            print(
                "[Scanner Bonjour] Mode changed \(scannerKey ?? "nil") -> \(requestedKey). Restarting browser."
            )

            // teardown() cancels the connection and every timer, including
            // heartbeat timers, before the new session starts.
            if teardown() {
                onConnectionLost?()
            }
        }

        scannerKey = requestedKey
        shouldRun = true
        reconnectAttempts = 0
        browserRestartAttempts = 0
        blockedEndpoints.removeAll()
        failureCounts.removeAll()

        startBrowser()
    }

    private func startBrowser() {

        guard browser == nil,
              let scannerKey = scannerKey else {
            return
        }

        print("[Scanner Bonjour] Starting browser for mode: \(scannerKey)")

        let parameters = NWParameters.tcp
        parameters.includePeerToPeer = true

        // FIX: `.bonjour(...)` never returns TXT metadata.
        // `.bonjourWithTXTRecord(...)` (iOS 13+) does.
        let browser = NWBrowser(
            for: .bonjourWithTXTRecord(
                type: Self.serviceType,
                domain: nil
            ),
            using: parameters
        )

        browser.stateUpdateHandler = { [weak self, weak browser] state in

            guard let self = self else { return }

            let isCurrent =
                browser != nil && self.browser === browser

            switch state {
            case .setup:
                print("[Scanner Bonjour] Browser setup")

            case .ready:
                print("[Scanner Bonjour] Browser ready")

                if isCurrent {
                    self.browserRestartAttempts = 0
                }

            case .waiting(let error):
                print("[Scanner Bonjour] Browser waiting:", error)
                print(
                    "[Scanner Bonjour] If this persists: Settings > Privacy & Security > Local Network > enable this app, and confirm Info.plist has NSBonjourServices (_carddisplay._tcp) and NSLocalNetworkUsageDescription."
                )

            case .failed(let error):
                print("[Scanner Bonjour] Browser failed:", error)

                guard isCurrent else { return }

                self.handleBrowserFailure()

            case .cancelled:
    print("[Scanner Bonjour] Browser cancelled")

    guard isCurrent else {
        return
    }

    // Our own suspend/stop operations intentionally cancel the browser.
    // In those cases shouldRun is either false or the browser was already
    // cleared before cancellation.
    //
    // If cancellation happens unexpectedly while the service should still
    // be running, release the stale browser reference and recover.
    self.browser = nil

    guard self.shouldRun else {
        return
    }

    self.handleBrowserFailure()

            @unknown default:
                print("[Scanner Bonjour] Unknown browser state")
            }
        }

        browser.browseResultsChangedHandler = {
            [weak self, weak browser] results, changes in

            guard let self = self,
                  let browser = browser,
                  self.browser === browser else {
                return
            }

            self.handleBrowseResults(results, changes: changes)
        }

        self.browser = browser
        browser.start(queue: queue)
    }

    private func handleBrowserFailure() {

        browser?.cancel()
        browser = nil

        if connection == nil {
            onDisplayLost?()
        }

        guard shouldRun else { return }

        browserRestartWork?.cancel()

        let exponent = min(browserRestartAttempts, 5)

        let base = min(
            Self.browserRestartBaseDelay * pow(2.0, Double(exponent)),
            Self.browserRestartMaxDelay
        )

        let delay = jittered(base)

        browserRestartAttempts += 1

        print(
            "[Scanner Bonjour] Browser restart in \(String(format: "%.1f", delay))s (attempt \(browserRestartAttempts))"
        )

        let work = DispatchWorkItem { [weak self] in

            guard let self = self,
                  self.shouldRun,
                  self.browser == nil else {
                return
            }

            self.browserRestartWork = nil

            print("[Scanner Bonjour] Restarting browser after failure")

            self.startBrowser()
        }

        browserRestartWork = work

        queue.asyncAfter(
            deadline: .now() + delay,
            execute: work
        )
    }

    // MARK: - Discovery

    private func handleBrowseResults(
        _ results: Set<NWBrowser.Result>,
        changes: Set<NWBrowser.Result.Change>
    ) {

        guard let expectedMode = scannerKey else {
            print("[Scanner Bonjour] Ignoring results: browser is stopped")
            return
        }

        print(
            "[Scanner Bonjour] Results changed. Count:",
            results.count,
            "changes:",
            changes.count
        )

        for change in changes {
            print("[Scanner Bonjour] Change:", change)
        }

        var matches: [NWEndpoint] = []

        for result in results {

            print("[Scanner Bonjour] Endpoint:", result.endpoint)
            print("[Scanner Bonjour] Raw metadata:", result.metadata)

            let verdict = evaluate(result, expectedMode: expectedMode)

            if verdict.matches {
                print("[Scanner Bonjour] Matching Display found:", verdict.summary)
                matches.append(result.endpoint)
            } else {
                print("[Scanner Bonjour] Skipping service:", verdict.summary)
            }
        }

        matchingEndpoints = matches

        let presentEndpoints = Set(results.map { $0.endpoint })

        // Forget blocks and failure history for services that have
        // disappeared, so a restarted Display is retried immediately.
        blockedEndpoints = blockedEndpoints.filter {
            presentEndpoints.contains($0.key)
        }

        failureCounts = failureCounts.filter {
            presentEndpoints.contains($0.key)
        }

        // Strict isolation: if the service we are connected to is still
        // advertised but no longer verifies for our mode, drop it.
        if let current = currentEndpoint,
           let activeConnection = connection,
           presentEndpoints.contains(current),
           !matches.contains(current) {

            rejectConnection(
                activeConnection,
                reason: "connected service no longer advertises mode '\(expectedMode)'"
            )

            return
        }

        if let target = chooseTarget(from: matches) {
            onDisplayFound?(target)
            requestConnect(to: target)
            return
        }

        if !matches.isEmpty {
            print(
                "[Scanner Bonjour] Matching Display(s) found but all are temporarily blocked for mode:",
                expectedMode
            )
            return
        }

        print(
            "[Scanner Bonjour] No verified Display found for mode:",
            expectedMode
        )

        if connection == nil {
            onDisplayLost?()
        }
    }

    /// Decides whether a browse result is a Display for `expectedMode`.
    /// Every available signal must agree, and at least one must exist.
    private func evaluate(
        _ result: NWBrowser.Result,
        expectedMode: String
    ) -> (matches: Bool, summary: String) {

        var txtMode: String?
        var nameMode: String?
        var txtDescription = "absent"

        switch result.metadata {

        case .bonjour(let txtRecord):
            txtMode = txtRecord[Self.txtModeKey]
            txtDescription = txtMode == nil
                ? "present, no '\(Self.txtModeKey)' key"
                : "present"
            print("[Scanner Bonjour] TXT metadata: \(txtRecord)")

        default:
            print("[Scanner Bonjour] No TXT metadata on this result")
        }

        if case .service(let name, let type, let domain, _) = result.endpoint {
            print(
                "[Scanner Bonjour] Service name: '\(name)' type: \(type) domain: \(domain)"
            )
            nameMode = Self.mode(fromServiceName: name)
        }

        let txtLabel = txtMode ?? "-"
        let nameLabel = nameMode ?? "-"

        var claims: [String] = []
        if let txtMode = txtMode { claims.append(txtMode) }
        if let nameMode = nameMode { claims.append(nameMode) }

        guard !claims.isEmpty else {
            return (
                false,
                "no mode advertised (TXT: \(txtDescription), name tag: absent). Expected '\(expectedMode)'"
            )
        }

        guard claims.allSatisfy({ $0 == expectedMode }) else {
            return (
                false,
                "mode mismatch (txt: \(txtLabel), name: \(nameLabel)). Expected '\(expectedMode)'"
            )
        }

        return (
            true,
            "verified (txt: \(txtLabel), name: \(nameLabel))"
        )
    }

    // MARK: - Endpoint blocking and selection

    /// True while `endpoint` is inside its temporary block window. Expired
    /// blocks are removed here.
    private func isBlocked(_ endpoint: NWEndpoint) -> Bool {

        guard let until = blockedEndpoints[endpoint] else {
            return false
        }

        if nowUptime() >= until {
            blockedEndpoints.removeValue(forKey: endpoint)
            print("[Scanner Bonjour] Block expired. Endpoint can be retried:", endpoint)
            return false
        }

        return true
    }

    private func blockTemporarily(_ endpoint: NWEndpoint, reason: String) {

        let duration = Self.endpointBlockDuration

        blockedEndpoints[endpoint] =
            nowUptime() + UInt64(duration * 1_000_000_000)

        print(
            "[Scanner Bonjour] Blocking endpoint for \(Int(duration))s: \(endpoint) (\(reason))"
        )
    }

    /// Prefers the endpoint we are already connected to, otherwise the
    /// non-blocked match with the fewest recent failures (ties sorted for
    /// determinism).
    private func chooseTarget(
        from candidates: [NWEndpoint]
    ) -> NWEndpoint? {

        if let current = currentEndpoint,
           candidates.contains(current) {
            return current
        }

        return candidates
            .filter { !isBlocked($0) }
            .sorted { lhs, rhs in
                let lhsFailures = failureCounts[lhs] ?? 0
                let rhsFailures = failureCounts[rhs] ?? 0

                if lhsFailures != rhsFailures {
                    return lhsFailures < rhsFailures
                }

                return String(describing: lhs) < String(describing: rhs)
            }
            .first
    }

    // MARK: - Connect

    /// Entry point for discovery events. While a backoff retry is pending the
    /// timer owns the next attempt, so discovery churn cannot bypass the backoff.
    private func requestConnect(to endpoint: NWEndpoint) {

        if connection == nil, reconnectWork != nil {
            print(
                "[Scanner Bonjour] Backoff retry pending. Waiting for the timer before reconnecting."
            )
            return
        }

        connect(to: endpoint)
    }

    private func connect(to endpoint: NWEndpoint) {

        if let existing = connection {
            switch existing.state {
            case .setup, .preparing, .waiting, .ready:
                print("[Scanner Bonjour] Connection already exists")
                return

            case .failed, .cancelled:
                cancelConnectionTimers()
                existing.cancel()
                connection = nil

            @unknown default:
                cancelConnectionTimers()
                existing.cancel()
                connection = nil
            }
        }

        print("[Scanner Bonjour] Connecting to Display:", endpoint)

        let tcpOptions = NWProtocolTCP.Options()
        tcpOptions.enableKeepalive = true
        tcpOptions.keepaliveIdle = 5
        tcpOptions.keepaliveInterval = 2
        tcpOptions.keepaliveCount = 3
        tcpOptions.noDelay = true

        let parameters = NWParameters(tls: nil, tcp: tcpOptions)
        parameters.includePeerToPeer = true

        let newConnection = NWConnection(to: endpoint, using: parameters)

        // A new connection starts with a clean slate: no timers from a
        // previous connection may survive.
        cancelConnectionTimers()

        connection = newConnection
        currentEndpoint = endpoint
        receiveBuffer.removeAll()
        isConnected = false
        isHandshakeComplete = false
        handshakeBegun = false
        heartbeatEnabled = false

        reconnectWork?.cancel()
        reconnectWork = nil

        scheduleAttemptTimeout(for: newConnection)

        newConnection.stateUpdateHandler = { [weak self, weak newConnection] state in
            guard let self = self,
                  let connection = newConnection,
                  self.connection === connection else {
                return
            }

            self.handleConnectionState(state, for: connection)
        }

        newConnection.start(queue: queue)
    }

    private func handleConnectionState(
        _ state: NWConnection.State,
        for connection: NWConnection
    ) {

        switch state {
        case .setup:
            print("[Scanner Bonjour] Connection setup")

        case .preparing:
            print("[Scanner Bonjour] Connection preparing")

        case .waiting(let error):
            print("[Scanner Bonjour] Connection waiting:", error)

            // Before the handshake the attempt timeout covers this. After it,
            // make sure a connection that never recovers is dropped.
            if isHandshakeComplete {
                scheduleWaitingGrace(for: connection)
            }

        case .ready:
            print("[Scanner Bonjour] Connection ready (TCP). Starting handshake.")

            cancelWaitingGrace()

            // isConnected / onConnectionReady are deferred until the Display's
            // hello has been validated (see handleHandshakeMessage).
            beginHandshake(on: connection)

        case .failed(let error):
            print("[Scanner Bonjour] Connection failed:", error)
            connectionDidEnd(connection, reason: "connection failed: \(error)")

        case .cancelled:
            print("[Scanner Bonjour] Connection cancelled")
            connectionDidEnd(connection, reason: "connection cancelled")

        @unknown default:
            break
        }
    }

    /// Clears the active connection, reports `onConnectionLost` only if it had
    /// become ready, and schedules a reconnect while the browser is running.
    private func connectionDidEnd(
        _ ended: NWConnection,
        reason: String
    ) {

        guard connection === ended else {
            return
        }

        let wasEstablished = isHandshakeComplete
        let endedEndpoint = currentEndpoint

        print(
            "[Scanner Bonjour] Disconnect: reason=\(reason) endpoint=\(endedEndpoint.map { String(describing: $0) } ?? "unknown") established=\(wasEstablished)"
        )

        cancelConnectionTimers()

        connection = nil
        currentEndpoint = nil
        receiveBuffer.removeAll()
        isConnected = false
        isHandshakeComplete = false
        handshakeBegun = false
        heartbeatEnabled = false

        ended.cancel()

        if !wasEstablished, let endpoint = endedEndpoint {
            failureCounts[endpoint, default: 0] += 1
        }

        if wasEstablished {
            onConnectionLost?()
        } else {
            print("[Scanner Bonjour] Connection ended before handshake completed (not reported)")
        }

        scheduleReconnect()
    }

    private func cancelConnectionTimers() {
        cancelAttemptTimeout()
        cancelWaitingGrace()
        cancelPingTimer()
        cancelPongTimeout()
    }

    // MARK: - Handshake

    private func beginHandshake(on connection: NWConnection) {

        guard let scannerKey = scannerKey else {
            connectionDidEnd(connection, reason: "no scanner mode set")
            return
        }

        // A connection can go ready -> waiting -> ready. Never start a second
        // handshake or a second receive loop on the same connection.
        guard !handshakeBegun else {
            print("[Scanner Bonjour] Handshake already started on this connection. Ignoring repeated ready.")
            return
        }

        handshakeBegun = true

        let hello: [String: Any] = [
            "type": Self.helloType,
            "role": "scanner",
            "mode": scannerKey,
            "protocol": Self.protocolVersion
        ]

        writeFramed(hello, on: connection) { [weak self, weak connection] error in

            guard let error = error,
                  let self = self,
                  let connection = connection else {
                return
            }

            print("[Scanner Bonjour] Failed to send hello:", error)

            self.connectionDidEnd(connection, reason: "failed to send hello: \(error)")
        }

        receiveNextMessage(on: connection)
    }

    private func handleHandshakeMessage(
        _ message: [String: Any],
        on connection: NWConnection
    ) {

        guard (message["type"] as? String) == Self.helloType else {
            rejectConnection(
                connection,
                reason: "first message was not a hello (type: \(message["type"] as? String ?? "missing"))"
            )
            return
        }

        let remoteRole = message["role"] as? String
        let remoteMode = message["mode"] as? String

        guard remoteRole == "display" else {
            rejectConnection(
                connection,
                reason: "unexpected role '\(remoteRole ?? "missing")'"
            )
            return
        }

        guard let scannerKey = scannerKey,
              remoteMode == scannerKey else {
            rejectConnection(
                connection,
                reason: "Display mode '\(remoteMode ?? "missing")' does not match Scanner mode '\(self.scannerKey ?? "missing")'"
            )
            return
        }

        if let remoteProtocol = message["protocol"] as? Int,
           remoteProtocol != Self.protocolVersion {
            print(
                "[Scanner Bonjour] WARNING: Display protocol \(remoteProtocol) != Scanner protocol \(Self.protocolVersion)"
            )
        }

        isHandshakeComplete = true
        isConnected = true
        reconnectAttempts = 0
        cancelAttemptTimeout()

        // This endpoint just proved itself: clear its penalties.
        if let endpoint = currentEndpoint {
            blockedEndpoints.removeValue(forKey: endpoint)
            failureCounts.removeValue(forKey: endpoint)
        }

        print(
            "[Scanner Bonjour] Handshake OK: Display mode '\(scannerKey)' matches Scanner mode"
        )

        onConnectionReady?()

        // Only ping a Display that says it understands pings. An older Display
        // would forward them to its application message handler.
        let displaySupportsHeartbeat =
            (message["heartbeat"] as? Int ?? 0) >= 1

        if displaySupportsHeartbeat {
            startHeartbeat(on: connection)
        } else {
            print(
                "[Scanner Bonjour] Display did not advertise heartbeat support. Heartbeat disabled (TCP keepalive only)."
            )
        }
    }

    /// Drops a connection that failed verification and blocks that endpoint
    /// TEMPORARILY (the block expires and the endpoint is retried while its
    /// service stays advertised).
    private func rejectConnection(
        _ rejected: NWConnection,
        reason: String
    ) {

        print("[Scanner Bonjour] Rejecting Display connection: \(reason)")

        let wasEstablished = isHandshakeComplete

        if connection === rejected,
           let endpoint = currentEndpoint {
            blockTemporarily(endpoint, reason: reason)
        }

        cancelConnectionTimers()

        if connection === rejected {
            connection = nil
            currentEndpoint = nil
        }

        receiveBuffer.removeAll()
        isConnected = false
        isHandshakeComplete = false
        handshakeBegun = false
        heartbeatEnabled = false

        rejected.cancel()

        if wasEstablished {
            onConnectionLost?()
        }

        scheduleReconnect()
    }

    // MARK: - Heartbeat

    private func startHeartbeat(on connection: NWConnection) {

        heartbeatEnabled = true
        heartbeatSeq = 0
        lastPongUptime = nowUptime()

        print(
            "[Scanner Bonjour] Heartbeat started (interval \(Self.heartbeatInterval)s, timeout \(Self.heartbeatTimeout)s)"
        )

        sendPing(on: connection)
        schedulePingTimer(for: connection)
        schedulePongTimeout(for: connection)
    }

    private func sendPing(on connection: NWConnection) {

        // If the connection is not ready (e.g. waiting), skip the write. The
        // pong timeout still fires if the connection never recovers.
        guard connection.state == .ready else {
            return
        }

        heartbeatSeq += 1

        let ping: [String: Any] = [
            "type": Self.pingType,
            "seq": heartbeatSeq
        ]

        writeFramed(ping, on: connection) { [weak self, weak connection] error in

            guard let error = error,
                  let self = self,
                  let connection = connection else {
                return
            }

            self.connectionDidEnd(
                connection,
                reason: "failed to send heartbeat ping: \(error)"
            )
        }
    }

    private func schedulePingTimer(for watched: NWConnection) {

        cancelPingTimer()

        let work = DispatchWorkItem { [weak self, weak watched] in

            guard let self = self,
                  let watched = watched,
                  self.connection === watched,
                  self.isHandshakeComplete,
                  self.heartbeatEnabled else {
                return
            }

            self.sendPing(on: watched)
            self.schedulePingTimer(for: watched)
        }

        pingTimerWork = work

        queue.asyncAfter(
            deadline: .now() + Self.heartbeatInterval,
            execute: work
        )
    }

    private func cancelPingTimer() {
        pingTimerWork?.cancel()
        pingTimerWork = nil
    }

    /// One-shot timer restarted by every pong. It only fires if no pong
    /// arrives for `heartbeatTimeout` seconds.
    private func schedulePongTimeout(for watched: NWConnection) {

        cancelPongTimeout()

        let work = DispatchWorkItem { [weak self, weak watched] in

            guard let self = self,
                  let watched = watched,
                  self.connection === watched,
                  self.isHandshakeComplete,
                  self.heartbeatEnabled else {
                return
            }

            let now = self.nowUptime()

            let silentNanos: UInt64 =
                now >= self.lastPongUptime
                ? now - self.lastPongUptime
                : 0

            let silentSeconds = Double(silentNanos) / 1_000_000_000

            print(
                "[Scanner Bonjour] Heartbeat timeout: no pong for \(String(format: "%.1f", silentSeconds))s"
            )

            self.connectionDidEnd(
                watched,
                reason: "heartbeat timeout (no pong for \(String(format: "%.1f", silentSeconds))s)"
            )
        }

        pongTimeoutWork = work

        queue.asyncAfter(
            deadline: .now() + Self.heartbeatTimeout,
            execute: work
        )
    }

    private func cancelPongTimeout() {
        pongTimeoutWork?.cancel()
        pongTimeoutWork = nil
    }

    private func handlePong(on connection: NWConnection) {

        guard heartbeatEnabled else {
            return
        }

        lastPongUptime = nowUptime()
        schedulePongTimeout(for: connection)
    }

    // MARK: - Waiting grace

    private func scheduleWaitingGrace(for watched: NWConnection) {

        cancelWaitingGrace()

        let work = DispatchWorkItem { [weak self, weak watched] in

            guard let self = self,
                  let watched = watched,
                  self.connection === watched,
                  watched.state != .ready else {
                return
            }

            self.connectionDidEnd(
                watched,
                reason: "connection stayed in waiting for \(Self.waitingGrace)s"
            )
        }

        waitingGraceWork = work

        queue.asyncAfter(
            deadline: .now() + Self.waitingGrace,
            execute: work
        )
    }

    private func cancelWaitingGrace() {
        waitingGraceWork?.cancel()
        waitingGraceWork = nil
    }

    // MARK: - Timeouts and reconnect

    private func scheduleAttemptTimeout(for connection: NWConnection) {

        cancelAttemptTimeout()

        let work = DispatchWorkItem { [weak self, weak connection] in

            guard let self = self,
                  let connection = connection,
                  self.connection === connection,
                  !self.isHandshakeComplete else {
                return
            }

            print(
                "[Scanner Bonjour] Connection attempt timed out after \(Self.attemptTimeout)s (state: \(connection.state))"
            )

            self.connectionDidEnd(
                connection,
                reason: "connection attempt timed out after \(Self.attemptTimeout)s"
            )
        }

        attemptTimeoutWork = work

        queue.asyncAfter(
            deadline: .now() + Self.attemptTimeout,
            execute: work
        )
    }

    private func cancelAttemptTimeout() {
        attemptTimeoutWork?.cancel()
        attemptTimeoutWork = nil
    }

    private func scheduleReconnect() {

        guard shouldRun,
              browser != nil else {
            return
        }

        reconnectWork?.cancel()

        let exponent = min(reconnectAttempts, 10)

        let base = min(
            Self.reconnectBaseDelay * pow(2.0, Double(exponent)),
            Self.reconnectMaxDelay
        )

        let delay = jittered(base)

        reconnectAttempts += 1

        print(
            "[Scanner Bonjour] Will retry in \(String(format: "%.1f", delay))s (attempt \(reconnectAttempts))"
        )

        let work = DispatchWorkItem { [weak self] in

            guard let self = self else {
                return
            }

            // Always release the slot first so a stale non-nil reference can
            // never suppress future reconnects.
            self.reconnectWork = nil

            guard self.shouldRun,
                  self.connection == nil else {
                return
            }

            self.attemptConnectToBestMatch()
        }

        reconnectWork = work

        queue.asyncAfter(
            deadline: .now() + delay,
            execute: work
        )
    }

    private func attemptConnectToBestMatch() {

        guard connection == nil else {
            return
        }

        if let target = chooseTarget(from: matchingEndpoints) {
            print("[Scanner Bonjour] Reconnecting to Display:", target)
            connect(to: target)
            return
        }

        if !matchingEndpoints.isEmpty {
            // Every matching service is inside a temporary block. Keep the
            // (bounded) retry loop alive so the endpoint is retried as soon
            // as its block expires.
            print("[Scanner Bonjour] All matching Displays are temporarily blocked. Will check again.")
            scheduleReconnect()
            return
        }

        print("[Scanner Bonjour] No verified Display available to reconnect to")
        onDisplayLost?()
    }

    // MARK: - Receive

    private func receiveNextMessage(on connection: NWConnection) {
        connection.receive(
            minimumIncompleteLength: 1,
            maximumLength: 64 * 1024
        ) { [weak self, weak connection] data, _, isComplete, error in

            guard let self = self,
                  let connection = connection,
                  self.connection === connection else {
                return
            }

            if let error = error {
                print("[Scanner Bonjour] Receive error:", error)
                self.connectionDidEnd(connection, reason: "receive error: \(error)")
                return
            }

            if let data = data, !data.isEmpty {
                self.receiveBuffer.append(data)

                if self.receiveBuffer.count > Self.maxBufferedBytes {
                    print("[Scanner Bonjour] Receive buffer exceeded limit without a newline. Dropping connection.")
                    self.connectionDidEnd(
                        connection,
                        reason: "receive buffer exceeded limit without a newline"
                    )
                    return
                }

                self.processReceiveBuffer()
            }

            if isComplete {
                print("[Scanner Bonjour] Display connection closed")
                self.connectionDidEnd(connection, reason: "Display closed the connection")
                return
            }

            // processReceiveBuffer() may have rejected this connection.
            guard self.connection === connection else {
                return
            }

            self.receiveNextMessage(on: connection)
        }
    }

    private func processReceiveBuffer() {

        while true {

            // The connection can be rejected while we are draining the buffer.
            guard let activeConnection = connection else {
                return
            }

            // NOTE: firstIndex(of:) instead of firstRange(of:), which is only
            // available on iOS 16+.
            guard let newlineIndex = receiveBuffer.firstIndex(of: 0x0A) else {
                return
            }

            let messageData = receiveBuffer.subdata(
                in: receiveBuffer.startIndex..<newlineIndex
            )

            receiveBuffer.removeSubrange(receiveBuffer.startIndex...newlineIndex)

            guard !messageData.isEmpty else { continue }

            do {
                let object = try JSONSerialization.jsonObject(
                    with: messageData,
                    options: []
                )

                guard let message = object as? [String: Any] else {
                    print("[Scanner Bonjour] Received non-object JSON")
                    continue
                }

                if !isHandshakeComplete {
                    handleHandshakeMessage(message, on: activeConnection)
                    continue
                }

                let type = message["type"] as? String

                if type == Self.helloType {
                    print("[Scanner Bonjour] Ignoring duplicate hello")
                    continue
                }

                // Heartbeat traffic is handled here and never reaches the
                // application.
                if type == Self.pongType {
                    handlePong(on: activeConnection)
                    continue
                }

                if type == Self.pingType {
                    replyToPing(message, on: activeConnection)
                    continue
                }

                // Log the type only; payloads may contain application data.
                print("[Scanner Bonjour] Received: type=\(type ?? "unknown")")
                onMessage?(message)

            } catch {
                print("[Scanner Bonjour] Invalid JSON:", error)
            }
        }
    }

    /// The Display does not currently send pings, but if it ever does, answer
    /// internally instead of passing the message to the application.
    private func replyToPing(
        _ message: [String: Any],
        on connection: NWConnection
    ) {

        var pong: [String: Any] = [
            "type": Self.pongType
        ]

        if let seq = message["seq"] as? Int {
            pong["seq"] = seq
        }

        writeFramed(pong, on: connection) { [weak self, weak connection] error in

            guard let error = error,
                  let self = self,
                  let connection = connection else {
                return
            }

            self.connectionDidEnd(
                connection,
                reason: "failed to send heartbeat reply: \(error)"
            )
        }
    }

    // MARK: - Send

    func send(_ message: [String: Any]) {

        queue.async {

            guard let connection = self.connection else {
                print("[Scanner Bonjour] Cannot send: no Display connection")
                return
            }

            guard connection.state == .ready else {
                print("[Scanner Bonjour] Cannot send: connection not ready")
                return
            }

            guard self.isHandshakeComplete else {
                print("[Scanner Bonjour] Cannot send: handshake not complete")
                return
            }

            self.writeFramed(message, on: connection) { error in
                if let error = error {
                    print("[Scanner Bonjour] Send error:", error)
                } else {
                    print("[Scanner Bonjour] Sent successfully")
                }
            }
        }
    }

    /// Encodes `message` as JSON + newline and writes it as ONE send, so
    /// heartbeat and application messages can never interleave inside a frame.
    /// Must run on `queue`.
    private func writeFramed(
        _ message: [String: Any],
        on connection: NWConnection,
        completion: @escaping (Error?) -> Void
    ) {

        let type = message["type"] as? String

        let isHeartbeat =
            type == Self.pingType || type == Self.pongType

        // data(withJSONObject:) raises an uncatchable NSException on invalid
        // input, so validate first.
        guard JSONSerialization.isValidJSONObject(message) else {
            let error = NSError(
                domain: "BonjourBrowserService",
                code: 4,
                userInfo: [
                    NSLocalizedDescriptionKey: "Message is not a valid JSON object"
                ]
            )

            print("[Scanner Bonjour] JSON encode error: message is not a valid JSON object")
            completion(error)
            return
        }

        do {
            let data = try JSONSerialization.data(
                withJSONObject: message,
                options: []
            )

            var framedData = data
            framedData.append(0x0A)

            if !isHeartbeat {
                // Log the type only; payloads may contain application data.
                print("[Scanner Bonjour] Sending: type=\(type ?? "unknown") bytes=\(framedData.count)")
            }

            connection.send(
                content: framedData,
                completion: .contentProcessed { error in
                    completion(error)
                }
            )

        } catch {
            print("[Scanner Bonjour] JSON encode error:", error)
            completion(error)
        }
    }

    // MARK: - Replay state for JS

    func replayState() {
        queue.async { [weak self] in
            guard let self = self, self.isConnected else { return }

            print("[Scanner Bonjour] Replaying connectionReady")
            self.onConnectionReady?()
        }
    }


    // MARK: - App lifecycle

/// Temporarily suspends Bonjour networking while preserving the selected
/// scanner mode. This is different from stop(): the scanner should
/// automatically resume when the app becomes active again.
func suspend() {
    queue.async {
        guard self.shouldRun else {
            print("[Scanner Bonjour] Suspend ignored: service is not running")
            return
        }

        print("[Scanner Bonjour] Suspending for background")

        self.cancelConnectionTimers()

        self.reconnectWork?.cancel()
        self.reconnectWork = nil

        self.browserRestartWork?.cancel()
        self.browserRestartWork = nil

        let oldConnection = self.connection
        self.connection = nil
        self.currentEndpoint = nil

        oldConnection?.cancel()

        self.browser?.cancel()
        self.browser = nil

        self.receiveBuffer.removeAll()

        self.isConnected = false
        self.isHandshakeComplete = false
        self.handshakeBegun = false
        self.heartbeatEnabled = false

        // IMPORTANT:
        // Do NOT set shouldRun = false.
        // Do NOT clear scannerKey.
        //
        // This preserves the desired running state and selected mode.
    }
}

/// Resumes Bonjour after the app returns to the foreground.
func resume() {
    queue.async {
        guard self.shouldRun else {
            print("[Scanner Bonjour] Resume ignored: service is not running")
            return
        }

        guard let scannerKey = self.scannerKey else {
            print("[Scanner Bonjour] Resume failed: scanner mode is missing")
            return
        }

        print(
            "[Scanner Bonjour] Resuming Bonjour for mode:",
            scannerKey
        )

        if self.browser == nil {
            self.browserRestartAttempts = 0
            self.startBrowser()
        }
    }
}

    // MARK: - Stop

    func stop() {

        queue.async {

            print("[Scanner Bonjour] Stopping browser")

            if self.teardown() {
                self.onConnectionLost?()
            }
        }
    }

    /// Cancels everything (connection, browser, every timer including the
    /// heartbeat timers) and resets state. Returns whether a verified
    /// connection existed. Must run on `queue`.
    @discardableResult
    private func teardown() -> Bool {

        let wasConnected = isConnected

        shouldRun = false
        isConnected = false
        isHandshakeComplete = false
        handshakeBegun = false
        heartbeatEnabled = false

        cancelConnectionTimers()

        reconnectWork?.cancel()
        reconnectWork = nil

        browserRestartWork?.cancel()
        browserRestartWork = nil

        let oldConnection = connection
        connection = nil
        currentEndpoint = nil
        oldConnection?.cancel()

        browser?.cancel()
        browser = nil

        scannerKey = nil
        receiveBuffer.removeAll()
        matchingEndpoints.removeAll()
        blockedEndpoints.removeAll()
        failureCounts.removeAll()
        reconnectAttempts = 0
        browserRestartAttempts = 0

        return wasConnected
    }
}