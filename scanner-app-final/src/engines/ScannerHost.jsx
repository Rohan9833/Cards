import { useEffect, useMemo } from "react";

import { useWebRTC } from "../hooks/useWebRTC";
import { SignalingClient } from "../services/webrtc/signaling";
import ConnectionScreen from "../components/ConnectionScreen";
import { ENGINES } from "./registry";
import { PEER_ROLE } from "../config/constants";

export default function ScannerHost({ scanner }) {
  console.log("[ScannerHost] Render:", {
    key: scanner?.key,
    title: scanner?.title,
    engine: scanner?.engine,
  });

  const signaling = useMemo(() => {
    console.log("[ScannerHost] Creating SignalingClient:", {
      role: PEER_ROLE.SCANNER,
      scannerKey: scanner?.key,
    });

    return new SignalingClient({
      role: PEER_ROLE.SCANNER,
      scannerKey: scanner.key,
    });
  }, [scanner.key]);

  const webrtc = useWebRTC(signaling);

  useEffect(() => {
    console.log("[ScannerHost] Starting scanner:", {
      key: scanner.key,
      title: scanner.title,
      engine: scanner.engine,
    });

    console.log(
      "[ScannerHost] Connecting with scannerKey:",
      scanner.key
    );

    signaling.connect();

    return () => {
      console.log(
        "[ScannerHost] Cleaning up scanner:",
        scanner.key
      );

      signaling.close();
    };
  }, [signaling, scanner.key]);

  const Engine = ENGINES[scanner.engine];

  console.log("[ScannerHost] Engine:", {
    engine: scanner.engine,
    found: !!Engine,
  });

  if (!Engine) {
    console.error(
      "[ScannerHost] Unsupported scanner engine:",
      scanner.engine
    );

    return <UpdateRequired scanner={scanner} />;
  }

  if (!webrtc.connected) {
    console.log("[ScannerHost] Waiting for Display connection...");
    return <ConnectionScreen />;
  }

  console.log("[ScannerHost] Display connected. Rendering engine.");

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden">
      <Engine
        webrtc={webrtc}
        scanner={scanner}
      />
    </div>
  );
}

function UpdateRequired({ scanner }) {
  return (
    <div className="flex h-[100dvh] w-full items-center justify-center p-8 text-center text-slate-700">
      <div>
        <p className="text-lg font-semibold">
          {scanner.title}
        </p>

        <p className="mt-2 text-sm">
          Please update the app to use this scanner.
        </p>
      </div>
    </div>
  );
}