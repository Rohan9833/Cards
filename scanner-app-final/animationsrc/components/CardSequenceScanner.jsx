import {
    initializeFingerDetection,
    detectFingers,
    closeFingerDetection
} from "../utils/FingerDetection.js";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ACTIONS } from "../actions";
const API_URL = import.meta.env.VITE_API_URL;
/* =========================================================
   MARKER
========================================================= */

// ID of the single marker used for tracking
const MARKER_ID = 1;

/* =========================================================
   FIXED HORIZONTAL TRACK

   Values are in a 960px-wide REFERENCE space, so they stay
   valid whatever resolution the camera actually delivers.
========================================================= */

const REF_WIDTH = 960;

const TRACK_LEFT_X = 44;
const TRACK_RIGHT_X = 688;

/* =========================================================
   MAN POSITION
========================================================= */

const MIN_MAN_X = 0;
const MAX_MAN_X = 368;

// Smallest distance (reference px) between the start point and the
// right end. Stops the man from jumping if scanning starts at the very end.
const MIN_SPAN = 60;

/* =========================================================
   SPEED: TWO-STAGE DETECTION
========================================================= */

// Full-frame search width (px)
const SEARCH_WIDTH = 640;

// Tracking window = marker size x ROI_FACTOR
const ROI_FACTOR = 2.5;
const ROI_MIN_SRC = 192;
const ROI_MAX_SRC = 576;

// Fixed size the window is processed at
const ROI_CANVAS = 384;

/* =========================================================
   SMOOTHING (One Euro filter)
========================================================= */

const MIN_CUTOFF = 1.5;
const BETA = 0.03;
const D_CUTOFF = 1.0;

// Don't send MAN_MOVEMENT for changes smaller than this
const SEND_EPSILON = 0.3;

/* =========================================================
   UP / DOWN + TIMING
========================================================= */

const MOVE_THRESHOLD = 0.006;
const VELOCITY_TAU_MS = 140;
const STILL_MS = 300;

const HORIZONTAL_MOVE_THRESHOLD = 2;
const HORIZONTAL_STILL_MS = 200;

const LOST_MS = 600;

/* =========================================================
   DEBUG OVERLAY
========================================================= */

const SHOW_DEBUG = true;

/* =========================================================
   INCOMING MESSAGE
========================================================= */

const END_MESSAGE_TYPE = "MAN_REACHED_END";

/* =========================================================
   HELPERS
========================================================= */

const clamp = (v, lo, hi) =>
    Math.max(lo, Math.min(hi, v));

function lowPassAlpha(cutoff, dt) {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
}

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

    set(value) {
        this.x = value;
        this.dx = 0;
    }

    filter(value, dt) {
        if (this.x === null) {
            this.x = value;
            this.dx = 0;
            return value;
        }

        const dxRaw =
            (value - this.x) / dt;

        this.dx +=
            lowPassAlpha(
                this.dCutoff,
                dt
            ) *
            (dxRaw - this.dx);

        const cutoff =
            this.minCutoff +
            this.beta *
            Math.abs(this.dx);

        this.x +=
            lowPassAlpha(
                cutoff,
                dt
            ) *
            (value - this.x);

        return this.x;
    }
}

/* =========================================================
   COMPONENT
========================================================= */

