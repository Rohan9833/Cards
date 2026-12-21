import {
    motion,
    useMotionValue,
    animate,
} from "motion/react";

import {
    useEffect,
    useRef,
    useState,
} from "react";

import { useNavigate, useOutletContext } from "react-router-dom";

const MIN_MAN_X = 0;

const SOCKET_MAX_MAN_X = 368;
const MAX_MAN_X = 471;

const TOUCH_THRESHOLD = 471;

// MainPage1.png design width
const DESIGN_WIDTH = 1080;

// --------------------------------------------------
// ROAD POSITION
// --------------------------------------------------
// The road in MainPage1.png is approximately here.
// The man's FEET will be placed on this position.
const ROAD_Y = 56;

// --------------------------------------------------
// MAN SIZE
// --------------------------------------------------

const MAN_WIDTH = 70;
const MAN_HEIGHT = 100;

export default function DisplayHome() {
    // const navigate = useNavigate();
    const {
        manX: socketManX,
        onManReachedEnd,
    } = useOutletContext();
    // const [hasReachedEnd, setHasReachedEnd] = useState(false);
    const containerRef = useRef(null);

    const manX = useMotionValue(0);
    const manScaleX = useMotionValue(1);

    const previousX = useRef(0);

    const controlsRef = useRef(null);
    const scaleControlsRef = useRef(null);

    const [scaleFactor, setScaleFactor] = useState(1);

    // --------------------------------------------------
    // RESPONSIVE SCALE
    // --------------------------------------------------

    useEffect(() => {
        const updateScale = () => {
            if (!containerRef.current) {
                return;
            }

            const width =
                containerRef.current.clientWidth;

            setScaleFactor(
                width / DESIGN_WIDTH
            );
        };

        updateScale();

        const observer =
            new ResizeObserver(updateScale);

        if (containerRef.current) {
            observer.observe(
                containerRef.current
            );
        }

        window.addEventListener(
            "resize",
            updateScale
        );

        return () => {
            observer.disconnect();

            window.removeEventListener(
                "resize",
                updateScale
            );
        };
    }, []);

    // --------------------------------------------------
    // KEEP CALLBACK UPDATED
    // --------------------------------------------------

    const onManReachedEndRef =
        useRef(onManReachedEnd);

    useEffect(() => {
        onManReachedEndRef.current =
            onManReachedEnd;
    }, [onManReachedEnd]);

    // --------------------------------------------------
    // WATCH ACTUAL RENDERED POSITION
    // --------------------------------------------------

    useEffect(() => {
        const unsubscribe = manX.on(
            "change",
            (latest) => {
                const actualTouchThreshold = (TOUCH_THRESHOLD - 1) * scaleFactor;

                if (
                    latest >=
                    actualTouchThreshold
                ) {
                    onManReachedEndRef.current?.();
                }
            }
        );

        return () => unsubscribe();
    }, [
        manX,
        scaleFactor,
    ]);

    // --------------------------------------------------
    // ANIMATE MAN
    // --------------------------------------------------

    useEffect(() => {
        const x = Number(socketManX);

        if (!Number.isFinite(x)) {
            return;
        }
//      if (x >= 367 && !hasReachedEnd) {
//     setHasReachedEnd(true);

//     console.log("[DisplayHome] Man reached end:", x);

//     navigate("/result");
//     return;
// }

// if (x < 367 && hasReachedEnd) {
//     setHasReachedEnd(false);
// }
        /*
          Scanner:

          0 → 368

          Display:

          0 → 471
        */

        const expandedX =
            x *
            (MAX_MAN_X / SOCKET_MAX_MAN_X);

        const scaledX =
            expandedX * scaleFactor;

        const maxX =
            MAX_MAN_X * scaleFactor;

        const next = Math.max(
            MIN_MAN_X,
            Math.min(
                maxX,
                scaledX
            )
        );

        // ------------------------------------------------
        // MAN DIRECTION
        // ------------------------------------------------

        if (
            next >
            previousX.current
        ) {
            scaleControlsRef.current?.stop();

            scaleControlsRef.current =
                animate(
                    manScaleX,
                    1,
                    {
                        type: "spring",
                        stiffness: 200,
                        damping: 20,
                    }
                );
        }

        else if (
            next <
            previousX.current
        ) {
            scaleControlsRef.current?.stop();

            scaleControlsRef.current =
                animate(
                    manScaleX,
                    -1,
                    {
                        type: "spring",
                        stiffness: 200,
                        damping: 20,
                    }
                );
        }

        previousX.current = next;

        // ------------------------------------------------
        // MOVEMENT
        // ------------------------------------------------

        controlsRef.current?.stop();

        controlsRef.current =
            animate(
                manX,
                next,
                {
            type: "spring",
            stiffness: 80,
            damping: 20,
            mass: 1.5,
        }
            );
    }, [
        socketManX,
        scaleFactor,
    ]);

    // --------------------------------------------------
    // PAGE STYLE
    // --------------------------------------------------

    const pageStyle = {
        display: "flex",
        height: "100dvh",
        width: "100%",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        backgroundColor: "#ffffff",
    };

    // --------------------------------------------------
    // IMAGE CONTAINER
    // --------------------------------------------------

    const containerStyle = {
        position: "relative",
        aspectRatio: "4 / 3",
        height: "100%",
        maxWidth: "100%",
        overflow: "hidden",
    };

    // --------------------------------------------------
    // BACKGROUND
    // --------------------------------------------------

    const backgroundStyle = {
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        userSelect: "none",
        objectFit: "fill",
    };

    // --------------------------------------------------
    // MAN
    // --------------------------------------------------

    const manContainerStyle = {
        position: "absolute",

        zIndex: 10,

        /*
          Starting point on the left side
          of the road.
        */
        left: "3.7%",

        /*
          ROAD_Y = 56%

          The man is 70px tall.

          Therefore:

          top = road position - man height

          This makes his FEET touch
          the road.
        */
        top: `calc(${ROAD_Y}% - ${MAN_HEIGHT}px)`,

        width: `${MAN_WIDTH}px`,
        height: `${MAN_HEIGHT}px`,

        x: manX,

        scaleX: manScaleX,

        transformOrigin:
            "center bottom",
    };

    const manImageStyle = {
        display: "block",

        width: `${MAN_WIDTH}px`,
        height: `${MAN_HEIGHT}px`,

        userSelect: "none",

        objectFit: "contain",
    };

    // --------------------------------------------------
    // UI
    // --------------------------------------------------

    return (
        <div style={pageStyle}>

            <div
                ref={containerRef}
                style={containerStyle}
            >

                {/* BACKGROUND */}
                <img
                    src="/MainPage1.png"
                    alt="Main page"
                    draggable={false}
                    style={backgroundStyle}
                />

                {/* WALKING MAN */}
                <motion.div
                    style={manContainerStyle}
                >
                    <img
                        src="/man.png"
                        alt="Walking man"
                        draggable={false}
                        style={manImageStyle}
                    />
                </motion.div>

            </div>
        </div>
    );
}