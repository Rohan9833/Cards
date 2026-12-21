import { useEffect, useRef, useState } from "react";
import { withDefaults } from "../defaults";

/* =========================================================
   ERASE ENGINE v2 — config-driven

   Every value that was hard-coded now comes from
   `scanner.config` (backend), merged over the erase defaults
   in src/engines/defaults.js.

   Phone:
   - detects ArUco marker
   - calculates x/y (with look-ahead)
   - sends ERASER_MOVE

   Display:
   - receives ERASER_MOVE
   - glides toward it every frame and erases
========================================================= */

// Messages sent to display
const MSG = {
    START: "ERASER_START",
    MOVE: "ERASER_MOVE",
    STOP: "ERASER_STOP",
};

/* =========================================================
   HELPERS
========================================================= */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Camera 0..1 -> display 0..1 (using the active area)
const mapRange = (v, lo, hi) => clamp((v - lo) / (hi - lo), 0, 1);

const lowPassAlpha = (cutoff, dt) => {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
};

class OneEuroFilter {
    constructor(minCutoff, beta, dCutoff) {
        this.minCutoff = minCutoff;
        this.beta = beta;
        this.dCutoff = dCutoff;
        this.x = null;
        this.dx = 0;
    }

    reset() {
        this.x = null;
        this.dx = 0;
    }

    filter(value, dt) {
        if (this.x === null) {
            this.x = value;
            return value;
        }

        const dxRaw = (value - this.x) / dt;

        this.dx +=
            lowPassAlpha(this.dCutoff, dt) *
            (dxRaw - this.dx);

        const cutoff =
            this.minCutoff +
            this.beta * Math.abs(this.dx);

        this.x +=
            lowPassAlpha(cutoff, dt) *
            (value - this.x);

        return this.x;
    }
}

/* =========================================================
   COMPONENT
========================================================= */