export default function CardDirectionScanner({
    webrtc,
}) {
    const videoRef = useRef(null);

    /*
     * IMPORTANT:
     *
     * cameraReady:
     *   The real camera stream is available.
     *
     * scanning:
     *   Controls the UI.
     *
     * scanningRef:
     *   Used by the frame-processing loop so the effect
     *   does NOT need to restart when scanning changes.
     */
    const [cameraReady, setCameraReady] =
        useState(false);

    const [fingerDetected, setFingerDetected] = useState(false);
const scanCard = async () => {
  try {
    const token = localStorage.getItem("accessToken");
const response = await fetch(
  `${API_URL}/api/mr/scan`,
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      scannerType: "animation",
    }),
  }
);

    if (!response.ok) {
      throw new Error(`API failed: ${response.status}`);
    }

    console.log("[SCAN API] Direction scan sent successfully");
  } catch (error) {
    console.error("[SCAN API] Failed:", error);
  }
};
    useEffect(() => {
        let mounted = true;
        console.log("[Scanner] MediaPipe useEffect started");

        const setupFingerDetection = async () => {
            console.log("[Scanner] Calling initializeFingerDetection");
            try {
                console.log("[Scanner] Starting MediaPipe initialization");
                await initializeFingerDetection();
                console.log("[Scanner] MediaPipe initialization completed");

                if (mounted) {
                    console.log("Finger detection initialized successfully");
                }
            } catch (error) {
                console.error("Finger detection initialization failed:", error);
            }
        };

        setupFingerDetection();

        return () => {
            mounted = false;
            closeFingerDetection();
        };
    }, []);


    useEffect(() => {
        let animationId;
        let lastDetectionTime = 0;

        const detectLoop = () => {
            const video = videoRef.current;
            const now = performance.now();

            if (
                video &&
                video.readyState >= 2 &&
                now - lastDetectionTime >= 100
            ) {
                lastDetectionTime = now;

                try {
                    const result = detectFingers(video);

                    setFingerDetected(result.fingerDetected);
                } catch (error) {
                    console.error("Finger detection error:", error);
                }
            }

            animationId = requestAnimationFrame(detectLoop);
        };

        animationId = requestAnimationFrame(detectLoop);

        return () => {
            cancelAnimationFrame(animationId);
        };
    }, []);

    const [scanning, setScanning] =
        useState(false);

    const scanningRef =
        useRef(false);

    // Set when Start Scan is pressed; the frame loop picks it up
    const resetRequestedRef =
        useRef(false);

    const [error, setError] =
        useState("");

    const [showTick, setShowTick] =
        useState(false);

    const [debug, setDebug] =
        useState("");

    const [reachedEnd, setReachedEnd] =
        useState(false);

    /* =======================================================
       START SCANNING
    ======================================================= */

    const startScanning = () => {
        setError("");
        setDebug("");

        resetRequestedRef.current = true;

        scanningRef.current = true;

        setScanning(true);
    };

    /* =======================================================
       STOP SCANNING
       
       Camera remains ON.
       Only marker processing stops.
    ======================================================= */

    const stopScanning = () => {
        scanningRef.current = false;

        setScanning(false);

        setShowTick(false);
        setDebug("");
    };

    /* =========================================================
       CAMERA + SCANNER ENGINE
       
       IMPORTANT:
       Camera starts immediately.
       
       Scanner processing only runs when:
       
       scanningRef.current === true
    ========================================================= */

    useEffect(() => {
        if (!window.AR) {
            setError(
                "js-aruco2 not loaded. Check index.html script tags."
            );

            return;
        }

        const detector =
            new window.AR.Detector({
                dictionaryName: "ARUCO",
            });

        const video =
            videoRef.current;

        if (!video) {
            setError(
                "Camera elements are not available."
            );

            return;
        }

        /* =======================================================
           OFFSCREEN CANVASES
        ======================================================= */

        const searchCanvas =
            document.createElement(
                "canvas"
            );

        const searchCtx =
            searchCanvas.getContext(
                "2d",
                {
                    willReadFrequently: true,
                }
            );

        const roiCanvas =
            document.createElement(
                "canvas"
            );

        roiCanvas.width =
            ROI_CANVAS;

        roiCanvas.height =
            ROI_CANVAS;

        const roiCtx =
            roiCanvas.getContext(
                "2d",
                {
                    willReadFrequently: true,
                }
            );

        if (
            !searchCtx ||
            !roiCtx
        ) {
            setError(
                "Could not create canvas context."
            );

            return;
        }

        let stream = null;
        let cancelled = false;

        let frameHandle = null;

        let usingVideoFrameCallback =
            false;

        /* =======================================================
           STATE
        ======================================================= */

        // Last known marker
        let last = null;

        let lastTime = 0;

        let velX = 0;
        let velY = 0;

        let lostMs = 0;

        // Horizontal
        const filterX =
            new OneEuroFilter(
                MIN_CUTOFF,
                BETA,
                D_CUTOFF
            );

        let previousManX =
            null;

        let lastSentX =
            null;

        let horizontalStillMs =
            0;

        let tickShown = false;

        // Marker X (reference space) at the moment scanning started.
        // This position is treated as the LEFT end.
        let originRefX = null;

        // Vertical
        let previousNormalizedY =
            null;

        let smoothedVelocity =
            0;

        let stillMs = 0;

        let lastDirection =
            "";

        let triggered = "";

        // Debug
        let frames = 0;

        let procTotal = 0;

        let lastDebugTime = 0;

        let mode = "-";

        /* =======================================================
           TICK
        ======================================================= */

        const setTick = (value) => {
            if (
                value !==
                tickShown
            ) {
                tickShown = value;

                setShowTick(value);
            }
        };

        /* =======================================================
           RESET TRACKING
        ======================================================= */

        const resetTracking = () => {
            last = null;

            velX = 0;
            velY = 0;

            filterX.reset();

            previousManX = null;

            lastSentX = null;

            horizontalStillMs =
                0;

            previousNormalizedY =
                null;

            smoothedVelocity =
                0;

            stillMs = 0;

            lastDirection =
                "";

            triggered = "";

            setTick(false);
        };

        /* =======================================================
           MARKER GEOMETRY
        ======================================================= */

        const toMarker = (pts) => {
            const cx =
                (pts[0].x +
                    pts[1].x +
                    pts[2].x +
                    pts[3].x) /
                4;

            const cy =
                (pts[0].y +
                    pts[1].y +
                    pts[2].y +
                    pts[3].y) /
                4;

            const xs =
                pts.map(
                    (p) => p.x
                );

            const ys =
                pts.map(
                    (p) => p.y
                );

            const size =
                Math.max(
                    Math.max(
                        ...xs
                    ) -
                    Math.min(
                        ...xs
                    ),
                    Math.max(
                        ...ys
                    ) -
                    Math.min(
                        ...ys
                    )
                );

            return {
                cx,
                cy,
                size,
            };
        };

        /* =======================================================
           STAGE 1: TRACK
        ======================================================= */

        const detectInWindow = (
            vw,
            vh,
            centerX,
            centerY,
            sizeGuess
        ) => {
            let R = clamp(
                sizeGuess *
                ROI_FACTOR,
                ROI_MIN_SRC,
                ROI_MAX_SRC
            );

            R = Math.min(
                R,
                vw,
                vh
            );

            const x0 = clamp(
                centerX -
                R / 2,
                0,
                vw - R
            );

            const y0 = clamp(
                centerY -
                R / 2,
                0,
                vh - R
            );

            roiCtx.drawImage(
                video,
                x0,
                y0,
                R,
                R,
                0,
                0,
                ROI_CANVAS,
                ROI_CANVAS
            );

            const img =
                roiCtx.getImageData(
                    0,
                    0,
                    ROI_CANVAS,
                    ROI_CANVAS
                );

            const found =
                detector
                    .detect(img)
                    .find(
                        (m) =>
                            m.id ===
                            MARKER_ID
                    );

            if (
                !found ||
                !found.corners ||
                found.corners.length !==
                4
            ) {
                return null;
            }

            const k =
                R /
                ROI_CANVAS;

            return toMarker(
                found.corners.map(
                    (c) => ({
                        x:
                            x0 +
                            c.x *
                            k,
                        y:
                            y0 +
                            c.y *
                            k,
                    })
                )
            );
        };

        /* =======================================================
           STAGE 2: SEARCH
        ======================================================= */

        const detectFullFrame = (
            vw,
            vh
        ) => {
            const sw =
                Math.min(
                    SEARCH_WIDTH,
                    vw
                );

            const sh =
                Math.round(
                    (vh * sw) /
                    vw
                );

            if (
                searchCanvas.width !==
                sw ||
                searchCanvas.height !==
                sh
            ) {
                searchCanvas.width =
                    sw;

                searchCanvas.height =
                    sh;
            }

            searchCtx.drawImage(
                video,
                0,
                0,
                sw,
                sh
            );

            const img =
                searchCtx.getImageData(
                    0,
                    0,
                    sw,
                    sh
                );

            const found =
                detector
                    .detect(img)
                    .find(
                        (m) =>
                            m.id ===
                            MARKER_ID
                    );

            if (
                !found ||
                !found.corners ||
                found.corners.length !==
                4
            ) {
                return null;
            }

            const k =
                vw / sw;

            return toMarker(
                found.corners.map(
                    (c) => ({
                        x:
                            c.x *
                            k,
                        y:
                            c.y *
                            k,
                    })
                )
            );
        };

        /* =======================================================
           PER-FRAME PROCESSING
        ======================================================= */

        const onFrame = (now) => {
            if (cancelled) {
                return;
            }

            /*
             * Keep the frame loop alive while the camera
             * is showing the live preview.
             */
            schedule();

            /*
             * ===================================================
             * IMPORTANT
             *
             * CAMERA IS ON.
             *
             * BUT NOTHING BELOW THIS POINT RUNS UNTIL
             * THE USER PRESSES START SCAN.
             * ===================================================
             */

            if (
                !scanningRef.current
            ) {
                return;
            }

            if (resetRequestedRef.current) {
                resetRequestedRef.current = false;

                resetTracking();

                originRefX = null;
                lastTime = 0;
                lostMs = 0;
            }

            const vw =
                video.videoWidth;

            const vh =
                video.videoHeight;

            if (
                video.readyState <
                2 ||
                !vw ||
                !vh
            ) {
                return;
            }

            const procStart =
                performance.now();

            const dtMs =
                lastTime
                    ? clamp(
                        now -
                        lastTime,
                        1,
                        200
                    )
                    : 33;

            lastTime = now;

            /* -----------------------------------------------------
               FIND MARKER
            ----------------------------------------------------- */

            let marker = null;

            if (last) {
                const px =
                    clamp(
                        last.cx +
                        velX *
                        dtMs,
                        0,
                        vw
                    );

                const py =
                    clamp(
                        last.cy +
                        velY *
                        dtMs,
                        0,
                        vh
                    );

                marker =
                    detectInWindow(
                        vw,
                        vh,
                        px,
                        py,
                        last.size
                    );

                mode =
                    "track";
            }

            if (!marker) {
                marker =
                    detectFullFrame(
                        vw,
                        vh
                    );

                mode =
                    "search";

                /*
                 * Refine the coarse result
                 * at full resolution.
                 */
                if (marker) {
                    const refined =
                        detectInWindow(
                            vw,
                            vh,
                            marker.cx,
                            marker.cy,
                            marker.size
                        );

                    if (refined) {
                        marker =
                            refined;

                        mode =
                            "search+refine";
                    }
                }
            }

            /* -----------------------------------------------------
               MARKER NOT FOUND
            ----------------------------------------------------- */

            if (!marker) {
                lostMs +=
                    dtMs;

                if (
                    lostMs >=
                    LOST_MS
                ) {
                    resetTracking();
                }

                return;
            }

            lostMs = 0;

            if (last) {
                velX =
                    (marker.cx -
                        last.cx) /
                    dtMs;

                velY =
                    (marker.cy -
                        last.cy) /
                    dtMs;
            }

            last = marker;

            /* -----------------------------------------------------
               HORIZONTAL
            ----------------------------------------------------- */

            const refX =
                (marker.cx *
                    REF_WIDTH) /
                vw;

            // First detection after pressing Start Scan = starting point (left)
            if (originRefX === null) {
                originRefX = clamp(
                    refX,
                    0,
                    TRACK_RIGHT_X - MIN_SPAN
                );
            }

            // Start point -> fixed right end maps to 0 -> MAX_MAN_X
            const normalizedX =
                (refX -
                    originRefX) /
                (TRACK_RIGHT_X -
                    originRefX);

            const clampedNormalizedX =
                clamp(
                    normalizedX,
                    0,
                    1
                );

            const rawManX =
                MIN_MAN_X +
                clampedNormalizedX *
                (MAX_MAN_X -
                    MIN_MAN_X);

            const atRightEnd =
                clampedNormalizedX >=
                0.985;

            const atLeftEnd =
                clampedNormalizedX <=
                0.015;

            let manX;

            if (atRightEnd) {
                manX =
                    MAX_MAN_X;

                filterX.set(
                    MAX_MAN_X
                );
            } else if (
                atLeftEnd
            ) {
                manX =
                    MIN_MAN_X;

                filterX.set(
                    MIN_MAN_X
                );
            } else {
                manX =
                    filterX.filter(
                        rawManX,
                        dtMs / 1000
                    );
            }

            manX = clamp(
                manX,
                MIN_MAN_X,
                MAX_MAN_X
            );

            /* -----------------------------------------------------
               MOVEMENT INDICATOR
            ----------------------------------------------------- */

            if (
                previousManX !==
                null
            ) {
                const perTick =
                    (Math.abs(
                        manX -
                        previousManX
                    ) /
                        dtMs) *
                    50;

                if (
                    perTick >
                    HORIZONTAL_MOVE_THRESHOLD
                ) {
                    horizontalStillMs =
                        0;

                    setTick(true);
                } else {
                    horizontalStillMs +=
                        dtMs;

                    if (
                        horizontalStillMs >=
                        HORIZONTAL_STILL_MS
                    ) {
                        setTick(
                            false
                        );
                    }
                }
            }

            previousManX = manX;

            /* -----------------------------------------------------
               SEND MOVEMENT
            ----------------------------------------------------- */

            if (
                lastSentX ===
                null ||
                Math.abs(
                    manX -
                    lastSentX
                ) >=
                SEND_EPSILON
            ) {
                lastSentX = manX;

                webrtc.send({
                    type:
                        "MAN_MOVEMENT",
                    x: manX,
                });
            }

            /* -----------------------------------------------------
               UP / DOWN
            ----------------------------------------------------- */

            const normalizedY =
                marker.cy / vh;

            if (
                previousNormalizedY ===
                null
            ) {
                previousNormalizedY =
                    normalizedY;
            } else {
                const rawVelocity =
                    ((normalizedY -
                        previousNormalizedY) /
                        dtMs) *
                    50;

                previousNormalizedY =
                    normalizedY;

                smoothedVelocity +=
                    (rawVelocity -
                        smoothedVelocity) *
                    (1 -
                        Math.exp(
                            -dtMs /
                            VELOCITY_TAU_MS
                        ));

                if (
                    Math.abs(
                        smoothedVelocity
                    ) >
                    MOVE_THRESHOLD
                ) {
                    stillMs = 0;

                    // Negative Y = UP
                    // Positive Y = DOWN
                    lastDirection =
                        smoothedVelocity <
                            0
                            ? "up"
                            : "down";

                    triggered = "";
                } else {
                    stillMs +=
                        dtMs;

                    if (
                        stillMs >=
                        STILL_MS &&
                        lastDirection
                    ) {
                        const action =
                            ACTIONS[
                            lastDirection
                            ];

                        if (
                            action &&
                            lastDirection !==
                            triggered
                        ) {
                            triggered =
                                lastDirection;
                            scanCard();
                            webrtc.send({
                                type:
                                    "CARD_ROTATION",
                                rotation:
                                    action.path,
                            });
                        }
                    }
                }
            }

            /* -----------------------------------------------------
               DEBUG
            ----------------------------------------------------- */

            if (SHOW_DEBUG) {
                frames++;

                procTotal +=
                    performance.now() -
                    procStart;

                if (
                    now -
                    lastDebugTime >=
                    500
                ) {
                    const seconds =
                        (now -
                            lastDebugTime) /
                        1000;

                    setDebug(
                        `${Math.round(
                            frames /
                            seconds
                        )} fps | ${mode} | ` +
                        `${(
                            procTotal /
                            frames
                        ).toFixed(
                            1
                        )} ms | ` +
                        `X: ${Math.round(
                            refX
                        )} → ${manX.toFixed(
                            0
                        )}`
                    );

                    frames = 0;

                    procTotal = 0;

                    lastDebugTime =
                        now;
                }
            }
        };

        /* =======================================================
           FRAME SCHEDULING
        ======================================================= */

        function schedule() {
            if (cancelled) {
                return;
            }

            if (
                usingVideoFrameCallback
            ) {
                frameHandle =
                    video.requestVideoFrameCallback(
                        (now) =>
                            onFrame(
                                now
                            )
                    );
            } else {
                frameHandle =
                    requestAnimationFrame(
                        (now) =>
                            onFrame(
                                now
                            )
                    );
            }
        }

        /* =======================================================
           START CAMERA IMMEDIATELY
           
           IMPORTANT:
           Camera is started here.
           
           Scanner is NOT started here.
           
           There is intentionally NO scanner processing
           until scanningRef.current becomes true.
        ======================================================= */

        (async () => {
            try {
                stream =
                    await navigator.mediaDevices.getUserMedia(
                        {
                            video: {
                                facingMode:
                                    "environment",

                                width: {
                                    ideal: 1280,
                                },

                                height: {
                                    ideal: 720,
                                },

                                frameRate: {
                                    ideal: 60,
                                },
                            },
                        }
                    );

                if (cancelled) {
                    stream
                        .getTracks()
                        .forEach(
                            (
                                track
                            ) =>
                                track.stop()
                        );

                    return;
                }

                video.srcObject =
                    stream;

                await video.play();

                usingVideoFrameCallback =
                    typeof video.requestVideoFrameCallback ===
                    "function";

                /*
                 * Camera is now visible.
                 */
                setCameraReady(
                    true
                );

                /*
                 * Start frame loop.
                 *
                 * onFrame() immediately returns while
                 * scanningRef.current is false.
                 *
                 * Therefore:
                 *
                 * CAMERA = ON
                 * SCANNER = OFF
                 */
                schedule();
            } catch (e) {
                console.error(
                    "Camera error:",
                    e
                );

                setError(
                    "Camera unavailable: " +
                    e.message +
                    " (camera needs HTTPS or localhost)"
                );
            }
        })();

        /* =======================================================
           CLEANUP
        ======================================================= */

        return () => {
            cancelled = true;

            if (
                frameHandle !==
                null
            ) {
                if (
                    usingVideoFrameCallback &&
                    video.cancelVideoFrameCallback
                ) {
                    video.cancelVideoFrameCallback(
                        frameHandle
                    );
                } else {
                    cancelAnimationFrame(
                        frameHandle
                    );
                }
            }

            stream
                ?.getTracks()
                .forEach(
                    (track) =>
                        track.stop()
                );

            if (video) {
                video.srcObject =
                    null;
            }
        };
    }, []);

    /* =========================================================
       INCOMING MESSAGES
       display -> scanner
    ========================================================= */

    useEffect(() => {
        if (!webrtc) {
            return;
        }

        const handler = (
            message
        ) => {
            // Accept an object or a JSON string
            let data = message;

            if (
                typeof data ===
                "string"
            ) {
                try {
                    data =
                        JSON.parse(
                            data
                        );
                } catch {
                    return;
                }
            }

            // Some wrappers nest the payload
            const type =
                data?.type ??
                data?.data?.type;

            if (
                type !==
                END_MESSAGE_TYPE
            ) {
                return;
            }

            /*
             * Stop scanning only.
             *
             * The actual camera stays visible.
             */
            scanningRef.current =
                false;

            setScanning(false);

            setShowTick(false);

            setDebug("");
           
            setReachedEnd(true);
             scanCard();
        };

        let unsubscribe = null;

        if (
            typeof webrtc.onMessage ===
            "function"
        ) {
            const result =
                webrtc.onMessage(
                    handler
                );

            unsubscribe =
                typeof result ===
                    "function"
                    ? result
                    : null;
        } else if (
            typeof webrtc.on ===
            "function"
        ) {
            webrtc.on(
                "message",
                handler
            );

            unsubscribe = () =>
                webrtc.off?.(
                    "message",
                    handler
                );
        } else if (
            typeof webrtc.addListener ===
            "function"
        ) {
            const result =
                webrtc.addListener(
                    "message",
                    handler
                );

            unsubscribe = () =>
                result?.remove?.();
        } else {
            console.warn(
                "[Scanner] webrtc has no onMessage/on/addListener - cannot receive " +
                END_MESSAGE_TYPE
            );
        }

        return () => {
            unsubscribe?.();
        };
    }, [webrtc]);

    /* =========================================================
       UI
    ========================================================= */

    return (
        <div className="relative h-[100dvh] w-full overflow-hidden bg-black">

            {/* =================================================
                REAL CAMERA
            ================================================= */}

            <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="absolute inset-0 h-full w-full object-contain"
            />


            <div
                className={`absolute right-3 top-3 z-50 rounded px-3 py-2 text-sm font-semibold text-white ${fingerDetected ? "bg-green-600" : "bg-red-600"
                    }`}
            >
                {fingerDetected ? "Hand Detected" : "No Hand"}
            </div>

            {/* =================================================
                START SCAN BUTTON
               
                Camera is already visible behind this.
            ================================================= */}

            {!scanning &&
                !reachedEnd && (
                    <div className="absolute inset-x-0 bottom-0 z-30 flex justify-center pb-5">
                        <button
                            type="button"
                            onClick={
                                startScanning
                            }
                            disabled={
                                !cameraReady
                            }
                            className="flex items-center gap-3 rounded-xl bg-[#173A70] px-8 py-4 text-lg font-semibold text-white shadow-lg active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {/* Camera icon */}
                            <svg
                                width="24"
                                height="24"
                                viewBox="0 0 24 24"
                                fill="none"
                                xmlns="http://www.w3.org/2000/svg"
                            >
                                <path
                                    d="M4 7.5C4 6.672 4.672 6 5.5 6H8L9.5 4H14.5L16 6H18.5C19.328 6 20 6.672 20 7.5V17.5C20 18.328 19.328 19 18.5 19H5.5C4.672 19 4 18.328 4 17.5V7.5Z"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinejoin="round"
                                />

                                <circle
                                    cx="12"
                                    cy="13"
                                    r="3.25"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                />
                            </svg>

                            {cameraReady
                                ? "Start Scan"
                                : "Starting Camera..."}
                        </button>
                    </div>
                )}

            {/* =================================================
                MAN REACHED END POPUP
            ================================================= */}

            {reachedEnd && (
                <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 px-6">

                    <div className="w-full max-w-md rounded-3xl bg-white px-8 py-10 text-center shadow-2xl">

                        <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-green-500">

                            <span className="text-6xl font-bold text-white">
                                ✓
                            </span>

                        </div>

                        <h2 className="mb-3 text-3xl font-bold text-gray-900">
                            Man reached the end
                        </h2>

                        <p className="mb-8 text-lg text-gray-600">
                            You can scan again to start a new sequence.
                        </p>

                        <button
                            type="button"
                            onClick={() => {
                                setReachedEnd(
                                    false
                                );

                                scanningRef.current =
                                    false;

                                setScanning(
                                    false
                                );

                                setShowTick(
                                    false
                                );

                                setDebug(
                                    ""
                                );
                            }}
                            className="w-full rounded-xl bg-[#173A70] px-8 py-4 text-lg font-semibold text-white active:scale-95"
                        >
                            Scan again
                        </button>

                    </div>
                </div>
            )}

            {/* =================================================
                MOVEMENT TICK
            ================================================= */}

            {showTick &&
                createPortal(
                    <div
                        style={{
                            position:
                                "fixed",
                            inset: 0,
                            zIndex:
                                2147483647,
                            display:
                                "flex",
                            alignItems:
                                "center",
                            justifyContent:
                                "center",
                            pointerEvents:
                                "none",
                        }}
                    >
                        <div
                            style={{
                                width: 112,
                                height: 112,
                                borderRadius:
                                    "50%",
                                background:
                                    "#22c55e",
                                display:
                                    "flex",
                                alignItems:
                                    "center",
                                justifyContent:
                                    "center",
                                boxShadow:
                                    "0 0 40px rgba(34,197,94,0.6)",
                            }}
                        >
                            <span
                                style={{
                                    fontSize: 72,
                                    lineHeight: 1,
                                    fontWeight:
                                        "bold",
                                    color:
                                        "white",
                                }}
                            >
                                ✓
                            </span>
                        </div>
                    </div>,
                    document.body
                )}

            {/* =================================================
                ERROR
            ================================================= */}

            {error && (
                <div className="absolute left-3 top-3 z-50 rounded bg-black/60 px-3 py-1 text-sm text-white">
                    {error}
                </div>
            )}

            {/* =================================================
                DEBUG
            ================================================= */}

            {SHOW_DEBUG &&
                scanning &&
                !error &&
                debug && (
                    <div className="absolute left-3 top-3 z-50 rounded bg-black/60 px-3 py-1 text-xs text-white">
                        {debug}
                    </div>
                )}
        </div>
    );
}