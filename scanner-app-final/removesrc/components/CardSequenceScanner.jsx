import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CARD_IDS } from "../actions";

const REQUIRED_CARDS = 2;

const STABLE_FRAMES = 5;
const LOST_FRAMES = 12;
const DETECT_INTERVAL = 80;
const MAX_WIDTH = 960;
const API_URL = import.meta.env.VITE_API_URL;
// Missing marker -> sequence to send
const SEQUENCE_BY_MISSING_CARD = {
  1: "123",
  2: "231",
  3: "321",
};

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
          scannerType: "remove",
        }),
      }
    );

    const text = await response.text();

    console.log(
      "[SCAN API] Response status:",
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
      "[SCAN API] Sequence scan sent successfully"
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
      setError(
        "js-aruco2 not loaded. Check the <script> tags in index.html."
      );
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

      detector
        .detect(
          ctx.getImageData(
            0,
            0,
            w,
            h
          )
        )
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
        });

      /*
       * We need exactly 2 of the 3 markers.
       *
       * 3 markers -> ignore
       * 2 markers -> determine missing marker
       * 1 marker  -> ignore
       * 0 markers -> ignore
       */

      if (found.size !== REQUIRED_CARDS) {
        setLive("");

        stable = 0;
        lastSeq = "";

        lost++;

        if (lost >= LOST_FRAMES) {
          triggeredRef.current = "";
        }

        return;
      }

      lost = 0;

      /*
       * Find which marker is missing.
       *
       * CARD_IDS = [1, 2, 3]
       *
       * found = [2, 3]
       * missing = 1
       *
       * found = [1, 3]
       * missing = 2
       *
       * found = [1, 2]
       * missing = 3
       */

      const missingCard = CARD_IDS.find(
        (id) => !found.has(id)
      );

      if (missingCard === undefined) {
        return;
      }

      /*
       * Convert missing marker into
       * the sequence that should be sent.
       */

      const seq =
        SEQUENCE_BY_MISSING_CARD[missingCard];

      if (!seq) {
        return;
      }

      setLive((previous) =>
        previous === seq ? previous : seq
      );

      /*
       * Stability check.
       *
       * The same missing marker must be detected
       * for several frames before triggering.
       */

      if (seq === lastSeq) {
        stable++;
      } else {
        lastSeq = seq;
        stable = 1;
      }

      /*
       * Send only once for this sequence.
       */

      if (
        stable >= STABLE_FRAMES &&
        seq !== triggeredRef.current
      ) {
        triggeredRef.current = seq;

        console.log(
          "2-CARD SEQUENCE DETECTED:",
          seq
        );

        console.log(
          "MISSING CARD:",
          missingCard
        );

        console.log(
          "DETECTED CARDS:",
          [...found.keys()]
        );

        webrtc.send({
          type: "SEQUENCE",
          sequence: seq,
        });

        setShowTick(true);

        setTimeout(() => {
          setShowTick(false);
        }, 500);
      }
    };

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
        .forEach((track) => track.stop());
    };
  }, []);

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
        <div className="absolute left-3 top-3 z-10 rounded bg-red-600/80 px-3 py-1 text-sm text-white">
          {error}
        </div>
      )}

      {live && (
        <div className="absolute bottom-5 left-1/2 z-20 -translate-x-1/2 rounded-full bg-black/70 px-5 py-2 text-lg font-bold text-white">
          {live}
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
                boxShadow:
                  "0 0 40px rgba(34,197,94,0.6)",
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