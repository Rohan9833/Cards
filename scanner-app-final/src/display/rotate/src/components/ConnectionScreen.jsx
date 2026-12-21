import { motion } from "motion/react";

export default function ConnectionScreen({
    title = "Waiting for Scanner",
    description = "Bring the Scanner device nearby to connect.",
    device = "DISPLAY",
}) {
    return (
        <main className="connection-screen">
            {/* -----------------------------------------
                BACKGROUND
            ----------------------------------------- */}

            <div className="background-glow" />

            {/* -----------------------------------------
                CONTENT
            ----------------------------------------- */}

            <section className="connection-content">

                {/* BRAND */}

                <motion.div
                    className="brand"
                    initial={{
                        opacity: 0,
                        y: -15,
                    }}
                    animate={{
                        opacity: 1,
                        y: 0,
                    }}
                    transition={{
                        duration: 0.6,
                    }}
                >
                    <span className="brand-small">
                        CARD
                    </span>

                    <span className="brand-large">
                        {device}
                    </span>
                </motion.div>

                {/* -----------------------------------------
                    ROTATING IMAGE AREA
                ----------------------------------------- */}

                <div className="card-stage">

                    {/* Outer scanning pulse */}

                    <motion.div
                        className="scan-ring scan-ring-one"
                        animate={{
                            scale: [0.8, 1.35],
                            opacity: [0.35, 0],
                        }}
                        transition={{
                            duration: 3,
                            repeat: Infinity,
                            ease: "easeOut",
                        }}
                    />

                    {/* Second scanning pulse */}

                    <motion.div
                        className="scan-ring scan-ring-two"
                        animate={{
                            scale: [0.8, 1.35],
                            opacity: [0.3, 0],
                        }}
                        transition={{
                            duration: 3,
                            repeat: Infinity,
                            delay: 1.5,
                            ease: "easeOut",
                        }}
                    />

                    {/* Image shadow */}

                    <motion.div
                        className="card-shadow"
                        animate={{
                            scaleX: [
                                1,
                                0.82,
                                1,
                            ],
                            opacity: [
                                0.22,
                                0.12,
                                0.22,
                            ],
                        }}
                        transition={{
                            duration: 3,
                            repeat: Infinity,
                            ease: "easeInOut",
                        }}
                    />

                    {/* -------------------------------------
                        ROTATE.PNG

                        Pure 2D rotation:
                        0 → 90 → 180 → 270 → 360
                    ------------------------------------- */}

                    <motion.div
                        className="card-wrapper"
                        animate={{
                            rotate: [
                                0,
                                90,
                                180,
                                270,
                                360,
                            ],
                        }}
                        transition={{
                            duration: 6,
                            repeat: Infinity,
                            ease: "easeInOut",
                        }}
                    >
                        <img
                            src="/rotate.png"
                            alt="Rotating card"
                            className="rotate-image"
                        />
                    </motion.div>
                </div>

                {/* -----------------------------------------
                    TITLE
                ----------------------------------------- */}

                <motion.div
                    className="message"
                    initial={{
                        opacity: 0,
                        y: 10,
                    }}
                    animate={{
                        opacity: 1,
                        y: 0,
                    }}
                    transition={{
                        duration: 0.6,
                        delay: 0.2,
                    }}
                >
                    <h1>
                        {title}
                    </h1>

                    <p>
                        {description}
                    </p>
                </motion.div>

                {/* -----------------------------------------
                    STATUS
                ----------------------------------------- */}

                <motion.div
                    className="status"
                    initial={{
                        opacity: 0,
                    }}
                    animate={{
                        opacity: 1,
                    }}
                    transition={{
                        duration: 0.6,
                        delay: 0.4,
                    }}
                >
                    <motion.span
                        className="status-dot"
                        animate={{
                            scale: [
                                1,
                                1.35,
                                1,
                            ],
                            opacity: [
                                0.5,
                                1,
                                0.5,
                            ],
                        }}
                        transition={{
                            duration: 1.5,
                            repeat: Infinity,
                            ease: "easeInOut",
                        }}
                    />

                    <span>
                        Searching for Scanner
                    </span>

                    <span className="status-dots">

                        <motion.span
                            animate={{
                                opacity: [
                                    0.2,
                                    1,
                                    0.2,
                                ],
                            }}
                            transition={{
                                duration: 1.2,
                                repeat: Infinity,
                            }}
                        >
                            .
                        </motion.span>

                        <motion.span
                            animate={{
                                opacity: [
                                    0.2,
                                    1,
                                    0.2,
                                ],
                            }}
                            transition={{
                                duration: 1.2,
                                repeat: Infinity,
                                delay: 0.2,
                            }}
                        >
                            .
                        </motion.span>

                        <motion.span
                            animate={{
                                opacity: [
                                    0.2,
                                    1,
                                    0.2,
                                ],
                            }}
                            transition={{
                                duration: 1.2,
                                repeat: Infinity,
                                delay: 0.4,
                            }}
                        >
                            .
                        </motion.span>

                    </span>
                </motion.div>

                {/* -----------------------------------------
                    NETWORK HINT
                ----------------------------------------- */}

                <motion.div
                    className="network-hint"
                    initial={{
                        opacity: 0,
                    }}
                    animate={{
                        opacity: 1,
                    }}
                    transition={{
                        duration: 0.6,
                        delay: 0.6,
                    }}
                >
                    Make sure both devices are
                    connected to the same Wi-Fi network
                </motion.div>

            </section>

            {/* -----------------------------------------
                RESPONSIVE STYLES
            ----------------------------------------- */}

            <style>{`

                /* -----------------------------------------
                   MAIN SCREEN
                ----------------------------------------- */

                .connection-screen {
                    position: relative;

                    width: 100%;
                    height: 100dvh;
                    min-height: 100vh;

                    display: flex;
                    align-items: center;
                    justify-content: center;

                    overflow: hidden;

                    background:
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

                    box-sizing: border-box;

                    padding:
                        clamp(20px, 4vw, 48px);
                }

                .connection-content {
                    position: relative;
                    z-index: 2;

                    width: min(100%, 760px);

                    display: flex;
                    flex-direction: column;
                    align-items: center;

                    text-align: center;
                }

                /* -----------------------------------------
                   BACKGROUND
                ----------------------------------------- */

                .background-glow {
                    position: absolute;

                    width:
                        min(65vw, 620px);

                    height:
                        min(65vw, 620px);

                    border-radius: 50%;

                    background:
                        radial-gradient(
                            circle,
                            rgba(23, 58, 112, 0.10),
                            rgba(23, 58, 112, 0)
                            70%
                        );

                    pointer-events: none;
                }

                /* -----------------------------------------
                   BRAND
                ----------------------------------------- */

                .brand {
                    display: flex;
                    flex-direction: column;
                    align-items: center;

                    margin-bottom:
                        clamp(16px, 3vh, 32px);
                }

                .brand-small {
                    font-size:
                        clamp(11px, 1.4vw, 15px);

                    font-weight: 700;

                    letter-spacing:
                        clamp(3px, 0.5vw, 5px);

                    color: #173a70;
                }

                .brand-large {
                    margin-top: 3px;

                    font-size:
                        clamp(25px, 4vw, 38px);

                    line-height: 1;

                    font-weight: 800;

                    letter-spacing:
                        clamp(2px, 0.35vw, 4px);

                    color: #173a70;
                }

                /* -----------------------------------------
                   IMAGE STAGE
                ----------------------------------------- */

                .card-stage {
                    position: relative;

                    width:
                        clamp(180px, 28vw, 260px);

                    height:
                        clamp(190px, 31vw, 290px);

                    display: flex;
                    align-items: center;
                    justify-content: center;

                    margin-bottom:
                        clamp(12px, 2.5vh, 26px);
                }

                /* -----------------------------------------
                   SCANNING RINGS
                ----------------------------------------- */

                .scan-ring {
                    position: absolute;

                    width:
                        clamp(150px, 24vw, 230px);

                    height:
                        clamp(150px, 24vw, 230px);

                    border-radius: 50%;

                    border:
                        1.5px solid
                        rgba(23, 58, 112, 0.22);

                    pointer-events: none;
                }

                .scan-ring-one {
                    inset:
                        50% auto auto 50%;

                    transform:
                        translate(-50%, -50%);
                }

                .scan-ring-two {
                    inset:
                        50% auto auto 50%;

                    transform:
                        translate(-50%, -50%);
                }

                /* -----------------------------------------
                   IMAGE SHADOW
                ----------------------------------------- */

                .card-shadow {
                    position: absolute;

                    bottom:
                        clamp(5px, 1vh, 12px);

                    width:
                        clamp(100px, 17vw, 150px);

                    height:
                        clamp(14px, 2vw, 22px);

                    border-radius: 50%;

                    background:
                        rgba(23, 58, 112, 0.20);

                    filter: blur(12px);
                }

                /* -----------------------------------------
                   ROTATING IMAGE
                ----------------------------------------- */

                .card-wrapper {
                    position: relative;

                    width:
                        clamp(105px, 18vw, 150px);

                    height:
                        clamp(145px, 24vw, 205px);

                    display: flex;

                    align-items: center;
                    justify-content: center;
                }

                .rotate-image {
                    display: block;

                    width: 100%;
                    height: 100%;

                    object-fit: contain;

                    user-select: none;
                    pointer-events: none;

                    -webkit-user-drag: none;
                }

                /* -----------------------------------------
                   MESSAGE
                ----------------------------------------- */

                .message h1 {
                    margin: 0;

                    font-size:
                        clamp(24px, 4vw, 38px);

                    line-height: 1.15;

                    font-weight: 700;

                    color: #172033;
                }

                .message p {
                    margin:
                        clamp(7px, 1vh, 12px)
                        0
                        0;

                    max-width: 520px;

                    font-size:
                        clamp(14px, 2vw, 18px);

                    line-height: 1.5;

                    color: #64748b;
                }

                /* -----------------------------------------
                   STATUS
                ----------------------------------------- */

                .status {
                    margin-top:
                        clamp(18px, 3vh, 30px);

                    display: flex;

                    align-items: center;

                    gap: 8px;

                    color: #173a70;

                    font-size:
                        clamp(13px, 1.7vw, 16px);

                    font-weight: 600;
                }

                .status-dot {
                    width:
                        clamp(7px, 1vw, 9px);

                    height:
                        clamp(7px, 1vw, 9px);

                    border-radius: 50%;

                    background: #173a70;
                }

                .status-dots {
                    display: flex;

                    gap: 1px;
                }

                /* -----------------------------------------
                   NETWORK HINT
                ----------------------------------------- */

                .network-hint {
                    margin-top:
                        clamp(18px, 3vh, 30px);

                    max-width: 560px;

                    padding:
                        clamp(9px, 1.5vw, 13px)
                        clamp(14px, 2vw, 22px);

                    border-radius: 12px;

                    background:
                        rgba(23, 58, 112, 0.06);

                    color: #64748b;

                    font-size:
                        clamp(11px, 1.5vw, 14px);

                    line-height: 1.4;
                }

                /* -----------------------------------------
                   IPAD LANDSCAPE
                ----------------------------------------- */

                @media (
                    orientation: landscape
                ) and (max-height: 600px) {

                    .connection-content {
                        display: grid;

                        grid-template-columns:
                            0.8fr 1.2fr;

                        grid-template-rows:
                            auto auto auto;

                        column-gap:
                            clamp(20px, 5vw, 70px);

                        align-items: center;

                        text-align: left;
                    }

                    .brand {
                        grid-column: 1;
                        grid-row: 1;

                        align-items: flex-start;

                        margin: 0;
                    }

                    .card-stage {
                        grid-column: 1;
                        grid-row: 2 / 4;

                        width:
                            clamp(180px, 25vw, 250px);

                        height:
                            clamp(190px, 30vw, 280px);

                        margin: 0 auto;
                    }

                    .message {
                        grid-column: 2;
                        grid-row: 1;

                        align-self: end;
                    }

                    .status {
                        grid-column: 2;
                        grid-row: 2;

                        margin-top: 10px;
                    }

                    .network-hint {
                        grid-column: 2;
                        grid-row: 3;

                        margin-top: 10px;
                    }
                }

                /* -----------------------------------------
                   SMALL HEIGHT DEVICES
                ----------------------------------------- */

                @media (max-height: 500px) {

                    .brand {
                        margin-bottom: 8px;
                    }

                    .card-stage {
                        height: 180px;

                        margin-bottom: 5px;
                    }

                    .message p {
                        margin-top: 5px;
                    }

                    .status {
                        margin-top: 10px;
                    }

                    .network-hint {
                        margin-top: 10px;
                    }
                }

            `}</style>
        </main>
    );
}