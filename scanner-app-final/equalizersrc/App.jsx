import { useEffect, useMemo } from "react";

import { useWebRTC } from "../src/hooks/useWebRTC";
import { SignalingClient } from "../src/services/webrtc/signaling";

import Scan from "./pages/Scan";
import ConnectionScreen from "../src/components/ConnectionScreen";

export default function App() {
  const signaling = useMemo(
    () => new SignalingClient(),
    []
  );

  const webrtc = useWebRTC(signaling);

  useEffect(() => {
    console.log(
      "[Equalizer Scanner] Connecting to signaling server..."
    );

    signaling.connect();

    return () => {
      console.log(
        "[Equalizer Scanner] Closing signaling connection..."
      );

      signaling.close();
    };
  }, [signaling]);

  if (!webrtc.connected) {
    return <ConnectionScreen />;
  }

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden">
      <Scan webrtc={webrtc} />
    </div>
  );
}