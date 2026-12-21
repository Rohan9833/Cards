import Foundation
import Capacitor
import Network
import UIKit

@objc(NetworkStatusPlugin)
public class NetworkStatusPlugin: CAPPlugin {

    private let monitor = NWPathMonitor()
    private let monitorQueue = DispatchQueue(
        label: "network.status.monitor"
    )

    private var currentPath: NWPath?

    override public func load() {
        super.load()

        monitor.pathUpdateHandler = { [weak self] path in
            self?.currentPath = path

            print(
                "[NetworkStatus] path:",
                path.status == .satisfied ? "satisfied" : "not satisfied",
                "interface:",
                self?.interfaceName(path) ?? "none"
            )
        }

        monitor.start(queue: monitorQueue)
    }

    @objc func check(_ call: CAPPluginCall) {

        let path = currentPath ?? monitor.currentPath

        let connected = path.status == .satisfied

        let wifi = path.usesInterfaceType(.wifi)

        let cellular = path.usesInterfaceType(.cellular)

        let wired = path.usesInterfaceType(.wiredEthernet)

        print(
            "[NetworkStatus] check:",
            "connected =", connected,
            "wifi =", wifi,
            "cellular =", cellular,
            "wired =", wired
        )

        call.resolve([
            "connected": connected,
            "wifi": wifi,
            "cellular": cellular,
            "wired": wired,
            "interface": interfaceName(path)
        ])
    }

    @objc func openSettings(_ call: CAPPluginCall) {

        guard let url = URL(
            string: UIApplication.openSettingsURLString
        ) else {
            call.reject("Unable to open Settings")
            return
        }

        DispatchQueue.main.async {

            UIApplication.shared.open(
                url,
                options: [:]
            ) { success in

                if success {
                    call.resolve([
                        "opened": true
                    ])
                } else {
                    call.reject(
                        "Unable to open Settings"
                    )
                }
            }
        }
    }

    private func interfaceName(
        _ path: NWPath
    ) -> String {

        if path.usesInterfaceType(.wifi) {
            return "wifi"
        }

        if path.usesInterfaceType(.cellular) {
            return "cellular"
        }

        if path.usesInterfaceType(.wiredEthernet) {
            return "wired"
        }

        return "none"
    }
}