import Foundation
import MultipeerConnectivity

final class MultipeerService: NSObject {

    static let shared = MultipeerService()

    private let serviceType = "card-display"

    private let peerID = MCPeerID(
        displayName: "Card Scanner"
    )

    private var session: MCSession?
    private var browser: MCNearbyServiceBrowser?

    private(set) var isConnected = false

    var onDisplayFound: ((MCPeerID) -> Void)?
    var onConnectionReady: (() -> Void)?
    var onConnectionLost: (() -> Void)?
    var onMessage: ((String) -> Void)?

    private override init() {
        super.init()
    }

    // MARK: - Start

    func start() {

        guard session == nil else {
            print("[Multipeer Scanner] Already running")
            return
        }

        print("[Multipeer Scanner] Starting...")

        let session = MCSession(
            peer: peerID,
            securityIdentity: nil,
            encryptionPreference: .required
        )

        session.delegate = self

        let browser = MCNearbyServiceBrowser(
            peer: peerID,
            serviceType: serviceType
        )

        browser.delegate = self

        self.session = session
        self.browser = browser

        browser.startBrowsingForPeers()

        print(
            "[Multipeer Scanner] Browsing for Display..."
        )
    }

    // MARK: - Stop

    func stop() {

        print("[Multipeer Scanner] Stopping...")

        browser?.stopBrowsingForPeers()
        browser?.delegate = nil

        session?.disconnect()
        session?.delegate = nil

        browser = nil
        session = nil

        isConnected = false
    }

    // MARK: - Send

    func send(_ message: String) {

        guard let session = session else {
            print(
                "[Multipeer Scanner] Cannot send: no session"
            )
            return
        }

        guard !session.connectedPeers.isEmpty else {
            print(
                "[Multipeer Scanner] Cannot send: no connected Display"
            )
            return
        }

        guard let data = message.data(
            using: .utf8
        ) else {
            print(
                "[Multipeer Scanner] Failed to encode message"
            )
            return
        }

        do {

            try session.send(
                data,
                toPeers: session.connectedPeers,
                with: .reliable
            )

            print(
                "[Multipeer Scanner] Sent:",
                message
            )

        } catch {

            print(
                "[Multipeer Scanner] Send error:",
                error
            )
        }
    }
}

// MARK: - MCNearbyServiceBrowserDelegate

extension MultipeerService:
    MCNearbyServiceBrowserDelegate {

    func browser(
        _ browser: MCNearbyServiceBrowser,
        foundPeer peerID: MCPeerID,
        withDiscoveryInfo info: [String : String]?
    ) {

        print(
            "[Multipeer Scanner] Display found:",
            peerID.displayName
        )

        onDisplayFound?(peerID)

        guard let session = session else {
            return
        }

        browser.invitePeer(
            peerID,
            to: session,
            withContext: nil,
            timeout: 15
        )

        print(
            "[Multipeer Scanner] Invitation sent to Display"
        )
    }

    func browser(
        _ browser: MCNearbyServiceBrowser,
        lostPeer peerID: MCPeerID
    ) {

        print(
            "[Multipeer Scanner] Display lost:",
            peerID.displayName
        )
    }

    func browser(
        _ browser: MCNearbyServiceBrowser,
        didNotStartBrowsingForPeers error: Error
    ) {

        print(
            "[Multipeer Scanner] Failed to browse:",
            error
        )
    }
}

// MARK: - MCSessionDelegate

extension MultipeerService: MCSessionDelegate {

    func session(
        _ session: MCSession,
        peer peerID: MCPeerID,
        didChange state: MCSessionState
    ) {

        print(
            "[Multipeer Scanner] Peer state:",
            peerID.displayName,
            state.rawValue
        )

        switch state {

        case .connected:

            isConnected = true

            print(
                "[Multipeer Scanner] Connected to Display"
            )

            onConnectionReady?()

        case .connecting:

            print(
                "[Multipeer Scanner] Connecting to Display..."
            )

        case .notConnected:

            if isConnected {
                isConnected = false
                onConnectionLost?()
            }

            print(
                "[Multipeer Scanner] Display disconnected"
            )

        @unknown default:
            break
        }
    }

    func session(
        _ session: MCSession,
        didReceive data: Data,
        fromPeer peerID: MCPeerID
    ) {

        guard let message = String(
            data: data,
            encoding: .utf8
        ) else {

            print(
                "[Multipeer Scanner] Received invalid UTF-8"
            )

            return
        }

        print(
            "[Multipeer Scanner] Received:",
            message
        )

        onMessage?(message)
    }

    func session(
        _ session: MCSession,
        didReceive stream: InputStream,
        withName streamName: String,
        fromPeer peerID: MCPeerID
    ) {
        print(
            "[Multipeer Scanner] Received stream:",
            streamName
        )
    }

    func session(
        _ session: MCSession,
        didStartReceivingResourceWithName resourceName: String,
        fromPeer peerID: MCPeerID,
        with progress: Progress
    ) {
        print(
            "[Multipeer Scanner] Receiving resource:",
            resourceName
        )
    }

    func session(
        _ session: MCSession,
        didFinishReceivingResourceWithName resourceName: String,
        fromPeer peerID: MCPeerID,
        at localURL: URL?,
        withError error: Error?
    ) {

        if let error = error {

            print(
                "[Multipeer Scanner] Resource error:",
                error
            )

        } else {

            print(
                "[Multipeer Scanner] Resource received:",
                resourceName
            )
        }
    }
}