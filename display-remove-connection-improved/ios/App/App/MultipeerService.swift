import Foundation
import MultipeerConnectivity

final class MultipeerService: NSObject {

    static let shared = MultipeerService()

    private let serviceType = "card-display"

    private let peerID = MCPeerID(
        displayName: "Card Display"
    )

    private var session: MCSession?
    private var advertiser: MCNearbyServiceAdvertiser?

    private(set) var isConnected = false

    var onScannerFound: ((MCPeerID) -> Void)?
    var onConnectionReady: (() -> Void)?
    var onConnectionLost: (() -> Void)?
    var onMessage: ((String) -> Void)?

    private override init() {
        super.init()
    }

    // MARK: - Start

    func start() {

        guard session == nil else {
            print("[Multipeer Display] Already running")
            return
        }

        print("[Multipeer Display] Starting...")

        let session = MCSession(
            peer: peerID,
            securityIdentity: nil,
            encryptionPreference: .required
        )

        session.delegate = self

        let advertiser = MCNearbyServiceAdvertiser(
            peer: peerID,
            discoveryInfo: nil,
            serviceType: serviceType
        )

        advertiser.delegate = self

        self.session = session
        self.advertiser = advertiser

        advertiser.startAdvertisingPeer()

        print(
            "[Multipeer Display] Advertising Card Display..."
        )
    }

    // MARK: - Stop

    func stop() {

        print("[Multipeer Display] Stopping...")

        advertiser?.stopAdvertisingPeer()
        advertiser?.delegate = nil

        session?.disconnect()
        session?.delegate = nil

        advertiser = nil
        session = nil

        isConnected = false
    }

    // MARK: - Send

    func send(_ message: String) {

        guard let session = session else {
            print(
                "[Multipeer Display] Cannot send: no session"
            )
            return
        }

        guard !session.connectedPeers.isEmpty else {
            print(
                "[Multipeer Display] Cannot send: no connected Scanner"
            )
            return
        }

        guard let data = message.data(
            using: .utf8
        ) else {
            print(
                "[Multipeer Display] Failed to encode message"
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
                "[Multipeer Display] Sent:",
                message
            )

        } catch {

            print(
                "[Multipeer Display] Send error:",
                error
            )
        }
    }
}

// MARK: - MCNearbyServiceAdvertiserDelegate

extension MultipeerService:
    MCNearbyServiceAdvertiserDelegate {

    func advertiser(
        _ advertiser: MCNearbyServiceAdvertiser,
        didReceiveInvitationFromPeer peerID: MCPeerID,
        withContext context: Data?,
        invitationHandler: @escaping (Bool, MCSession?) -> Void
    ) {

        print(
            "[Multipeer Display] Invitation received from:",
            peerID.displayName
        )

        onScannerFound?(peerID)

        guard let session = session else {

            print(
                "[Multipeer Display] Cannot accept invitation: no session"
            )

            invitationHandler(false, nil)
            return
        }

        // Only one Scanner is expected.
        if !session.connectedPeers.isEmpty {

            print(
                "[Multipeer Display] Already connected. Rejecting new invitation."
            )

            invitationHandler(false, nil)
            return
        }

        print(
            "[Multipeer Display] Accepting Scanner invitation"
        )

        invitationHandler(true, session)
    }

    func advertiser(
        _ advertiser: MCNearbyServiceAdvertiser,
        didNotStartAdvertisingPeer error: Error
    ) {

        print(
            "[Multipeer Display] Failed to advertise:",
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
            "[Multipeer Display] Peer state:",
            peerID.displayName,
            state.rawValue
        )

        switch state {

        case .connected:

            isConnected = true

            print(
                "[Multipeer Display] Connected to Scanner"
            )

            onConnectionReady?()

        case .connecting:

            print(
                "[Multipeer Display] Connecting to Scanner..."
            )

        case .notConnected:

            if isConnected {
                isConnected = false
                onConnectionLost?()
            }

            print(
                "[Multipeer Display] Scanner disconnected"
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
                "[Multipeer Display] Received invalid UTF-8"
            )

            return
        }

        print(
            "[Multipeer Display] Received:",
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
            "[Multipeer Display] Received stream:",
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
            "[Multipeer Display] Receiving resource:",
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
                "[Multipeer Display] Resource error:",
                error
            )

        } else {

            print(
                "[Multipeer Display] Resource received:",
                resourceName
            )
        }
    }
}