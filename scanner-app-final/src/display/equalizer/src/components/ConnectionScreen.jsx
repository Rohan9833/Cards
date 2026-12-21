import { useEffect, useState } from "react";

// ----------------------------------------------------------------------
// MAIN COMPONENT
// ----------------------------------------------------------------------

export default function CardPickingScreen({
    title = "Waiting for Connection",
    description = "Waiting for the next card sequence...",
    device = "DISPLAY",
}) {
    const [cardPosition, setCardPosition] = useState(false);

    // ------------------------------------------------------------------
    // MOVE IMAGE UP / DOWN
    // ------------------------------------------------------------------

    useEffect(() => {
        const interval = setInterval(() => {
            setCardPosition((previous) => !previous);
        }, 900);

        return () => {
            clearInterval(interval);
        };
    }, []);

    // ------------------------------------------------------------------
    // RENDER
    // ------------------------------------------------------------------

    return (
        <main className="waiting-screen">

            {/* ====================================================== */}
            {/* BACKGROUND */}
            {/* ====================================================== */}

            <div className="background-glow background-glow-one" />

            <div className="background-glow background-glow-two" />

            <section className="waiting-content">

                {/* ================================================== */}
                {/* BRAND */}
                {/* ================================================== */}

                <div className="brand">

                    <span className="brand-small">
                        CARD
                    </span>

                    <span className="brand-large">
                        {device}
                    </span>

                </div>

                {/* ================================================== */}
                {/* MOVING EQUALIZER IMAGE */}
                {/* ================================================== */}

                <div className="card-stage">

                    <img
                        src="/equalizer.png"
                        alt="Equalizer"
                        className={`moving-equalizer ${
                            cardPosition
                                ? "equalizer-up"
                                : "equalizer-down"
                        }`}
                    />

                </div>

                {/* ================================================== */}
                {/* WAITING MESSAGE */}
                {/* ================================================== */}

                <div className="message">

                    <div className="waiting-dots">

                        <span />
                        <span />
                        <span />

                    </div>

                    <h1>
                        {title}
                    </h1>

                    <p>
                        {description}
                    </p>

                </div>

            </section>

            {/* ====================================================== */}
            {/* STYLES */}
            {/* ====================================================== */}

            <style>{`

                /* ================================================== */
                /* RESET */
                /* ================================================== */

                * {
                    box-sizing: border-box;
                }

                /* ================================================== */
                /* SCREEN */
                /* ================================================== */

                .waiting-screen {
                    position: relative;

                    width: 100%;
                    height: 100dvh;
                    min-height: 100vh;

                    display: flex;

                    align-items: center;
                    justify-content: center;

                    overflow: hidden;

                    padding:
                        clamp(
                            20px,
                            4vw,
                            48px
                        );

                    background:
                        radial-gradient(
                            circle at 50% 38%,
                            rgba(
                                23,
                                58,
                                112,
                                0.055
                            ),
                            transparent 42%
                        ),
                        linear-gradient(
                            145deg,
                            #f8fafc 0%,
                            #eef4fb 100%
                        );

                    color: #172033;

                    font-family:
                        -apple-system,
                        BlinkMacSystemFont,
                        "Segoe UI",
                        sans-serif;
                }

                /* ================================================== */
                /* BACKGROUND GLOW */
                /* ================================================== */

                .background-glow {
                    position: absolute;

                    border-radius: 50%;

                    pointer-events: none;

                    filter: blur(8px);
                }

                .background-glow-one {
                    width:
                        min(65vw, 620px);

                    height:
                        min(65vw, 620px);

                    left: 50%;
                    top: 42%;

                    transform:
                        translate(
                            -50%,
                            -50%
                        );

                    background:
                        radial-gradient(
                            circle,
                            rgba(
                                23,
                                58,
                                112,
                                0.055
                            ),
                            transparent 70%
                        );
                }

                .background-glow-two {
                    width: 380px;
                    height: 380px;

                    right: -160px;
                    bottom: -160px;

                    background:
                        radial-gradient(
                            circle,
                            rgba(
                                80,
                                140,
                                220,
                                0.055
                            ),
                            transparent 70%
                        );
                }

                /* ================================================== */
                /* MAIN CONTENT */
                /* ================================================== */

                .waiting-content {
                    position: relative;

                    z-index: 2;

                    width:
                        min(100%, 920px);

                    display: flex;

                    flex-direction: column;

                    align-items: center;

                    text-align: center;
                }

                /* ================================================== */
                /* BRAND */
                /* ================================================== */

                .brand {
                    display: flex;

                    flex-direction: column;

                    align-items: center;

                    margin-bottom:
                        clamp(
                            8px,
                            2vh,
                            18px
                        );
                }

                .brand-small {
                    font-size:
                        clamp(
                            10px,
                            1.2vw,
                            14px
                        );

                    font-weight: 700;

                    letter-spacing:
                        clamp(
                            3px,
                            0.5vw,
                            5px
                        );

                    color: #173a70;
                }

                .brand-large {
                    margin-top: 4px;

                    font-size:
                        clamp(
                            24px,
                            3.5vw,
                            36px
                        );

                    line-height: 1;

                    font-weight: 800;

                    letter-spacing:
                        clamp(
                            2px,
                            0.35vw,
                            4px
                        );

                    color: #173a70;
                }

                /* ================================================== */
                /* IMAGE STAGE */
                /* ================================================== */

                .card-stage {
                    position: relative;

                    width: 100%;

                    height: 320px;

                    display: flex;

                    align-items: center;

                    justify-content: center;

                    flex-shrink: 0;

                    margin-bottom: 20px;
                }

                /* ================================================== */
                /* MOVING IMAGE */
                /* ================================================== */

                .moving-equalizer {
                    display: block;

                    width: auto;

                    height: 240px;

                    max-width: 240px;
                    max-height: 240px;

                    object-fit: contain;

                    user-select: none;

                    pointer-events: none;

                    -webkit-user-drag: none;

                    will-change: transform;

                    transition:
                        transform 900ms
                        cubic-bezier(
                            0.45,
                            0,
                            0.25,
                            1
                        );
                }

                /* ================================================== */
                /* UP */
                /* ================================================== */

                .moving-equalizer.equalizer-up {
                    transform:
                        translate3d(
                            0,
                            -25px,
                            0
                        );
                }

                /* ================================================== */
                /* DOWN */
                /* ================================================== */

                .moving-equalizer.equalizer-down {
                    transform:
                        translate3d(
                            0,
                            25px,
                            0
                        );
                }

                /* ================================================== */
                /* MESSAGE */
                /* ================================================== */

                .message {
                    position: relative;

                    z-index: 5;

                    display: flex;

                    flex-direction: column;

                    align-items: center;

                    justify-content: center;

                    width: 100%;

                    margin-top: 0;

                    flex-shrink: 0;

                    background: transparent;
                }

                .message h1 {
                    margin: 0;

                    font-size:
                        clamp(
                            24px,
                            3.6vw,
                            38px
                        );

                    line-height: 1.15;

                    font-weight: 700;

                    color: #172033;
                }

                .message p {
                    margin: 8px 0 0;

                    max-width: 560px;

                    font-size:
                        clamp(
                            14px,
                            1.8vw,
                            18px
                        );

                    line-height: 1.5;

                    color: #64748b;
                }

                /* ================================================== */
                /* WAITING DOTS */
                /* ================================================== */

                .waiting-dots {
                    display: flex;

                    align-items: center;

                    gap: 5px;

                    height: 12px;

                    margin-bottom: 8px;
                }

                .waiting-dots span {
                    width: 5px;
                    height: 5px;

                    border-radius: 50%;

                    background: #2f6bb0;

                    animation:
                        waitingDot
                        1.2s
                        ease-in-out
                        infinite;
                }

                .waiting-dots span:nth-child(1) {
                    animation-delay: 0s;
                }

                .waiting-dots span:nth-child(2) {
                    animation-delay: 0.15s;
                }

                .waiting-dots span:nth-child(3) {
                    animation-delay: 0.3s;
                }

                @keyframes waitingDot {

                    0%,
                    100% {
                        opacity: 0.25;

                        transform:
                            translateY(0);
                    }

                    50% {
                        opacity: 1;

                        transform:
                            translateY(-3px);
                    }
                }

                /* ================================================== */
                /* IPAD PORTRAIT */
                /* ================================================== */

                @media only screen
                    and (min-width: 768px)
                    and (orientation: portrait) {

                    .waiting-screen {
                        padding:
                            32px
                            32px
                            40px
                            32px;
                    }

                    .waiting-content {
                        width: 90vw;

                        max-width: 760px;

                        display: flex;

                        flex-direction: column;

                        align-items: center;

                        justify-content: center;
                    }

                    .brand {
                        margin-bottom: 8px;
                    }

                    .brand-small {
                        font-size: 14px;

                        letter-spacing: 5px;
                    }

                    .brand-large {
                        font-size: 36px;

                        letter-spacing: 4px;
                    }

                    /* ---------------------------------------------- */
                    /* IMAGE AREA */
                    /* ---------------------------------------------- */

                    .card-stage {
                        width: 100%;

                        height: 310px;

                        margin-bottom: 24px;
                    }

                    .moving-equalizer {
                        height: 220px;

                        max-height: 220px;

                        max-width: 220px;
                    }

                    .moving-equalizer.equalizer-up {
                        transform:
                            translate3d(
                                0,
                                -22px,
                                0
                            );
                    }

                    .moving-equalizer.equalizer-down {
                        transform:
                            translate3d(
                                0,
                                22px,
                                0
                            );
                    }

                    /* ---------------------------------------------- */
                    /* TEXT */
                    /* ---------------------------------------------- */

                    .message {
                        position: relative;

                        z-index: 10;

                        width: 100%;

                        margin-top: 0;
                    }

                    .message h1 {
                        font-size: 38px;

                        line-height: 1.15;
                    }

                    .message p {
                        width: 100%;

                        max-width: 600px;

                        margin-top: 10px;

                        font-size: 18px;

                        line-height: 1.5;
                    }

                    .waiting-dots {
                        margin-bottom: 8px;
                    }
                }

                /* ================================================== */
                /* LANDSCAPE */
                /* ================================================== */

                @media (
                    orientation: landscape
                ) and (
                    max-height: 600px
                ) {

                    .waiting-content {
                        display: grid;

                        grid-template-columns:
                            0.8fr 1.2fr;

                        grid-template-rows:
                            auto auto;

                        column-gap:
                            clamp(
                                25px,
                                5vw,
                                80px
                            );

                        align-items: center;

                        text-align: left;
                    }

                    .brand {
                        grid-column: 2;

                        grid-row: 1;

                        align-items:
                            flex-start;

                        margin: 0 0 4px;
                    }

                    .card-stage {
                        grid-column: 1;

                        grid-row: 1 / 3;

                        width:
                            min(46vw, 500px);

                        height:
                            clamp(
                                200px,
                                65vh,
                                300px
                            );
                    }

                    .message {
                        grid-column: 2;

                        grid-row: 2;

                        align-items:
                            flex-start;

                        align-self: center;
                    }
                }

                /* ================================================== */
                /* SMALL HEIGHT */
                /* ================================================== */

                @media (max-height: 500px) {

                    .brand {
                        margin-bottom: 2px;
                    }

                    .card-stage {
                        height: 180px;
                    }

                    .moving-equalizer {
                        width: 120px;
                    }

                    .moving-equalizer.equalizer-up {
                        transform:
                            translateY(-25px);
                    }

                    .moving-equalizer.equalizer-down {
                        transform:
                            translateY(25px);
                    }

                    .message p {
                        margin-top: 4px;
                    }

                    .waiting-dots {
                        margin-bottom: 4px;
                    }
                }

                /* ================================================== */
                /* REDUCED MOTION */
                /* ================================================== */

                @media (
                    prefers-reduced-motion: reduce
                ) {

                    .moving-equalizer {
                        transition:
                            none;
                    }

                    *,
                    *::before,
                    *::after {
                        animation-duration:
                            0.01ms !important;

                        animation-iteration-count:
                            1 !important;

                        transition-duration:
                            0.01ms !important;
                    }
                }

            `}</style>

        </main>
    );
}