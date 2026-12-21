import Foundation
import Network

/// Display side. Advertises `_carddisplay._tcp` and accepts ONE Scanner connection.
///
/// Mode isolation is enforced in three layers (all must agree):
///   1. TXT record        mode=<mode>
///   2. Service name tag  "Card Display [<mode>]"   (works even if TXT is unavailable)
///   3. TCP handshake     first message must be {"type":"bonjour-hello","mode":<mode>}
///      The Display only reports `onConnectionReady` after the Scanner's hello
///      has been validated, and never forwards the hello to `onMessage`.
///
/// Reliability additions in this revision:
///   - The handshake deadline starts when a connection is ACCEPTED, so a
///     connection that never reaches `.ready` can no longer hold the single slot.
///   - A new connection replaces a stale/unestablished one, or one from the
///     same Scanner host (a reconnecting Scanner). A healthy connection from a
///     different host is still rejected.
///   - A connection stuck in `.waiting` after the handshake is dropped.
///   - Passive heartbeat: answers `bonjour-ping` with `bonjour-pong`, never
///     forwards either to `onMessage`. The inactivity watchdog is enabled only
///     after the Scanner has sent its first ping, so Scanners that do not send
///     heartbeats are never disconnected for being quiet.
///   - Listener restarts use bounded exponential backoff with jitter, and
///     advertising is restarted if no mDNS registration is ever added (or all
///     registrations are removed) within a grace period.
final class BonjourSignalingService {

    static let shared = BonjourSignalingService()

    // MARK: - Protocol constants (MUST match BonjourBrowserService.swift)

