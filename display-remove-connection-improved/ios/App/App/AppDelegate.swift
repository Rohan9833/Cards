
import UIKit
import Capacitor

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        // Bonjour starts through BonjourPlugin with the requested mode.
        // Do not start it here with the default "rotate" mode.
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Handle temporary interruptions if needed.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Release resources if needed.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Restore resources if needed.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Resume tasks if needed.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Clean up if needed.
    }

    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        let config = UISceneConfiguration(
            name: "Default Configuration",
            sessionRole: connectingSceneSession.role
        )
        config.delegateClass = SceneDelegate.self
        return config
    }
}
