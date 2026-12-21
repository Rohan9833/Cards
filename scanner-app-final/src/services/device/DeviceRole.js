import { Device } from "@capacitor/device";

export const DEVICE_ROLE = {
    SCANNER: "scanner",
    DISPLAY: "display",
};

export async function getDeviceRole() {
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

    console.log(
        "[DeviceRole] Non-iOS device detected"
    );

    return DEVICE_ROLE.SCANNER;
}