    static let serviceType = "_carddisplay._tcp"
    static let serviceBaseName = "Card Display"
    static let txtModeKey = "mode"
    static let supportedModes: Set<String> = [
        "rotate", "sequence",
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

    /// Time allowed from ACCEPT to a validated Scanner hello.
    private static let handshakeTimeout: TimeInterval = 8
    /// How long an established connection may sit in `.waiting` before it is dropped.
    private static let waitingGrace: TimeInterval = 10
    /// Silence from a heartbeat-capable Scanner that is treated as a dead peer.
    private static let heartbeatTimeout: TimeInterval = 15
    private static let heartbeatCheckInterval: TimeInterval = 3
    /// How long a listener may run without an mDNS registration before advertising is restarted.
    private static let registrationGrace: TimeInterval = 8
    private static let listenerRestartBaseDelay: TimeInterval = 2
    private static let listenerRestartMaxDelay: TimeInterval = 30
    private static let maxBufferedBytes = 1_048_576

    /// e.g. "Card Display [rotate]". Bonjour may append " (2)" on a name
    /// conflict; the Scanner tolerates that.
    static func serviceName(for mode: String) -> String {
        return "\(serviceBaseName) [\(mode)]"
    }

    // MARK: - State (only touched on `queue`)

    private var listener: NWListener?
    private var connection: NWConnection?

    private let queue = DispatchQueue(
        label: "bonjour.signaling"
    )

    private var receiveBuffer = Data()

    private var mode = "rotate"
    private var shouldRun = false
    private var isHandshakeComplete = false
    private var handshakeBegun = false

    private var registeredEndpoints = Set<NWEndpoint>()
    private var listenerRestartAttempts = 0

    private var lastInboundUptime: UInt64 = 0
    private var peerSendsHeartbeats = false

    private var handshakeTimeoutWork: DispatchWorkItem?
    private var waitingGraceWork: DispatchWorkItem?
    private var heartbeatWatchdogWork: DispatchWorkItem?
    private var listenerRestartWork: DispatchWorkItem?
    private var registrationWatchdogWork: DispatchWorkItem?

    // Called when Scanner connects (after the mode handshake succeeds).
    var onConnectionReady: (() -> Void)?

    // Called when Scanner disconnects (only if it had become ready).
    var onConnectionLost: (() -> Void)?

    // Called when Scanner sends a message (hello and heartbeat messages are filtered out).
    var onMessage: (([String: Any]) -> Void)?

    private init() {}

    // MARK: - Helpers

    private func nowUptime() -> UInt64 {
        return DispatchTime.now().uptimeNanoseconds
    }

    /// Host part of an endpoint without IPv6 scope id or IPv4-mapped prefix.
    private static func hostKey(
        _ endpoint: NWEndpoint
    ) -> String? {

        guard case .hostPort(let host, _) = endpoint else {
            return nil
        }

        var text = host.debugDescription

        if let percent = text.firstIndex(of: "%") {
            text = String(text[..<percent])
        }

        let lowered = text.lowercased()

        if lowered.hasPrefix("::ffff:") {
            return String(lowered.dropFirst(7))
        }

        return lowered
    }

    private static func isSameRemoteHost(
        _ a: NWEndpoint,
        _ b: NWEndpoint
    ) -> Bool {

        guard let first = hostKey(a),
              let second = hostKey(b) else {
            return false
        }

        return first == second
    }

    // MARK: - Start

    /// `mode` defaults to "rotate" so existing `start()` call sites keep compiling.
    /// If your Display supports other modes, pass it: `start(mode: "sequence")`.
    func start(mode: String = "rotate") {
        queue.async {
            self.startOnQueue(mode: mode)
        }
    }

    private func startOnQueue(mode requestedMode: String) {

        guard Self.supportedModes.contains(requestedMode) else {
            print(
                "[Bonjour] Refusing to start: unsupported mode '\(requestedMode)'. Supported:",
                Self.supportedModes.sorted()
            )
            return
        }

        if listener != nil {

            if requestedMode == mode {
                print(
                    "[Bonjour] Already running (mode: \(mode))"
                )
                return
            }

            print(
                "[Bonjour] Mode changed \(mode) -> \(requestedMode). Restarting listener."
            )

            // The old session belongs to the old mode. Tell JS it is gone so
            // the UI does not keep showing "connected" for a dead session.
            if teardown() {
                onConnectionLost?()
            }
        }

        mode = requestedMode
        shouldRun = true
        listenerRestartAttempts = 0

        listenerRestartWork?.cancel()
        listenerRestartWork = nil

        createListener()
    }

    private func createListener() {

        guard listener == nil else {
            return
        }

        // TCP keepalive so a Scanner that vanished (sleep, Wi-Fi drop) is
        // detected in ~11s. This is only a backstop; the application-level
        // heartbeat (see handlePing) detects a stalled app.
        let tcpOptions = NWProtocolTCP.Options()
        tcpOptions.enableKeepalive = true
        tcpOptions.keepaliveIdle = 5
        tcpOptions.keepaliveInterval = 2
        tcpOptions.keepaliveCount = 3
        tcpOptions.noDelay = true

        let parameters = NWParameters(tls: nil, tcp: tcpOptions)

        do {

            let listener = try NWListener(
                using: parameters
            )

            var txtRecord = NWTXTRecord()
            txtRecord[Self.txtModeKey] = mode
            txtRecord["v"] = String(Self.protocolVersion)

            let advertisedName = Self.serviceName(for: mode)

            listener.service = NWListener.Service(
                name: advertisedName,
                type: Self.serviceType,
                txtRecord: txtRecord
            )

            print(
                "[Bonjour] Configured service name: '\(advertisedName)'"
            )
            print(
                "[Bonjour] Configured TXT record: \(txtRecord)"
            )
            print(
                "[Bonjour] Configured TXT mode value:",
                txtRecord[Self.txtModeKey] ?? "nil"
            )

            // This is the real mDNS registration callback. It reports the
            // name actually registered (which may include " (2)").
            listener.serviceRegistrationUpdateHandler = {
                [weak self, weak listener] change in

                guard let self = self,
                      let listener = listener,
                      self.listener === listener else {
                    return
                }

                switch change {

                case .add(let endpoint):
                    print(
                        "[Bonjour] mDNS registration ADDED:",
                        endpoint
                    )

                    self.registeredEndpoints.insert(endpoint)
                    self.listenerRestartAttempts = 0
                    self.cancelRegistrationWatchdog()

                case .remove(let endpoint):
                    print(
                        "[Bonjour] mDNS registration REMOVED:",
                        endpoint
                    )

                    self.registeredEndpoints.remove(endpoint)

                    if self.registeredEndpoints.isEmpty {
                        self.scheduleRegistrationWatchdog(
                            for: listener,
                            reason: "all mDNS registrations were removed"
                        )
                    }

                @unknown default:
                    print(
                        "[Bonjour] mDNS registration change (unknown)"
                    )
                }
            }

            listener.stateUpdateHandler = {
                [weak self, weak listener] state in

                guard let self = self else {
                    return
                }

                let isCurrent =
                    listener != nil && self.listener === listener

                switch state {

                case .setup:
                    print(
                        "[Bonjour] Listener setup"
                    )

                case .waiting(let error):
                    print(
                        "[Bonjour] Listener waiting:",
                        error
                    )

                case .ready:
                    let portDescription =
                        listener?.port.map { String($0.rawValue) } ?? "unknown"

                    print(
                        "[Bonjour] Listener ready (TCP port \(portDescription), mode: \(self.mode))"
                    )
                    print(
                        "[Bonjour] NOTE: 'ready' only means the socket is listening. Waiting for 'mDNS registration ADDED' to confirm advertisement."
                    )

                    if isCurrent,
                       let current = listener,
                       self.registeredEndpoints.isEmpty {

                        self.scheduleRegistrationWatchdog(
                            for: current,
                            reason: "listener ready but no mDNS registration was added"
                        )
                    }

                case .failed(let error):
                    print(
                        "[Bonjour] Listener failed:",
                        error
                    )

                    guard isCurrent else {
                        return
                    }

                    self.handleListenerFailure(
                        reason: "listener failed: \(error)"
                    )

                case .cancelled:
                    print(
                        "[Bonjour] Listener cancelled"
                    )

                    // Our own cancellations clear `self.listener` first, so
                    // this only fires for an unexpected cancellation.
                    guard isCurrent else {
                        return
                    }

                    self.handleListenerFailure(
                        reason: "listener cancelled unexpectedly"
                    )

                @unknown default:
                    print(
                        "[Bonjour] Unknown listener state"
                    )
                }
            }

            listener.newConnectionHandler = {
                [weak self, weak listener] newConnection in

                guard let self = self else {
                    newConnection.cancel()
                    return
                }

                guard let listener = listener,
                      self.listener === listener else {
                    print(
                        "[Bonjour] Connection arrived on an obsolete listener. Dropping."
                    )
                    newConnection.cancel()
                    return
                }

                self.handleNewConnection(newConnection)
            }

            registeredEndpoints.removeAll()

            self.listener = listener

            print(
                "[Bonjour] Starting Card Display service (mode: \(mode))..."
            )

            listener.start(
                queue: queue
            )

        } catch {

            print(
                "[Bonjour] Failed to create listener:",
                error
            )

            if shouldRun {
                scheduleListenerRestart(
                    reason: "listener creation failed"
                )
            }
        }
    }

    private func handleListenerFailure(
        reason: String
    ) {

        print(
            "[Bonjour] Advertising stopped (\(reason))"
        )

        let oldListener = listener
        listener = nil
        oldListener?.cancel()

        registeredEndpoints.removeAll()
        cancelRegistrationWatchdog()

        guard shouldRun else {
            return
        }

        scheduleListenerRestart(
            reason: reason
        )
    }

    private func scheduleListenerRestart(
        reason: String
    ) {

        listenerRestartWork?.cancel()

        let exponent = min(listenerRestartAttempts, 5)

        let base = min(
            Self.listenerRestartBaseDelay * pow(2.0, Double(exponent)),
            Self.listenerRestartMaxDelay
        )

        let delay = base + Double.random(in: 0...(base * 0.25))

        listenerRestartAttempts += 1

        print(
            "[Bonjour] Listener restart in \(String(format: "%.1f", delay))s (attempt \(listenerRestartAttempts), reason: \(reason))"
        )

        let work = DispatchWorkItem { [weak self] in

            guard let self = self,
                  self.shouldRun,
                  self.listener == nil else {
                return
            }

            self.listenerRestartWork = nil

            print(
                "[Bonjour] Restarting listener (mode: \(self.mode))"
            )

            self.createListener()
        }

        listenerRestartWork = work

        queue.asyncAfter(
            deadline: .now() + delay,
            execute: work
        )
    }

    private func scheduleRegistrationWatchdog(
        for watched: NWListener,
        reason: String
    ) {

        registrationWatchdogWork?.cancel()

        let work = DispatchWorkItem {
            [weak self, weak watched] in

            guard let self = self,
                  let watched = watched,
                  self.shouldRun,
                  self.listener === watched,
                  self.registeredEndpoints.isEmpty else {
                return
            }

            self.registrationWatchdogWork = nil

            print(
                "[Bonjour] No mDNS registration after \(Self.registrationGrace)s (\(reason)). If this repeats, check Local Network permission and Info.plist NSBonjourServices (\(Self.serviceType))."
            )

            self.handleListenerFailure(
                reason: "mDNS registration missing"
            )
        }

        registrationWatchdogWork = work

        queue.asyncAfter(
            deadline: .now() + Self.registrationGrace,
            execute: work
        )
    }

    private func cancelRegistrationWatchdog() {
        registrationWatchdogWork?.cancel()
        registrationWatchdogWork = nil
    }

    // MARK: - Incoming connections

    private func handleNewConnection(
        _ newConnection: NWConnection
    ) {

        print(
            "[Bonjour] Incoming connection from:",
            newConnection.endpoint
        )

        guard shouldRun else {
            print(
                "[Bonjour] Service is stopped. Dropping incoming connection."
            )
            newConnection.cancel()
            return
        }

        // -------------------------------------------------
        // Single connection slot.
        //
        // A healthy, established connection from a DIFFERENT
        // host keeps the slot. Anything else is replaced:
        //   - a connection that never finished its handshake
        //   - an established connection that is no longer .ready
        //   - a connection from the SAME host (the Scanner is
        //     reconnecting, so its old connection is stale)
        // -------------------------------------------------

        if let existing = self.connection {

            let existingIsHealthy =
                isHandshakeComplete && existing.state == .ready

            if existingIsHealthy,
               !Self.isSameRemoteHost(
                existing.endpoint,
                newConnection.endpoint
               ) {

                print(
                    "[Bonjour] Active Scanner connection from \(existing.endpoint). Rejecting connection from different host \(newConnection.endpoint)."
                )

                newConnection.cancel()
                return
            }

            let why = existingIsHealthy
                ? "same Scanner host is reconnecting"
                : "existing connection is not established"

            print(
                "[Bonjour] Replacing existing connection (\(why))"
            )

            endActiveConnection(
                reason: "replaced by new incoming connection (\(why))"
            )
        }

        self.connection = newConnection
        self.receiveBuffer.removeAll()
        self.isHandshakeComplete = false
        self.handshakeBegun = false
        self.peerSendsHeartbeats = false
        self.lastInboundUptime = nowUptime()

        newConnection.stateUpdateHandler = {
            [weak self, weak newConnection] state in

            guard let self = self,
                  let connection = newConnection else {
                return
            }

            self.handleConnectionState(
                state,
                for: connection
            )
        }

        // The handshake deadline starts NOW, not when the connection becomes
        // ready, so a connection stuck in .preparing cannot hold the slot.
        scheduleHandshakeTimeout(for: newConnection)

        print(
            "[Bonjour] Starting accepted connection"
        )

        newConnection.start(
            queue: queue
        )
    }

    private func handleConnectionState(
        _ state: NWConnection.State,
        for connection: NWConnection
    ) {

        switch state {

        case .setup:

            print(
                "[Bonjour] Connection setup"
            )

        case .preparing:

            print(
                "[Bonjour] Connection preparing"
            )

        case .ready:

            print(
                "[Bonjour] Incoming connection ready (TCP)"
            )

            // Make sure this is still the active connection.
            guard self.connection === connection else {
                print(
                    "[Bonjour] Ready event belongs to an old connection. Ignoring."
                )
                return
            }

            cancelWaitingGrace()

            // onConnectionReady is deferred until the Scanner's hello
            // has been validated (see handleHandshakeMessage).
            beginHandshake(on: connection)

        case .waiting(let error):

            print(
                "[Bonjour] Connection waiting:",
                error
            )

            guard self.connection === connection else {
                return
            }

            // Before the handshake completes, the handshake deadline covers
            // this. After it, make sure a connection that never recovers is
            // eventually dropped.
            if isHandshakeComplete {
                scheduleWaitingGrace(for: connection)
            }

        case .failed(let error):

            print(
                "[Bonjour] Connection failed:",
                error
            )

            // Only report loss if this is the
            // currently active connection.
            guard self.connection === connection else {
                print(
                    "[Bonjour] Ignoring failure from old connection"
                )
                return
            }

            connectionDidEnd(
                connection,
                reason: "connection failed: \(error)"
            )

        case .cancelled:

            print(
                "[Bonjour] Connection cancelled"
            )

            // Only report loss if this is the
            // currently active connection.
            guard self.connection === connection else {
                print(
                    "[Bonjour] Ignoring cancellation from old connection"
                )
                return
            }

            connectionDidEnd(
                connection,
                reason: "connection cancelled"
            )

        @unknown default:
            break
        }
    }

    /// Ends `ended` if (and only if) it is the active connection.
    private func connectionDidEnd(
        _ ended: NWConnection,
        reason: String
    ) {

        guard self.connection === ended else {
            return
        }

        endActiveConnection(reason: reason)
    }

    /// Clears the active connection. Reports `onConnectionLost` only if the
    /// connection had completed the handshake (i.e. JS was told it was ready).
    private func endActiveConnection(
        reason: String
    ) {

        guard let ended = self.connection else {
            return
        }

        let wasEstablished = isHandshakeComplete

        print(
            "[Bonjour] Disconnect: reason=\(reason) endpoint=\(ended.endpoint) established=\(wasEstablished)"
        )

        cancelConnectionTimers()

        self.connection = nil
        self.receiveBuffer.removeAll()
        self.isHandshakeComplete = false
        self.handshakeBegun = false
        self.peerSendsHeartbeats = false

        ended.cancel()

        if wasEstablished {
            onConnectionLost?()
        } else {
            print(
                "[Bonjour] Connection ended before handshake completed (not reported)"
            )
        }
    }

    private func cancelConnectionTimers() {
        cancelHandshakeTimeout()
        cancelWaitingGrace()
        cancelHeartbeatWatchdog()
    }

    // MARK: - Handshake

    private func beginHandshake(
        on connection: NWConnection
    ) {

        // A connection can go ready -> waiting -> ready. Never start a second
        // handshake or a second receive loop on the same connection.
        guard !handshakeBegun else {
            print(
                "[Bonjour] Handshake already started on this connection. Ignoring repeated ready."
            )
            return
        }

        handshakeBegun = true

        let hello: [String: Any] = [
            "type": Self.helloType,
            "role": "display",
            "mode": mode,
            "protocol": Self.protocolVersion,
            // Capability flag: this Display understands bonjour-ping/pong.
            // Older Scanners ignore unknown keys.
            "heartbeat": 1
        ]

        writeFramed(hello, on: connection) {
            [weak self, weak connection] error in

            guard let error = error,
                  let self = self,
                  let connection = connection else {
                return
            }

            print(
                "[Bonjour] Failed to send hello:",
                error
            )

            self.connectionDidEnd(
                connection,
                reason: "failed to send hello: \(error)"
            )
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

        guard remoteRole == "scanner" else {
            rejectConnection(
                connection,
                reason: "unexpected role '\(remoteRole ?? "missing")'"
            )
            return
        }

        guard remoteMode == mode else {
            rejectConnection(
                connection,
                reason: "Scanner mode '\(remoteMode ?? "missing")' does not match Display mode '\(mode)'"
            )
            return
        }

        if let remoteProtocol = message["protocol"] as? Int,
           remoteProtocol != Self.protocolVersion {
            print(
                "[Bonjour] WARNING: Scanner protocol \(remoteProtocol) != Display protocol \(Self.protocolVersion)"
            )
        }

        isHandshakeComplete = true
        lastInboundUptime = nowUptime()
        cancelHandshakeTimeout()

        print(
            "[Bonjour] Handshake OK: Scanner mode '\(mode)' matches Display mode"
        )

        onConnectionReady?()
    }

    private func scheduleHandshakeTimeout(
        for connection: NWConnection
    ) {

        cancelHandshakeTimeout()

        let work = DispatchWorkItem {
            [weak self, weak connection] in

            guard let self = self,
                  let connection = connection,
                  self.connection === connection,
                  !self.isHandshakeComplete else {
                return
            }

            self.rejectConnection(
                connection,
                reason: "handshake not completed within \(Self.handshakeTimeout)s of accept (state: \(connection.state))"
            )
        }

        handshakeTimeoutWork = work

        queue.asyncAfter(
            deadline: .now() + Self.handshakeTimeout,
            execute: work
        )
    }

    private func cancelHandshakeTimeout() {
        handshakeTimeoutWork?.cancel()
        handshakeTimeoutWork = nil
    }

    /// Drops a connection that failed the handshake. JS is never told about it.
    private func rejectConnection(
        _ rejected: NWConnection,
        reason: String
    ) {

        print(
            "[Bonjour] Rejecting Scanner connection: \(reason)"
        )

        if self.connection === rejected {
            // Releases the single connection slot and cancels the connection.
            endActiveConnection(
                reason: "rejected: \(reason)"
            )
        } else {
            rejected.cancel()
        }
    }

    // MARK: - Waiting grace

    private func scheduleWaitingGrace(
        for connection: NWConnection
    ) {

        cancelWaitingGrace()

        let work = DispatchWorkItem {
            [weak self, weak connection] in

            guard let self = self,
                  let connection = connection,
                  self.connection === connection,
                  connection.state != .ready else {
                return
            }

            self.connectionDidEnd(
                connection,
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

    // MARK: - Heartbeat (passive)

    /// Replies to a Scanner ping and, on the first ping, arms the inactivity
    /// watchdog for this connection.
    private func handlePing(
        _ message: [String: Any],
        on connection: NWConnection
    ) {

        if !peerSendsHeartbeats {

            peerSendsHeartbeats = true

            print(
                "[Bonjour] Scanner heartbeat detected. Inactivity watchdog enabled (timeout \(Self.heartbeatTimeout)s)"
            )

            scheduleHeartbeatWatchdog(for: connection)
        }

        var pong: [String: Any] = [
            "type": Self.pongType
        ]

        if let seq = message["seq"] as? Int {
            pong["seq"] = seq
        }

        writeFramed(pong, on: connection) {
            [weak self, weak connection] error in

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

    private func scheduleHeartbeatWatchdog(
        for watched: NWConnection
    ) {

        cancelHeartbeatWatchdog()

        let work = DispatchWorkItem {
            [weak self, weak watched] in

            guard let self = self,
                  let watched = watched,
                  self.connection === watched,
                  self.isHandshakeComplete,
                  self.peerSendsHeartbeats else {
                return
            }

            let now = self.nowUptime()

            let silentNanos: UInt64 =
                now >= self.lastInboundUptime
                ? now - self.lastInboundUptime
                : 0

            let silentSeconds = Double(silentNanos) / 1_000_000_000

            if silentSeconds > Self.heartbeatTimeout {

                print(
                    "[Bonjour] Heartbeat timeout: no data from Scanner for \(String(format: "%.1f", silentSeconds))s"
                )

                self.connectionDidEnd(
                    watched,
                    reason: "heartbeat timeout (\(String(format: "%.1f", silentSeconds))s of silence)"
                )

                return
            }

            self.scheduleHeartbeatWatchdog(for: watched)
        }

        heartbeatWatchdogWork = work

        queue.asyncAfter(
            deadline: .now() + Self.heartbeatCheckInterval,
            execute: work
        )
    }

    private func cancelHeartbeatWatchdog() {
        heartbeatWatchdogWork?.cancel()
        heartbeatWatchdogWork = nil
    }

    // MARK: - Receive

    private func receiveNextMessage(
        on connection: NWConnection
    ) {

        connection.receive(
            minimumIncompleteLength: 1,
            maximumLength: 64 * 1024
        ) { [weak self, weak connection] data, _, isComplete, error in

            guard let self = self,
                  let connection = connection else {
                return
            }

            // Ignore data from a connection that is no longer active.
            guard self.connection === connection else {

                print(
                    "[Bonjour] Ignoring receive from old connection"
                )

                return
            }

            if let error = error {

                print(
                    "[Bonjour] Receive error:",
                    error
                )

                self.connectionDidEnd(
                    connection,
                    reason: "receive error: \(error)"
                )

                return
            }

            if let data = data,
               !data.isEmpty {

                self.lastInboundUptime = self.nowUptime()

                self.receiveBuffer.append(data)

                if self.receiveBuffer.count > Self.maxBufferedBytes {

                    print(
                        "[Bonjour] Receive buffer exceeded limit without a newline. Dropping connection."
                    )

                    self.connectionDidEnd(
                        connection,
                        reason: "receive buffer exceeded limit without a newline"
                    )

                    return
                }

                self.processReceiveBuffer()
            }

            if isComplete {

                print(
                    "[Bonjour] Scanner connection closed"
                )

                self.connectionDidEnd(
                    connection,
                    reason: "Scanner closed the connection"
                )

                return
            }

            // processReceiveBuffer() may have rejected this connection.
            guard self.connection === connection else {
                return
            }

            self.receiveNextMessage(
                on: connection
            )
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
            guard let newlineIndex =
                receiveBuffer.firstIndex(
                    of: 0x0A
                )
            else {
                return
            }

            let messageData =
                receiveBuffer.subdata(
                    in: receiveBuffer.startIndex..<newlineIndex
                )

            receiveBuffer.removeSubrange(
                receiveBuffer.startIndex...newlineIndex
            )

            guard !messageData.isEmpty else {
                continue
            }

            do {

                let object =
                    try JSONSerialization.jsonObject(
                        with: messageData,
                        options: []
                    )

                guard let message =
                    object as? [String: Any]
                else {

                    print(
                        "[Bonjour] Received non-object JSON"
                    )

                    continue
                }

                if !isHandshakeComplete {

                    handleHandshakeMessage(
                        message,
                        on: activeConnection
                    )

                    continue
                }

                let type = message["type"] as? String

                if type == Self.helloType {

                    print(
                        "[Bonjour] Ignoring duplicate hello"
                    )

                    continue
                }

                // Heartbeat traffic never reaches the application.
                if type == Self.pingType {

                    handlePing(
                        message,
                        on: activeConnection
                    )

                    continue
                }

                if type == Self.pongType {
                    continue
                }

                // Log the type only; payloads may contain application data.
                print(
                    "[Bonjour] Received: type=\(type ?? "unknown")"
                )

                onMessage?(message)

            } catch {

                print(
                    "[Bonjour] Invalid JSON:",
                    error
                )
            }
        }
    }

    // MARK: - Send

    func send(
        _ message: [String: Any],
        completion: @escaping (Error?) -> Void
    ) {

        queue.async {

            guard let connection = self.connection else {

                let error = NSError(
                    domain: "BonjourSignalingService",
                    code: 1,
                    userInfo: [
                        NSLocalizedDescriptionKey:
                            "No Scanner connection"
                    ]
                )

                print(
                    "[Bonjour] Cannot send: no Scanner connection"
                )

                completion(error)

                return
            }

            guard connection.state == .ready else {

                let error = NSError(
                    domain: "BonjourSignalingService",
                    code: 2,
                    userInfo: [
                        NSLocalizedDescriptionKey:
                            "Scanner connection is not ready"
                    ]
                )

                print(
                    "[Bonjour] Cannot send: connection not ready"
                )

                completion(error)

                return
            }

            guard self.isHandshakeComplete else {

                let error = NSError(
                    domain: "BonjourSignalingService",
                    code: 3,
                    userInfo: [
                        NSLocalizedDescriptionKey:
                            "Scanner handshake not complete"
                    ]
                )

                print(
                    "[Bonjour] Cannot send: handshake not complete"
                )

                completion(error)

                return
            }

            self.writeFramed(
                message,
                on: connection,
                completion: completion
            )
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
                domain: "BonjourSignalingService",
                code: 4,
                userInfo: [
                    NSLocalizedDescriptionKey:
                        "Message is not a valid JSON object"
                ]
            )

            print(
                "[Bonjour] JSON encode error: message is not a valid JSON object"
            )

            completion(error)

            return
        }

        do {

            let data =
                try JSONSerialization.data(
                    withJSONObject: message,
                    options: []
                )

            var framedData = data

            // Newline = message boundary.
            framedData.append(0x0A)

            if !isHeartbeat {
                // Log the type only; payloads may contain application data.
                print(
                    "[Bonjour] Sending: type=\(type ?? "unknown") bytes=\(framedData.count)"
                )
            }

            connection.send(
                content: framedData,
                completion: .contentProcessed { error in

                    if let error = error {

                        print(
                            "[Bonjour] Send error:",
                            error
                        )

                        completion(error)

                    } else {

                        if !isHeartbeat {
                            print(
                                "[Bonjour] Sent successfully"
                            )
                        }

                        completion(nil)
                    }
                }
            )

        } catch {

            print(
                "[Bonjour] JSON encode error:",
                error
            )

            completion(error)
        }
    }

    // MARK: - Replay state for JS

    func replayState() {

        queue.async { [weak self] in

            guard let self = self else {
                return
            }

            guard let connection = self.connection,
                  connection.state == .ready,
                  self.isHandshakeComplete else {
                return
            }

            print(
                "[Bonjour] Replaying connectionReady"
            )

            self.onConnectionReady?()
        }
    }

    // MARK: - Stop


    // MARK: - App lifecycle

/// Temporarily suspends the Display networking stack while preserving
/// the selected display mode.
func suspend() {
    queue.async {
        guard self.shouldRun else {
            print("[Bonjour] Suspend ignored: service is not running")
            return
        }

        print("[Bonjour] Suspending Display networking")

        self.cancelConnectionTimers()

        self.listenerRestartWork?.cancel()
        self.listenerRestartWork = nil

        self.registrationWatchdogWork?.cancel()
        self.registrationWatchdogWork = nil

        let oldConnection = self.connection
        self.connection = nil

        oldConnection?.cancel()

        let oldListener = self.listener
        self.listener = nil

        oldListener?.cancel()

        self.registeredEndpoints.removeAll()
        self.receiveBuffer.removeAll()

        self.isHandshakeComplete = false
        self.handshakeBegun = false
        self.peerSendsHeartbeats = false

        // IMPORTANT:
        // Keep shouldRun = true.
        // Keep mode unchanged.
        //
        // resume() will create a completely fresh listener.
    }
}

/// Restarts the Display Bonjour advertisement after foregrounding.
func resume() {
    queue.async {
        guard self.shouldRun else {
            print("[Bonjour] Resume ignored: service is not running")
            return
        }

        guard Self.supportedModes.contains(self.mode) else {
            print(
                "[Bonjour] Resume failed: unsupported stored mode:",
                self.mode
            )
            return
        }

        print(
            "[Bonjour] Resuming Display networking for mode:",
            self.mode
        )

        if self.listener == nil {
            self.listenerRestartAttempts = 0
            self.createListener()
        }
    }
}

    func stop() {

        queue.async {

            print(
                "[Bonjour] Stopping Card Display service"
            )

            self.shouldRun = false

            self.listenerRestartWork?.cancel()
            self.listenerRestartWork = nil

            self.teardown()
        }
    }

    /// Cancels the listener, all timers and any active connection. Does not
    /// call `onConnectionLost` itself (same as the original `stop()`); returns
    /// whether an established connection existed so callers can decide.
    /// Must run on `queue`.
    @discardableResult
    private func teardown() -> Bool {

        let wasEstablished = isHandshakeComplete && connection != nil

        cancelConnectionTimers()
        cancelRegistrationWatchdog()

        listenerRestartWork?.cancel()
        listenerRestartWork = nil

        let oldConnection = connection
        connection = nil
        oldConnection?.cancel()

        let oldListener = listener
        listener = nil
        oldListener?.cancel()

        registeredEndpoints.removeAll()
        receiveBuffer.removeAll()
        isHandshakeComplete = false
        handshakeBegun = false
        peerSendsHeartbeats = false

        return wasEstablished
    }
}