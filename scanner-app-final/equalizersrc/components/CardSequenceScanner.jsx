
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MARKER_IDS } from "../actions";

const DETECT_INTERVAL = 50;
const MAX_WIDTH = 960;
const LOST_FRAMES = 12;
const API_URL = import.meta.env.VITE_API_URL;
// 0 = top, 1 = bottom of the frame
// Card above the line = "123", below the line = "132"
const LINE_Y = 0.5;

const TICK_MS = 500;

export default function CardDirectionScanner({ webrtc }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  // Always points at the latest webrtc object
  const webrtcRef = useRef(webrtc);
  webrtcRef.current = webrtc;

  const [showTick, setShowTick] = useState(false);
  const [error, setError] = useState("");
const scanCard = async () => {
  console.log("[SCAN API] Direction scan called");

  try {
    const token = localStorage.getItem("accessToken");

    console.log(
      "[SCAN API] Token exists:",
      !!token
    );

    const response = await fetch(
      `${API_URL}/api/mr/scan`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          scannerType: "equalizer",
        }),
      }
    );

    const text = await response.text();

    console.log(
      "[SCAN API] Status:",
      response.status
    );

    console.log(
      "[SCAN API] Response:",
      text
    );

    if (!response.ok) {
      throw new Error(
        `API failed: ${response.status}`
      );
    }

    console.log(
      "[SCAN API] Direction scan sent successfully"
    );
  } catch (error) {
    console.error(
      "[SCAN API] Failed:",
      error
    );
  }
};
  useEffect(() => {
    if (!window.AR) {
      setError("js-aruco2 not loaded. Check the <script> tags in index.html.");
      return;
    }

    const detector = new window.AR.Detector({ dictionaryName: "ARUCO" });

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    let raf;
    let stream;
    let last = 0;
    let lost = 0;
    let cancelled = false;
    let tickTimer = null;

    // 1 = above the line, -1 = below
    let lastSentPos = null;

    const loop = (t) => {
      raf = requestAnimationFrame(loop);

      if (t - last < DETECT_INTERVAL || video.readyState < 2) {
        return;
      }

      last = t;

      // Resize canvas
      const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
      const w = Math.round(video.videoWidth * scale);
      const h = Math.round(video.videoHeight * scale);

      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      ctx.drawImage(video, 0, 0, w, h);

      // Detect markers
      const found = new Map();

      detector.detect(ctx.getImageData(0, 0, w, h)).forEach((m) => {
        if (!MARKER_IDS.includes(m.id) || found.has(m.id)) {
          return;
        }

        const c = m.corners;

        found.set(m.id, {
          y: (c[0].y + c[1].y + c[2].y + c[3].y) / 4,
        });
      });

      // Markers missing
      if (found.size !== MARKER_IDS.length) {
        lost++;

        if (lost >= LOST_FRAMES) {
          lastSentPos = null;
        }

        return;
      }

      lost = 0;

      // Average Y of all markers: 0 = top, 1 = bottom
      const ys = [...found.values()].map((p) => p.y);
      const norm = ys.reduce((a, b) => a + b, 0) / ys.length / h;

      // Above the line = 1, below the line = -1
      const position = norm < LINE_Y ? 1 : -1;

      if (position === lastSentPos) {
        return;
      }

      lastSentPos = position;
scanCard();
      try {
        webrtcRef.current?.send({
          type: "CARD_ROTATION",
          rotation: position === 1 ? "123" : "132",
        });
      } catch (e) {
        // Display not connected yet - ignore
      }

      setShowTick(true);
      clearTimeout(tickTimer);
      tickTimer = setTimeout(() => setShowTick(false), TICK_MS);
    };

    // Start camera
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "environment",
            width: { ideal: 1280 },
          },
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        video.srcObject = stream;

        await video.play();

        raf = requestAnimationFrame(loop);
      } catch (e) {
        setError(
          "Camera unavailable: " +
            e.message +
            " (camera needs https or localhost)"
        );
      }
    })();

    // Cleanup
    return () => {
      cancelled = true;

      clearTimeout(tickTimer);
      cancelAnimationFrame(raf);

      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[9999] h-[100dvh] w-full overflow-hidden bg-black">
      <video ref={videoRef} playsInline muted className="hidden" />

      {/* Camera / scanner */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 z-0 h-full w-full object-contain"
      />

      {/* Scanner line */}
      <div
        className="pointer-events-none absolute left-0 z-[1] w-full"
        style={{
          top: `${LINE_Y * 100}%`,
          height: "6px",
          transform: "translateY(-50%)",
        }}
      >
        {/* Scanner glow */}
        <div
          className="absolute inset-x-0 top-1/2 -translate-y-1/2"
          style={{
            height: "18px",
            background:
              "linear-gradient(to bottom, transparent, rgba(239,68,68,0.18), rgba(239,68,68,0.55), rgba(239,68,68,0.18), transparent)",
            filter: "blur(4px)",
          }}
        />

        {/* Main scanner beam */}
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

      {/* Error */}
      {error && (
        <div className="absolute left-3 top-3 z-10 rounded bg-black/60 px-3 py-1 text-sm text-white">
          {error}
        </div>
      )}

      {/* Success tick */}
      {showTick &&
        createPortal(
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
              <span
                style={{
                  fontSize: 72,
                  lineHeight: 1,
                  fontWeight: "bold",
                  color: "white",
                }}
              >
                ✓
              </span>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

