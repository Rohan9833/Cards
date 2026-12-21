import { useEffect, useMemo } from "react";

import { useWebRTC } from "../src/hooks/useWebRTC";
import { SignalingClient } from "../src/services/webrtc/signaling";

import CardSequenceScanner from "./components/CardSequenceScanner";
import ConnectionScreen from "../src/components/ConnectionScreen";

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
    console.log(
      "[Sequence Scanner] Connecting to signaling server..."
    );

    signaling.connect();

    return () => {
      console.log(
        "[Sequence Scanner] Closing signaling connection..."
      );

      signaling.close();
    };
  }, [signaling]);

  /*
   * Show waiting screen until connected.
   */
  if (!webrtc.connected) {
    return <ConnectionScreen />;
  }

  /*
   * Show Sequence scanner once connected.
   */
  return (
    <div className="relative h-[100dvh] w-full overflow-hidden">
      <CardSequenceScanner
        webrtc={webrtc}
      />
    </div>
  );
}