import { useEffect, useRef, useState } from "react";

/* =========================================================
   LAYOUT TO CHECK

        +-----------------------+
        |           1           |
        +-----------+-----------+
        |     2     |     3     |
        +-----------+-----------+

   Marker IDs:  1 = top,  2 = bottom-left,  3 = bottom-right

   Only the RELATIVE position matters. The markers can be anywhere
   in the camera view and any size:
     - marker 1 must be above both 2 and 3
     - marker 2 must be to the left of marker 3
========================================================= */

const ID_TOP = 1;
const ID_BOTTOM_LEFT = 2;
const ID_BOTTOM_RIGHT = 3;

// Message sent when the three pieces are joined in the right order
const SUCCESS_MESSAGE = { type: "MARKERS_JOINED", value: 1 };

// Order must stay correct this many consecutive frames before sending
const STABLE_FRAMES = 8;

// Detection width (px). Higher = finds smaller markers, but slower.
const DETECT_WIDTH = 960;

const toMarker = (corners) => {
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);

    return {
        cx: xs.reduce((a, b) => a + b, 0) / 4,
        cy: ys.reduce((a, b) => a + b, 0) / 4,
        w: Math.max(...xs) - Math.min(...xs),
        h: Math.max(...ys) - Math.min(...ys),
    };
};

/*
 * Returns { status, text }
 *   status: "waiting" | "error" | "ok"
 */
function checkLayout(found) {
    const top = found[ID_TOP];
    const bl = found[ID_BOTTOM_LEFT];
    const br = found[ID_BOTTOM_RIGHT];

    const missing = [ID_TOP, ID_BOTTOM_LEFT, ID_BOTTOM_RIGHT].filter(
        (id) => !found[id]
    );

    if (missing.length > 0) {
        return {
            status: "waiting",
            text: `Show all 3 pieces (missing: ${missing.join(", ")})`,
        };
    }

    // 1) Top piece must be above both bottom pieces
    if (top.cy > bl.cy && top.cy > br.cy) {
        return {
            status: "error",
            text: "Wrong: piece 1 is at the bottom - it must be on top",
        };
    }

    if (!(top.cy < bl.cy && top.cy < br.cy)) {
        return {
            status: "error",
            text: "Wrong: piece 1 must be above both piece 2 and piece 3",
        };
    }

    // 2) Bottom-left must be left of bottom-right
    if (!(bl.cx < br.cx)) {
        return {
            status: "error",
            text: "Wrong order: piece 2 must be left, piece 3 right",
        };
    }

    return { status: "ok", text: "Joined correctly" };
}

export default function MarkerAssemblyScanner({ webrtc }) {
    const videoRef = useRef(null);

    const [cameraReady, setCameraReady] = useState(false);
    const [error, setError] = useState("");
    const [result, setResult] = useState({
        status: "waiting",
        text: "Show all 3 pieces",
    });
    const [sent, setSent] = useState(false);

    useEffect(() => {
        if (!window.AR) {
            setError("js-aruco2 not loaded. Check index.html script tags.");
            return;
        }

        const video = videoRef.current;
        if (!video) return;

        const detector = new window.AR.Detector({ dictionaryName: "ARUCO" });

        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });

        let stream = null;
        let cancelled = false;
        let handle = null;

        let stableCount = 0;
        let sentOnce = false;
        let lastKey = "";

        const publish = (r) => {
            const key = r.status + r.text;
            if (key !== lastKey) {
                lastKey = key;
                setResult(r);
            }
        };

        const onFrame = () => {
            if (cancelled) return;
            handle = requestAnimationFrame(onFrame);

            const vw = video.videoWidth;
            const vh = video.videoHeight;
            if (video.readyState < 2 || !vw || !vh) return;

            const sw = Math.min(DETECT_WIDTH, vw);
            const sh = Math.round((vh * sw) / vw);
            if (canvas.width !== sw || canvas.height !== sh) {
                canvas.width = sw;
                canvas.height = sh;
            }

            ctx.drawImage(video, 0, 0, sw, sh);
            const img = ctx.getImageData(0, 0, sw, sh);

            const found = {};
            for (const m of detector.detect(img)) {
                if (
                    [ID_TOP, ID_BOTTOM_LEFT, ID_BOTTOM_RIGHT].includes(m.id) &&
                    m.corners?.length === 4 &&
                    !found[m.id]
                ) {
                    found[m.id] = toMarker(m.corners);
                }
            }

            const r = checkLayout(found);
            publish(r);

            if (r.status === "ok") {
                stableCount++;

                if (stableCount >= STABLE_FRAMES && !sentOnce) {
                    sentOnce = true;
                    webrtc?.send(SUCCESS_MESSAGE);
                    setSent(true);
                }
            } else {
                stableCount = 0;

                // Layout broken again -> allow sending next time it is correct
                if (sentOnce) {
                    sentOnce = false;
                    setSent(false);
                }
            }
        };

        (async () => {
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode: "environment",
                        width: { ideal: 1280 },
                        height: { ideal: 720 },
                    },
                });

                if (cancelled) {
                    stream.getTracks().forEach((t) => t.stop());
                    return;
                }

                video.srcObject = stream;
                await video.play();
                setCameraReady(true);

                handle = requestAnimationFrame(onFrame);
            } catch (e) {
                setError(
                    "Camera unavailable: " +
                    e.message +
                    " (camera needs HTTPS or localhost)"
                );
            }
        })();

        return () => {
            cancelled = true;
            if (handle !== null) cancelAnimationFrame(handle);
            stream?.getTracks().forEach((t) => t.stop());
            video.srcObject = null;
        };
    }, [webrtc]);

    const colour =
        result.status === "ok"
            ? "bg-green-600"
            : result.status === "error"
                ? "bg-red-600"
                : "bg-black/60";

    return (
        <div className="relative h-[100dvh] w-full overflow-hidden bg-black">
            <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="absolute inset-0 h-full w-full object-contain"
            />

            {!cameraReady && !error && (
                <div className="absolute inset-0 z-30 flex items-center justify-center text-white">
                    Starting camera...
                </div>
            )}

            {error && (
                <div className="absolute left-3 top-3 z-50 rounded bg-black/60 px-3 py-1 text-sm text-white">
                    {error}
                </div>
            )}

            {cameraReady && (
                <div className="absolute inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-6">
                    <div
                        className={`rounded-xl px-6 py-4 text-center text-lg font-semibold text-white shadow-lg ${colour}`}
                    >
                        {result.status === "ok" && sent ? "✓ " : ""}
                        {result.status === "error" ? "✗ " : ""}
                        {result.text}
                    </div>
                </div>
            )}
        </div>
    );
}