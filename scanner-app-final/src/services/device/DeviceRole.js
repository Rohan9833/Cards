
import { Device } from "@capacitor/device";

export const DEVICE_ROLE = {
    SCANNER: "scanner",
    DISPLAY: "display",
};

// Detect iPad when running in a browser (Safari/Chrome).
function isIPadBrowser() {
    if (typeof navigator === "undefined") {
        return false;
    }

    const userAgent = navigator.userAgent || "";
    const platform = navigator.platform || "";
    const touchPoints = navigator.maxTouchPoints || 0;

    const isIPad =
        /iPad/i.test(userAgent) ||
        (platform === "MacIntel" && touchPoints > 1);

    alert(
        "DEVICE DETECTION\n\n" +
        "User Agent: " + userAgent + "\n\n" +
        "Platform: " + platform + "\n\n" +
        "Touch Points: " + touchPoints + "\n\n" +
        "Detected as iPad: " + isIPad
    );

    return isIPad;
}
export async function getDeviceRole() {
    // 1. Browser-based iPad detection.
    if (isIPadBrowser()) {
        console.log("[DeviceRole] iPad browser detected");

        return DEVICE_ROLE.DISPLAY;
    }

    // 2. Native Capacitor device detection.
    try {
        const info = await Device.getInfo();

        console.log("[DeviceRole] Device info:", info);

        if (info.platform === "ios") {
            const model = info.model?.toLowerCase() || "";

            if (model.includes("ipad")) {
                console.log("[DeviceRole] iPad detected");

                return DEVICE_ROLE.DISPLAY;
            }

            console.log("[DeviceRole] iPhone detected");

            return DEVICE_ROLE.SCANNER;
        }
    } catch (error) {
        console.error(
            "[DeviceRole] Device detection failed:",
            error
        );
    }

    // 3. All other devices default to Scanner.
    console.log("[DeviceRole] Non-iOS device detected");

    return DEVICE_ROLE.SCANNER;
}
