const SERVICE_UUID =
    "7e4a1000-6d7b-4a3c-9f21-8a5e2d6c1000";

const CHARACTERISTIC_UUID =
    "7e4a1001-6d7b-4a3c-9f21-8a5e2d6c1000";

class BluetoothSignaling {

    constructor() {
        this.device = null;
        this.server = null;
        this.service = null;
        this.characteristic = null;

        this.onMessageCallback = null;
        this.onConnectedCallback = null;
        this.onDisconnectedCallback = null;
    }

    async connect() {

        if (!navigator.bluetooth) {
            throw new Error(
                "Web Bluetooth is not supported in this browser."
            );
        }

        console.log("[Bluetooth] Requesting iPad...");

        this.device = await navigator.bluetooth.requestDevice({
            filters: [
                {
                    services: [SERVICE_UUID]
                }
            ],
            optionalServices: [
                SERVICE_UUID
            ]
        });

        console.log(
            "[Bluetooth] Device selected:",
            this.device.name
        );

        this.device.addEventListener(
            "gattserverdisconnected",
            () => {
                console.log("[Bluetooth] Disconnected");

                if (this.onDisconnectedCallback) {
                    this.onDisconnectedCallback();
                }
            }
        );

        console.log("[Bluetooth] Connecting GATT...");

        this.server = await this.device.gatt.connect();

        console.log("[Bluetooth] GATT connected");

        this.service = await this.server.getPrimaryService(
            SERVICE_UUID
        );

        console.log("[Bluetooth] Service found");

        this.characteristic =
            await this.service.getCharacteristic(
                CHARACTERISTIC_UUID
            );

        console.log("[Bluetooth] Characteristic found");

        await this.characteristic.startNotifications();

        this.characteristic.addEventListener(
            "characteristicvaluechanged",
            (event) => {

                const value =
                    event.target.value;

                const decoder =
                    new TextDecoder("utf-8");

                const message =
                    decoder.decode(value);

                console.log(
                    "[Bluetooth] Received:",
                    message
                );

                if (this.onMessageCallback) {
                    this.onMessageCallback(message);
                }
            }
        );

        if (this.onConnectedCallback) {
            this.onConnectedCallback();
        }

        // Phase 1 handshake
        await this.send("HELLO_FROM_CHROME");

        console.log(
            "[Bluetooth] HELLO_FROM_CHROME sent"
        );

        return {
            success: true,
            device: this.device.name
        };
    }

    async send(message) {

        if (!this.characteristic) {
            throw new Error(
                "Bluetooth is not connected."
            );
        }

        const encoder =
            new TextEncoder();

        const data =
            encoder.encode(message);

        await this.characteristic.writeValue(
            data
        );

        console.log(
            "[Bluetooth] Sent:",
            message
        );
    }

    onMessage(callback) {
        this.onMessageCallback = callback;
    }

    onConnected(callback) {
        this.onConnectedCallback = callback;
    }

    onDisconnected(callback) {
        this.onDisconnectedCallback = callback;
    }

    async disconnect() {

        if (
            this.device &&
            this.device.gatt &&
            this.device.gatt.connected
        ) {
            this.device.gatt.disconnect();
        }

        this.device = null;
        this.server = null;
        this.service = null;
        this.characteristic = null;

        console.log(
            "[Bluetooth] Disconnected manually"
        );
    }
}

export default new BluetoothSignaling();