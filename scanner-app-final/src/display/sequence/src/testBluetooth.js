import bluetoothSignaling from "./bluetoothSignaling";

export async function testBluetooth() {

    bluetoothSignaling.onConnected(() => {
        console.log(
            "✅ BLUETOOTH CONNECTED"
        );
    });

    bluetoothSignaling.onMessage((message) => {

        console.log(
            "📥 BLUETOOTH MESSAGE:",
            message
        );

        if (message === "HELLO_FROM_IPAD") {
            console.log(
                "🎉 BLUETOOTH HANDSHAKE SUCCESS"
            );
        }
    });

    bluetoothSignaling.onDisconnected(() => {
        console.log(
            "❌ BLUETOOTH DISCONNECTED"
        );
    });

    await bluetoothSignaling.connect();
}