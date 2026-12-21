import { useEffect, useMemo } from "react";

import { useWebRTC } from "./hooks/useWebRTC";
import { SignalingClient } from "./services/webrtc/signaling";

import CardDirectionScanner from "./components/scanner/CardDirectionScanner";
import ScannerWaiting from "./components/ConnectionScreen";

export default function App() {
    /*
     * Create exactly one signaling client.
     */
    const signaling = useMemo(
        () => new SignalingClient(),
        []
    );

    /*
     * Pass signaling into WebRTC.
     */
    const webrtc = useWebRTC(signaling);

    /*
     * Connect Scanner to signaling server.
     */
    useEffect(() => {
        console.log("[Scanner] Connecting to signaling server...");

        signaling.connect();

        return () => {
            console.log("[Scanner] Closing signaling connection...");
            signaling.close();
        };
    }, [signaling]);

    const handleTrigger = (path) => {
        console.log("[App] Trigger:", path);
    };

    /*
     * Show the Scanner waiting page until
     * WebRTC/DataChannel is actually connected.
     */
    if (!webrtc.connected) {
        return <ScannerWaiting />;
    }

    /*
     * Show the actual Scanner UI once connected.
     */
    return (
        <div className="relative h-[100dvh] w-full overflow-hidden">
            <CardDirectionScanner
                onTrigger={handleTrigger}
                webrtc={webrtc}
            />
        </div>
    );
}