export default function EraserScanner({ webrtc, scanner }) {
    const cfg = useMemo(() => withDefaults("erase", scanner?.config), [scanner]);
    // Live config for the mount-once engine effect (same pattern as webrtcRef)
    const cfgRef = useRef(cfg);
    cfgRef.current = cfg;

    const videoRef = useRef(null);
    const cursorRef = useRef(null);

    const [cameraReady, setCameraReady] = useState(false);
    const [scanning, setScanning] = useState(false);
    const [erasing, setErasing] = useState(false);
    const [markerVisible, setMarkerVisible] = useState(false);
    const [aspect, setAspect] = useState(16 / 9);
    const [error, setError] = useState("");
    const [debug, setDebug] = useState("");

    const scanningRef = useRef(false);
    const resetRequestedRef = useRef(false);

    /* -------------------------------------------------------
       Keep latest WebRTC object
    ------------------------------------------------------- */

    const webrtcRef = useRef(webrtc);
    webrtcRef.current = webrtc;

    const send = (message) => {
        try {
            webrtcRef.current?.send(message);
        } catch (error) {
            console.error("[EraserScanner] send failed:", error);
        }
    };

    const sendRef = useRef(send);
    sendRef.current = send;

    /* -------------------------------------------------------
       START
    ------------------------------------------------------- */

    const startScanning = () => {
        setError("");
        setDebug("");

        resetRequestedRef.current = true;
        scanningRef.current = true;

        setScanning(true);

        send({ type: MSG.START });
    };

    /* -------------------------------------------------------
       STOP
    ------------------------------------------------------- */

    const stopScanning = () => {
        scanningRef.current = false;

        setScanning(false);
        setErasing(false);
        setMarkerVisible(false);
        setDebug("");

        send({ type: MSG.STOP });
    };

    /* -------------------------------------------------------
       Stop when component is destroyed
    ------------------------------------------------------- */

    useEffect(() => {
        return () => {
            if (scanningRef.current) {
                sendRef.current({ type: MSG.STOP });
            }
        };
    }, []);

    /* =========================================================
       CAMERA + ARUCO ENGINE
    ========================================================= */

    useEffect(() => {
        if (!window.AR) {
            setError("js-aruco2 not loaded. Check index.html script tags.");
            return;
        }

        const detector = new window.AR.Detector({ dictionaryName: "ARUCO" });
        const video = videoRef.current;

        if (!video) {
            setError("Camera element is not available.");
            return;
        }

        /* -----------------------------------------------------
           Canvases used for detection
        ----------------------------------------------------- */

        const ic = cfgRef.current; // config at mount

        const searchCanvas = document.createElement("canvas");
        const searchCtx = searchCanvas.getContext("2d", { willReadFrequently: true });

        const roiCanvas = document.createElement("canvas");
        roiCanvas.width = ic.roiCanvas;
        roiCanvas.height = ic.roiCanvas;
        const roiCtx = roiCanvas.getContext("2d", { willReadFrequently: true });

        if (!searchCtx || !roiCtx) {
            setError("Could not create canvas context.");
            return;
        }

        let stream = null;
        let cancelled = false;
        let frameHandle = null;
        let usingVFC = false;

        /* -----------------------------------------------------
           Tracking state
        ----------------------------------------------------- */

        let last = null;
        let lastTime = 0;
        let velX = 0;
        let velY = 0;
        let lostMs = 0;

        const filterX = new OneEuroFilter(ic.minCutoff, ic.beta, ic.dCutoff);
        const filterY = new OneEuroFilter(ic.minCutoff, ic.beta, ic.dCutoff);
        const filterB = new OneEuroFilter(ic.minCutoff, ic.beta, ic.dCutoff);

        // Last position that was sent (display coordinates)
        let prevX = null;
        let prevY = null;
        let lastSent = null;

        let isErasing = false;
        let isVisible = false;

        // Display already knows eraser is lifted
        let liftSent = true;

        /* -----------------------------------------------------
           Debug
        ----------------------------------------------------- */

        let frames = 0;
        let procTotal = 0;
        let lastDebugTime = 0;
        let mode = "-";

        /* -----------------------------------------------------
           State helpers
        ----------------------------------------------------- */

        const setErasingState = (value) => {
            if (value !== isErasing) {
                isErasing = value;
                setErasing(value);
            }
        };

        const setVisibleState = (value) => {
            if (value !== isVisible) {
                isVisible = value;
                setMarkerVisible(value);
            }
        };

        const resetTracking = () => {
            last = null;
            velX = 0;
            velY = 0;
            filterX.reset();
            filterY.reset();
            filterB.reset();
            prevX = null;
            prevY = null;
            lastSent = null;
            setErasingState(false);
            setVisibleState(false);
        };

        /* =====================================================
           MARKER HELPERS
        ===================================================== */

        const toMarker = (points) => {
            const cx = (points[0].x + points[1].x + points[2].x + points[3].x) / 4;
            const cy = (points[0].y + points[1].y + points[2].y + points[3].y) / 4;
            const xs = points.map((p) => p.x);
            const ys = points.map((p) => p.y);
            const size = Math.max(
                Math.max(...xs) - Math.min(...xs),
                Math.max(...ys) - Math.min(...ys)
            );
            return { cx, cy, size };
        };

        const pickMarker = (image) => {
            const MARKER_ID = cfgRef.current.markerId;
            const found = detector.detect(image).find((marker) => marker.id === MARKER_ID);
            if (!found || !found.corners || found.corners.length !== 4) return null;
            return found.corners;
        };

        /* =====================================================
           STAGE 1 — Detect inside tracking window
        ===================================================== */

        const detectInWindow = (vw, vh, centerX, centerY, sizeGuess) => {
            const c = cfgRef.current;
            let R = clamp(sizeGuess * c.roiFactor, c.roiMinSrc, c.roiMaxSrc);
            R = Math.min(R, vw, vh);
            const x0 = clamp(centerX - R / 2, 0, vw - R);
            const y0 = clamp(centerY - R / 2, 0, vh - R);

            roiCanvas.width = c.roiCanvas;
            roiCanvas.height = c.roiCanvas;
            roiCtx.drawImage(video, x0, y0, R, R, 0, 0, c.roiCanvas, c.roiCanvas);
            const image = roiCtx.getImageData(0, 0, c.roiCanvas, c.roiCanvas);
            const corners = pickMarker(image);
            if (!corners) return null;

            const scale = R / c.roiCanvas;
            return toMarker(
                corners.map((corner) => ({
                    x: x0 + corner.x * scale,
                    y: y0 + corner.y * scale,
                }))
            );
        };

        /* =====================================================
           STAGE 2 — Full-frame detection
        ===================================================== */

        const detectFullFrame = (vw, vh) => {
            const c = cfgRef.current;
            const sw = Math.min(c.searchWidth, vw);
            const sh = Math.round((vh * sw) / vw);
            if (searchCanvas.width !== sw || searchCanvas.height !== sh) {
                searchCanvas.width = sw;
                searchCanvas.height = sh;
            }
            searchCtx.drawImage(video, 0, 0, sw, sh);
            const image = searchCtx.getImageData(0, 0, sw, sh);
            const corners = pickMarker(image);
            if (!corners) return null;

            const scale = vw / sw;
            return toMarker(
                corners.map((corner) => ({
                    x: corner.x * scale,
                    y: corner.y * scale,
                }))
            );
        };

        /* =====================================================
           CURSOR (camera overlay, uses RAW camera position)
        ===================================================== */

        const moveCursor = (x, y, brush) => {
            const element = cursorRef.current;
            if (!element) return;
            element.style.left = `${x * 100}%`;
            element.style.top = `${y * 100}%`;
            element.style.width = `${brush * 2 * 100}%`;
        };

        /* =====================================================
           FRAME PROCESSING
        ===================================================== */

        const onFrame = (now) => {
            if (cancelled) return;
            schedule();

            // Camera stays on, scanner only works after Start
            if (!scanningRef.current) return;

            const c = cfgRef.current;

            /* -------------------------------------------------
               Reset
            ------------------------------------------------- */

            if (resetRequestedRef.current) {
                resetRequestedRef.current = false;
                resetTracking();
                filterX.minCutoff = c.minCutoff; filterX.beta = c.beta; filterX.dCutoff = c.dCutoff;
                filterY.minCutoff = c.minCutoff; filterY.beta = c.beta; filterY.dCutoff = c.dCutoff;
                filterB.minCutoff = c.minCutoff; filterB.beta = c.beta; filterB.dCutoff = c.dCutoff;
                lastTime = 0;
                lostMs = 0;
                liftSent = true;
            }

            const vw = video.videoWidth;
            const vh = video.videoHeight;
            if (video.readyState < 2 || !vw || !vh) return;

            const procStart = performance.now();
            const dtMs = lastTime ? clamp(now - lastTime, 1, 200) : 33;
            lastTime = now;

            /* -------------------------------------------------
               Detect marker
            ------------------------------------------------- */

            let marker = null;

            // First try tracking window
            if (last) {
                const predictedX = clamp(last.cx + velX * dtMs, 0, vw);
                const predictedY = clamp(last.cy + velY * dtMs, 0, vh);
                marker = detectInWindow(vw, vh, predictedX, predictedY, last.size);
                mode = "track";
            }

            // If tracking failed, search whole frame
            if (!marker) {
                marker = detectFullFrame(vw, vh);
                mode = "search";
                if (marker) {
                    const refined = detectInWindow(vw, vh, marker.cx, marker.cy, marker.size);
                    if (refined) {
                        marker = refined;
                        mode = "search+refine";
                    }
                }
            }

            /* -------------------------------------------------
               Marker lost
            ------------------------------------------------- */

            if (!marker) {
                lostMs += dtMs;
                if (lostMs >= c.lostMs) {
                    if (!liftSent) {
                        liftSent = true;
                        sendRef.current({
                            type: MSG.MOVE,
                            x: prevX ?? 0,
                            y: prevY ?? 0,
                            brush: 0,
                            erasing: false,
                        });
                    }
                    resetTracking();
                }
                return;
            }

            lostMs = 0;

            /* -------------------------------------------------
               Velocity (used for the tracking window prediction)
            ------------------------------------------------- */

            if (last) {
                velX = (marker.cx - last.cx) / dtMs;
                velY = (marker.cy - last.cy) / dtMs;
            }
            last = marker;

            /* -------------------------------------------------
               Normalize + smooth (camera coordinates)
            ------------------------------------------------- */

            const dt = dtMs / 1000;
            const nx = clamp(filterX.filter(marker.cx / vw, dt), 0, 1);
            const ny = clamp(filterY.filter(marker.cy / vh, dt), 0, 1);
            const brush = clamp(
                filterB.filter((marker.size / vw) * c.brushFactor, dt),
                c.brushMin,
                c.brushMax
            );

            /* -------------------------------------------------
               Look-ahead: compensate camera/detection/network
               delay by sending where the marker is going.
               filter.dx is the filtered speed (units / second).
            ------------------------------------------------- */

            const lead = c.leadMs / 1000;
            const leadX = clamp(filterX.dx * lead, -c.maxLead, c.maxLead);
            const leadY = clamp(filterY.dx * lead, -c.maxLead, c.maxLead);
            const px = clamp(nx + leadX, 0, 1);
            const py = clamp(ny + leadY, 0, 1);

            /* -------------------------------------------------
               Camera coords -> display coords
            ------------------------------------------------- */

            const sx = mapRange(px, c.activeXMin, c.activeXMax);
            const sy = mapRange(py, c.activeYMin, c.activeYMax);

            /* -------------------------------------------------
               Marker visible
            ------------------------------------------------- */

            setVisibleState(true);

            // Overlay on the camera preview uses the raw position
            moveCursor(nx, ny, brush);

            // Marker visible = ERASING (no speed threshold)
            setErasingState(true);

            prevX = sx;
            prevY = sy;

            /* -------------------------------------------------
               Send to display
            ------------------------------------------------- */

            const moved =
                !lastSent ||
                Math.hypot(sx - lastSent.x, sy - lastSent.y) >= c.sendEpsilon;

            if (moved) {
                lastSent = { x: sx, y: sy };
                liftSent = false;
                sendRef.current({
                    type: MSG.MOVE,
                    x: sx,
                    y: sy,
                    brush,
                    erasing: true,
                });
            }

            /* -------------------------------------------------
               Debug
            ------------------------------------------------- */

            if (c.debug) {
                frames++;
                procTotal += performance.now() - procStart;
                if (now - lastDebugTime >= 500) {
                    const seconds = (now - lastDebugTime) / 1000;
                    setDebug(
                        `${Math.round(frames / seconds)} fps | ` +
                        `${mode} | ` +
                        `${(procTotal / frames).toFixed(1)} ms | ` +
                        `x:${sx.toFixed(2)} ` +
                        `y:${sy.toFixed(2)}`
                    );
                    frames = 0;
                    procTotal = 0;
                    lastDebugTime = now;
                }
            }
        };

        /* =====================================================
           FRAME SCHEDULER
        ===================================================== */

        function schedule() {
            if (cancelled) return;
            if (usingVFC) {
                frameHandle = video.requestVideoFrameCallback((now) => onFrame(now));
            } else {
                frameHandle = requestAnimationFrame((now) => onFrame(now));
            }
        }

        /* =====================================================
           CAMERA
        ===================================================== */

        (async () => {
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode: "environment",
                        width: { ideal: 1280 },
                        height: { ideal: 720 },
                        frameRate: { ideal: 60 },
                    },
                });

                if (cancelled) {
                    stream.getTracks().forEach((track) => track.stop());
                    return;
                }

                video.srcObject = stream;
                await video.play();

                if (video.videoWidth && video.videoHeight) {
                    setAspect(video.videoWidth / video.videoHeight);
                }

                usingVFC = typeof video.requestVideoFrameCallback === "function";
                setCameraReady(true);
                schedule();
            } catch (error) {
                console.error("Camera error:", error);
                setError(
                    "Camera unavailable: " + error.message + " (camera needs HTTPS or localhost)"
                );
            }
        })();

        /* =====================================================
           CLEANUP
        ===================================================== */

        return () => {
            cancelled = true;
            if (frameHandle !== null) {
                if (usingVFC && video.cancelVideoFrameCallback) {
                    video.cancelVideoFrameCallback(frameHandle);
                } else {
                    cancelAnimationFrame(frameHandle);
                }
            }
            stream?.getTracks().forEach((track) => track.stop());
            if (video) video.srcObject = null;
        };
    }, []);

    /* =========================================================
       UI
    ========================================================== */

    return (
        <div className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-black">
            {/* Camera stage */}
            <div
                className="relative"
                style={{
                    aspectRatio: String(aspect),
                    width: `min(100vw, calc(100dvh * ${aspect}))`,
                }}
            >
                <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className="absolute inset-0 h-full w-full object-fill"
                />

                {/* Eraser cursor */}
                <div
                    ref={cursorRef}
                    className={`pointer-events-none absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border-4 ${erasing
                            ? "border-white bg-white/25"
                            : "border-white/60 bg-white/10"
                        }`}
                    style={{
                        display: scanning && markerVisible ? "block" : "none",
                        width: "6%",
                        boxShadow: erasing ? "0 0 24px rgba(255,255,255,.7)" : "none",
                    }}
                />
            </div>

            {/* Status */}
            {scanning && (
                <div
                    className={`absolute right-3 top-3 z-50 flex items-center gap-2 rounded px-3 py-2 text-sm font-semibold text-white ${!markerVisible
                            ? "bg-red-600"
                            : erasing
                                ? "bg-orange-500"
                                : "bg-green-600"
                        }`}
                >
                    {erasing && (
                        <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-white" />
                    )}
                    {!markerVisible
                        ? "No Eraser"
                        : erasing
                            ? "Erasing..."
                            : "Eraser Ready"}
                </div>
            )}

            {/* Start / Stop */}
            <div className="absolute inset-x-0 bottom-0 z-30 flex justify-center pb-5">
                {!scanning ? (
                    <button
                        type="button"
                        onClick={startScanning}
                        disabled={!cameraReady}
                        className="rounded-xl bg-[#173A70] px-8 py-4 text-lg font-semibold text-white shadow-lg active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {cameraReady ? "Start Erasing" : "Starting Camera..."}
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={stopScanning}
                        className="rounded-xl bg-red-600 px-8 py-4 text-lg font-semibold text-white shadow-lg active:scale-95"
                    >
                        Stop
                    </button>
                )}
            </div>

            {/* Error */}
            {error && (
                <div className="absolute left-3 top-3 z-50 rounded bg-black/60 px-3 py-1 text-sm text-white">
                    {error}
                </div>
            )}

            {/* Debug */}
            {cfg.debug && scanning && !error && debug && (
                <div className="absolute left-3 top-3 z-50 rounded bg-black/60 px-3 py-1 text-xs text-white">
                    {debug}
                </div>
            )}
        </div>
    );
}
