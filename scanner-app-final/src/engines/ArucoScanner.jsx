import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { withDefaults } from "./defaults";
import { PROCESSORS } from "./processors";
import { logScan, sendMessage } from "./common";
import { useArucoCamera } from "./useArucoCamera";

/**
 * One component for every ARUCO engine (sequence, missing, rotation,
 * position, layout). `scanner` is the manifest entry from the backend:
 *   { key, engine, config, ... }
 */
export default function ArucoScanner({ webrtc, scanner }) {
  const cfg = useMemo(
    () => withDefaults(scanner.engine, scanner.config),
    [scanner.engine, scanner.config]
  );

  // fresh processor (fresh counters) whenever the config changes
  const processor = useMemo(
    () => PROCESSORS[scanner.engine](cfg),
    [scanner.engine, cfg]
  );

  const webrtcRef = useRef(webrtc);
  webrtcRef.current = webrtc;

  const [showTick, setShowTick] = useState(false);
  const [status, setStatus] = useState(null); // layout engine only
  const tickTimer = useRef(null);
  const lastStatusKey = useRef("");

  useEffect(() => () => clearTimeout(tickTimer.current), []);

  const onFrame = (markers, dims) => {
    const r = processor(markers, dims);
    if (r.skip) return;

    if (r.status) {
      const key = r.status.status + r.status.text + r.status.sent;
      if (key !== lastStatusKey.current) {
        lastStatusKey.current = key;
        setStatus(r.status);
      }
    }

    if (r.fire == null) return;

    if (cfg.logScans) logScan(scanner.key, r.fire);
    sendMessage(webrtcRef.current, cfg.message, r.fire);

    if (!r.status) {
      setShowTick(true);
      clearTimeout(tickTimer.current);
      tickTimer.current = setTimeout(() => setShowTick(false), cfg.tickMs);
    }
  };

  const { videoRef, canvasRef, error } = useArucoCamera({
    detectInterval: cfg.detectInterval,
    maxWidth: cfg.maxWidth,
    onFrame,
  });

  const bannerColour =
    status?.status === "ok"
      ? "bg-green-600"
      : status?.status === "error"
        ? "bg-red-600"
        : "bg-black/60";

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-black">
      <video ref={videoRef} playsInline muted className="hidden" />

      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full object-contain"
      />

      {cfg.showLine && <ScannerLine y={cfg.lineY} />}

      {error && (
        <div className="absolute left-3 top-3 z-10 rounded bg-black/60 px-3 py-1 text-sm text-white">
          {error}
        </div>
      )}

      {status && (
        <div className="absolute inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-6">
          <div
            className={`rounded-xl px-6 py-4 text-center text-lg font-semibold text-white shadow-lg ${bannerColour}`}
          >
            {status.status === "ok" && status.sent ? "✓ " : ""}
            {status.status === "error" ? "✗ " : ""}
            {status.text}
          </div>
        </div>
      )}

      {showTick && createPortal(<Tick />, document.body)}
    </div>
  );
}

function Tick() {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2147483647,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          width: 112,
          height: 112,
          borderRadius: "50%",
          background: "#22c55e",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 0 40px rgba(34,197,94,0.6)",
        }}
      >
        <span style={{ fontSize: 72, lineHeight: 1, fontWeight: "bold", color: "white" }}>
          ✓
        </span>
      </div>
    </div>
  );
}

function ScannerLine({ y }) {
  return (
    <div
      className="pointer-events-none absolute left-0 z-[1] w-full"
      style={{ top: `${y * 100}%`, height: "6px", transform: "translateY(-50%)" }}
    >
      <style>{`@keyframes scannerPulse { 0%,100% { opacity: .55 } 50% { opacity: 1 } }`}</style>

      <div
        className="absolute inset-x-0 top-1/2 -translate-y-1/2"
        style={{
          height: "18px",
          background:
            "linear-gradient(to bottom, transparent, rgba(239,68,68,0.18), rgba(239,68,68,0.55), rgba(239,68,68,0.18), transparent)",
          filter: "blur(4px)",
        }}
      />
      <div
        className="absolute inset-x-0 top-1/2 -translate-y-1/2"
        style={{
          height: "2px",
          background:
            "linear-gradient(to right, transparent 0%, rgba(239,68,68,0.45) 10%, #ef4444 30%, #ff6b6b 50%, #ef4444 70%, rgba(239,68,68,0.45) 90%, transparent 100%)",
          boxShadow:
            "0 0 6px #ef4444, 0 0 14px rgba(239,68,68,0.9), 0 0 28px rgba(239,68,68,0.5)",
          animation: "scannerPulse 1.2s ease-in-out infinite",
        }}
      />
    </div>
  );
}
