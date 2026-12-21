import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CARD_IDS } from "../actions";
const API_URL = import.meta.env.VITE_API_URL;
const STABLE_FRAMES = 5;
const LOST_FRAMES = 12;
const DETECT_INTERVAL = 80;
const MAX_WIDTH = 960;

export default function CardSequenceScanner({ webrtc }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const triggeredRef = useRef("");
 const [showTick, setShowTick] = useState(false);
  const [live, setLive] = useState("");
  const [error, setError] = useState("");


const scanCard = async () => {
  console.log("[SCAN API] scanCard() CALLED");

  try {
    const response = await fetch(
      `${API_URL}/api/mr/scan`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          scannerType: "sequence",
        }),
      }
    );

    console.log("[SCAN API] Response status:", response.status);

    if (!response.ok) {
      throw new Error(`API failed: ${response.status}`);
    }

    console.log("[SCAN API] Sequence scan sent successfully");
  } catch (error) {
    console.error("[SCAN API] Failed:", error);
  }
};
  useEffect(() => {
    if (!window.AR) {
      setError("js-aruco2 not loaded. Check the <script> tags in index.html.");
      return;
    }

    const detector = new window.AR.Detector({
      dictionaryName: "ARUCO",
    });

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d", {
      willReadFrequently: true,
    });

    let raf;
    let stream;
    let last = 0;
    let lastSeq = "";
    let stable = 0;
    let lost = 0;
    let cancelled = false;

    const loop = (t) => {
      raf = requestAnimationFrame(loop);

      if (
        t - last < DETECT_INTERVAL ||
        video.readyState < 2
      ) {
        return;
      }

      last = t;

      const scale = Math.min(
        1,
        MAX_WIDTH / video.videoWidth
      );

      const w = Math.round(video.videoWidth * scale);
      const h = Math.round(video.videoHeight * scale);

      if (
        canvas.width !== w ||
        canvas.height !== h
      ) {
        canvas.width = w;
        canvas.height = h;
      }

      ctx.drawImage(video, 0, 0, w, h);

      const found = new Map();

      let ax = 0;
      let ay = 0;

      detector
        .detect(ctx.getImageData(0, 0, w, h))
        .forEach((m) => {
          if (
            !CARD_IDS.includes(m.id) ||
            found.has(m.id)
          ) {
            return;
          }

          const c = m.corners;

          found.set(m.id, {
            x:
              (c[0].x +
                c[1].x +
                c[2].x +
                c[3].x) /
              4,

            y:
              (c[0].y +
                c[1].y +
                c[2].y +
                c[3].y) /
              4,
          });

          const dx = c[1].x - c[0].x;
          const dy = c[1].y - c[0].y;

          const len = Math.hypot(dx, dy) || 1;

          ax += dx / len;
          ay += dy / len;

          
        });

      const seq =
        found.size === CARD_IDS.length
          ? [...found.entries()]
              .sort(
                (a, b) =>
                  a[1].x * ax +
                    a[1].y * ay -
                    (b[1].x * ax +
                      b[1].y * ay)
              )
              .map(([id]) => id)
              .join("")
          : "";

      setLive((p) =>
        p === seq ? p : seq
      );

      if (!seq) {
        stable = 0;
        lastSeq = "";

        if (++lost >= LOST_FRAMES) {
          triggeredRef.current = "";
        }

        return;
      }

      lost = 0;

      if (seq === lastSeq) {
        stable++;
      } else {
        lastSeq = seq;
        stable = 1;
      }

if (
  stable >= STABLE_FRAMES &&
  seq !== triggeredRef.current
) {
  triggeredRef.current = seq;

  console.log("🔥🔥🔥 SEQUENCE ACCEPTED:", seq);

// API CALL
const token = localStorage.getItem("accessToken");

console.log(
  "🔥🔥🔥 SCAN API TOKEN EXISTS:",
  !!token
);

fetch(`${API_URL}/api/mr/scan`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({
    scannerType: "sequence",
  }),
})
  .then(async (response) => {
    console.log(
      "🔥🔥🔥 SCAN API STATUS:",
      response.status
    );

    const text = await response.text();

    console.log(
      "🔥🔥🔥 SCAN API RESPONSE:",
      text
    );
  })
  .catch((error) => {
    console.error(
      "🔥🔥🔥 SCAN API ERROR:",
      error
    );
  });

  // Existing Bonjour/WebRTC
  webrtc.send({
    type: "SEQUENCE",
    sequence: seq,
  });

  setShowTick(true);

  setTimeout(() => {
    setShowTick(false);
  }, 500);
}};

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
            .forEach((t) => t.stop());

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

    return () => {
      cancelled = true;

      cancelAnimationFrame(raf);

      stream
        ?.getTracks()
        .forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-black">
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
        <div className="absolute left-3 top-3 z-10 rounded bg-red-600/80 px-3 py-1 text-sm text-white">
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