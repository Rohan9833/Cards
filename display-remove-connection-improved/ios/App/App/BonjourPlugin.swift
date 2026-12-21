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

    private let service = BonjourSignalingService.shared

    private static let supportedModes: Set<String> = [
        "rotate",
        "sequence",
        "equalizer",
        "remove",
        "animation",
        "puzzle",
        "questionnaire"
    ]

    override public func load() {
        super.load()

        service.onConnectionReady = { [weak self] in
            self?.notifyListeners(
                "connectionReady",
                data: [:]
            )
        }

        service.onConnectionLost = { [weak self] in
            self?.notifyListeners(
                "connectionLost",
                data: [:]
            )
        }

        service.onMessage = { [weak self] message in
            self?.notifyListeners(
                "message",
                data: message
            )
        }
    }

    @objc public func start(_ call: CAPPluginCall) {

        let requestedMode = call.getString("mode", "")
            .trimmingCharacters(in: .whitespacesAndNewlines)

        let mode = requestedMode.isEmpty
            ? "rotate"
            : requestedMode

        guard Self.supportedModes.contains(mode) else {
            print("[Display BonjourPlugin] Unsupported mode: \(mode)")

            call.reject(
                "Unsupported display mode: \(mode)"
            )
            return
        }

        print("[Display BonjourPlugin] Starting with mode: \(mode)")

        service.start(mode: mode)

        service.replayState()

        call.resolve([
            "mode": mode
        ])
    }

    @objc public func stop(_ call: CAPPluginCall) {

        print("[Display BonjourPlugin] Stopping Bonjour")

        service.stop()

        call.resolve()
    }

    @objc public func send(_ call: CAPPluginCall) {

        print("[Display BonjourPlugin] send() CALLED")

        guard let options = call.options else {

            print("[Display BonjourPlugin] send() no options")

            call.resolve([
                "success": false,
                "error": "No message supplied"
            ])

            return
        }

        var message: [String: Any] = [:]

        for (key, value) in options {

            if let key = key as? String {
                message[key] = value
            }
        }

        guard !message.isEmpty else {

            print("[Display BonjourPlugin] send() empty message")

            call.resolve([
                "success": false,
                "error": "Message cannot be empty"
            ])

            return
        }

        print(
            "[Display BonjourPlugin] message:",
            message
        )

        service.send(message) { error in

            if let error = error {

                print(
                    "[Display BonjourPlugin] send failed:",
                    error
                )

                call.resolve([
                    "success": false,
                    "error": error.localizedDescription
                ])

            } else {

                print(
                    "[Display BonjourPlugin] send completed successfully"
                )

                call.resolve([
                    "success": true
                ])
            }
        }
    }
}