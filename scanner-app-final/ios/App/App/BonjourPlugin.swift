import Foundation
import Capacitor

@objc(BonjourPlugin)
public class BonjourPlugin: CAPPlugin, CAPBridgedPlugin {

    public let identifier = "BonjourPlugin"
    public let jsName = "BonjourPlugin"

    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(
            name: "start",
            returnType: CAPPluginReturnPromise
        ),
        CAPPluginMethod(
            name: "stop",
            returnType: CAPPluginReturnPromise
        ),
        CAPPluginMethod(
            name: "send",
            returnType: CAPPluginReturnPromise
        )
    ]

    // Scanner side
    private let scannerService = BonjourBrowserService.shared

    // Display side
    private let displayService = BonjourSignalingService.shared

    // Which side is currently active.
    private var activeRole: String?

    override public func load() {
        super.load()

        // ---------------------------------------------------------
        // SCANNER EVENTS
        // ---------------------------------------------------------

        scannerService.onDisplayFound = { [weak self] endpoint in
            self?.notifyListeners(
                "displayFound",
                data: [
                    "endpoint": String(describing: endpoint)
                ]
            )
        }

        scannerService.onDisplayLost = { [weak self] in
            self?.notifyListeners(
                "displayLost",
                data: [:]
            )
        }

        scannerService.onConnectionReady = { [weak self] in
            self?.notifyListeners(
                "connectionReady",
                data: [:]
            )
        }

        scannerService.onConnectionLost = { [weak self] in
            self?.notifyListeners(
                "connectionLost",
                data: [:]
            )
        }

        scannerService.onMessage = { [weak self] message in
            self?.notifyListeners(
                "message",
                data: message
            )
        }

        // ---------------------------------------------------------
        // DISPLAY EVENTS
        // ---------------------------------------------------------

        displayService.onConnectionReady = { [weak self] in
            self?.notifyListeners(
                "connectionReady",
                data: [:]
            )
        }

        displayService.onConnectionLost = { [weak self] in
            self?.notifyListeners(
                "connectionLost",
                data: [:]
            )
        }

        displayService.onMessage = { [weak self] message in
            self?.notifyListeners(
                "message",
                data: message
            )
        }
    }

    // -------------------------------------------------------------
    // START
    // -------------------------------------------------------------

    @objc public func start(_ call: CAPPluginCall) {

        let scannerKey = call.getString("scannerKey")?
            .trimmingCharacters(
                in: .whitespacesAndNewlines
            )

        let requestedMode = call.getString("mode")?
            .trimmingCharacters(
                in: .whitespacesAndNewlines
            )

        // =========================================================
        // SCANNER MODE
        // =========================================================

        if let scannerKey = scannerKey,
           !scannerKey.isEmpty {

            print(
                "[BonjourPlugin] Starting SCANNER mode:",
                scannerKey
            )

            activeRole = "scanner"

            // Make sure Display service is not running.
            displayService.stop()

            scannerService.start(
                scannerKey: scannerKey
            )

            scannerService.replayState()

            call.resolve([
                "role": "scanner",
                "mode": scannerKey
            ])

            return
        }

        // =========================================================
        // DISPLAY MODE
        // =========================================================

        if let mode = requestedMode,
           !mode.isEmpty {

            print(
                "[BonjourPlugin] Starting DISPLAY mode:",
                mode
            )

            activeRole = "display"

            // Make sure Scanner service is not running.
            scannerService.stop()

            displayService.start(
                mode: mode
            )

            displayService.replayState()

            call.resolve([
                "role": "display",
                "mode": mode
            ])

            return
        }

        // =========================================================
        // INVALID
        // =========================================================

        call.reject(
            "Missing scannerKey or mode"
        )
    }

    // -------------------------------------------------------------
    // STOP
    // -------------------------------------------------------------

    @objc public func stop(_ call: CAPPluginCall) {

        print(
            "[BonjourPlugin] Stopping active role:",
            activeRole ?? "none"
        )

        scannerService.stop()
        displayService.stop()

        activeRole = nil

        call.resolve()
    }

    // -------------------------------------------------------------
    // SEND
    // -------------------------------------------------------------

    @objc public func send(_ call: CAPPluginCall) {

        guard let options = call.options else {
            call.reject("Missing message")
            return
        }

        var message: [String: Any] = [:]

        for (key, value) in options {
            guard let key = key as? String else {
                continue
            }

            message[key] = value
        }

        guard !message.isEmpty else {
            call.reject("Message cannot be empty")
            return
        }

        print(
            "[BonjourPlugin] send role:",
            activeRole ?? "none",
            "type:",
            message["type"] ?? "unknown"
        )

        // ---------------------------------------------------------
        // SCANNER
        // ---------------------------------------------------------

        if activeRole == "scanner" {

            scannerService.send(message)

            call.resolve()
            return
        }

        // ---------------------------------------------------------
        // DISPLAY
        // ---------------------------------------------------------

        if activeRole == "display" {

            displayService.send(message) { error in

                if let error = error {

                    print(
                        "[BonjourPlugin] Display send failed:",
                        error
                    )

                    call.resolve([
                        "success": false,
                        "error": error.localizedDescription
                    ])

                } else {

                    call.resolve([
                        "success": true
                    ])
                }
            }

            return
        }

        call.reject(
            "Bonjour service is not started"
        )
    }
}