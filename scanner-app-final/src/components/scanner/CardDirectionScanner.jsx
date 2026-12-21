import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MARKER_IDS } from "../../actions";

// =========================================================
// DETECTION CONFIGURATION
// =========================================================
const API_URL = import.meta.env.VITE_API_URL;
const STABLE_FRAMES = 5;
const LOST_FRAMES = 12;
const DETECT_INTERVAL = 80;
const MAX_WIDTH = 960;

// Angle from marker 1 -> marker 2 when the card is held
// upright in its reference orientation.
const REFERENCE_ANGLE = 45;

export default function CardRotationScanner({ webrtc }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const triggeredRef = useRef("");

  // Keep the same transport pattern as the old scanner.
  const webrtcRef = useRef(webrtc);

  const [error, setError] = useState("");
  const [showTick, setShowTick] = useState(false);

  // =========================================================
  // UPDATE REFS
  // =========================================================


const scanCard = async () => {
  try {
    const token = localStorage.getItem("accessToken");

    console.log("[SCAN API] Token exists:", !!token);

    const response = await fetch(
      `${API_URL}/api/mr/scan`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          scannerType: "rotate",
        }),
      },
    );

    const responseText = await response.text();

    console.log("[SCAN API] Status:", response.status);
    console.log("[SCAN API] Response:", responseText);

    if (!response.ok) {
      throw new Error(`API failed: ${response.status}`);
    }

    console.log("[SCAN API] Scan sent successfully");
  } catch (error) {
    console.error("[SCAN API] Failed:", error);
  }
};
  useEffect(() => {
    webrtcRef.current = webrtc;
  }, [webrtc]);

  // =========================================================
  // CAMERA + ARUCO DETECTION
  // =========================================================

  useEffect(() => {
    if (!window.AR) {
      setError(
        "js-aruco2 not loaded. Check the <script> tags in index.html.",
      );
      return;
    }

    const detector = new window.AR.Detector({
      dictionaryName: "ARUCO",
    });

    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas) {
      setError("Camera elements are not available.");
      return;
    }

    const ctx = canvas.getContext("2d", {
      willReadFrequently: true,
    });

    if (!ctx) {
      setError("Could not create canvas context.");
      return;
    }

    let raf = null;
    let stream = null;

    let lastDetectionTime = 0;
    let lastState = "";
    let stable = 0;
    let lost = 0;
    let cancelled = false;

    // =======================================================
    // DETECTION LOOP
    // =======================================================

    const loop = (timestamp) => {
      if (cancelled) {
        return;
      }

      raf = requestAnimationFrame(loop);

      if (
        timestamp - lastDetectionTime <
        DETECT_INTERVAL
      ) {
        return;
      }

      if (
        video.readyState < 2 ||
        !video.videoWidth ||
        !video.videoHeight
      ) {
        return;
      }

      lastDetectionTime = timestamp;

      // =====================================================
      // RESIZE CANVAS
      // =====================================================

      const scale = Math.min(
        1,
        MAX_WIDTH / video.videoWidth,
      );

      const width = Math.round(
        video.videoWidth * scale,
      );

      const height = Math.round(
        video.videoHeight * scale,
      );

      if (
        canvas.width !== width ||
        canvas.height !== height
      ) {
        canvas.width = width;
        canvas.height = height;
      }

      // =====================================================
      // DRAW CAMERA
      // =====================================================

      ctx.drawImage(
        video,
        0,
        0,
        width,
        height,
      );

      // =====================================================
      // DETECT ARUCO MARKERS
      // =====================================================

      const found = new Map();

      detector
        .detect(
          ctx.getImageData(
            0,
            0,
            width,
            height,
          ),
        )
        .forEach((marker) => {
          if (
            !MARKER_IDS.includes(marker.id) ||
            found.has(marker.id)
          ) {
            return;
          }

          const corners = marker.corners;

          if (
            !corners ||
            corners.length !== 4
          ) {
            return;
          }

          found.set(marker.id, {
            x:
              (
                corners[0].x +
                corners[1].x +
                corners[2].x +
                corners[3].x
              ) / 4,

            y:
              (
                corners[0].y +
                corners[1].y +
                corners[2].y +
                corners[3].y
              ) / 4,
          });
        });

      // =====================================================
      // CALCULATE ROTATION
      // =====================================================

      let state = "";

      if (
        found.size === MARKER_IDS.length
      ) {
        const [id1, id2] = MARKER_IDS;

        const p1 = found.get(id1);
        const p2 = found.get(id2);

        if (p1 && p2) {
          // Angle from marker 1 -> marker 2.
          const rawDeg =
            (
              Math.atan2(
                p2.y - p1.y,
                p2.x - p1.x,
              ) *
              180
            ) /
            Math.PI;

          // Difference from reference angle.
          let rotation =
            rawDeg - REFERENCE_ANGLE;

          // Normalize to 0 -> 360.
          rotation =
            ((rotation % 360) + 360) %
            360;

          // Snap to nearest 90-degree bucket.
          const bucket =
            (Math.round(rotation / 90) * 90) %
            360;

          state = String(bucket);

          console.log(
            "[CARD ROTATION]",
            {
              rawDeg,
              rotation,
              state,
            },
          );
        }
      }

      // =====================================================
      // MARKERS LOST
      // =====================================================

      if (!state) {
        stable = 0;
        lastState = "";

        lost++;

        if (lost >= LOST_FRAMES) {
          triggeredRef.current = "";
        }

        return;
      }

      lost = 0;

      // =====================================================
      // STABILITY
      // =====================================================

      if (state === lastState) {
        stable++;
      } else {
        lastState = state;
        stable = 1;
      }

      // =====================================================
      // STABLE ROTATION TRIGGER
      // =====================================================

      if (
        stable >= STABLE_FRAMES &&
        state !== triggeredRef.current
      ) {
        triggeredRef.current = state;

        console.log(
          "[CARD ROTATION TRIGGER]",
          state,
        );
        
        scanCard();
        // ===================================================
        // SEND TO DISPLAY
        // ===================================================

        console.log(
          "[TCP ROTATION CHECK]",
          {
            connected:
              webrtcRef.current?.connected,
            rotation: state,
          },
        );

        if (
          webrtcRef.current?.connected
        ) {
          try {
            webrtcRef.current.send({
              type: "CARD_ROTATION",
              rotation: state,
            });

            console.log(
              "[TCP] Rotation sent:",
              state,
            );
          } catch (error) {
            console.error(
              "[TCP] Failed to send rotation:",
              error,
            );
          }
        } else {
          console.warn(
            "[TCP] Cannot send rotation: Display not connected",
          );
        }


        // ===================================================
        // SUCCESS TICK
        // ===================================================

        setShowTick(true);

        setTimeout(() => {
          setShowTick(false);
        }, 500);
      }
    };

    // =========================================================
    // START CAMERA
    // =========================================================

    (async () => {
      try {
        stream =
          await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: "environment",
              width: {
                ideal: 1280,
              },
            },
          });

        if (cancelled) {
          stream
            .getTracks()
            .forEach((track) => track.stop());

          return;
        }

        video.srcObject = stream;

        await video.play();

        raf = requestAnimationFrame(loop);
      } catch (e) {
        console.error(
          "[CARD ROTATION] Camera error:",
          e,
        );

        setError(
          "Camera unavailable: " +
            e.message +
            " (camera needs https or localhost)",
        );
      }
    })();

    // =========================================================
    // CLEANUP
    // =========================================================

    return () => {
      cancelled = true;

      if (raf) {
        cancelAnimationFrame(raf);
      }

      stream
        ?.getTracks()
        .forEach((track) => track.stop());
    };
  }, []);

  // =========================================================
  // UI
  // =========================================================

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-black">
      <video
        ref={videoRef}
        playsInline
        muted
        className="hidden"
      />

      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full object-contain"
      />

      {error && (
        <div className="absolute left-3 top-3 rounded bg-black/60 px-3 py-1 text-sm text-white">
          {error}
        </div>
      )}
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

