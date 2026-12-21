import { motion } from "motion/react";

export default function ConnectionScreen({
    title = "Searching...",
    description = "Looking for a nearby device...",
    device = "Device",
}) {
    return (
        <div
            style={{
                width: "100%",
                height: "100dvh",
                minHeight: "100vh",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background:
                    "linear-gradient(135deg, #f8fafc 0%, #eef4fb 100%)",
                overflow: "hidden",
                fontFamily:
                    '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            }}
        >
            <div
                style={{
                    width: "100%",
                    maxWidth: "700px",
                    padding: "40px",
                    boxSizing: "border-box",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    textAlign: "center",
                }}
            >
                {/* =========================================
                    LOGO / BRAND
                ========================================= */}

                <motion.div
                    initial={{
                        opacity: 0,
                        y: -15,
                    }}
                    animate={{
                        opacity: 1,
                        y: 0,
                    }}
                    transition={{
                        duration: 0.5,
                    }}
                    style={{
                        marginBottom: "45px",
                    }}
                >
                    <div
                        style={{
                            fontSize: "18px",
                            fontWeight: "700",
                            letterSpacing: "4px",
                            color: "#173A70",
                            textTransform: "uppercase",
                        }}
                    >
                        CARD
                    </div>

                    <div
                        style={{
                            fontSize: "34px",
                            fontWeight: "800",
                            letterSpacing: "3px",
                            color: "#173A70",
                            lineHeight: "1",
                        }}
                    >
                        {device}
                    </div>
                </motion.div>

                {/* =========================================
                    SIMPLE PATH + MOVING MAN
                ========================================= */}

                <div
                    style={{
                        position: "relative",
                        width: "100%",
                        maxWidth: "560px",
                        height: "140px",
                        marginBottom: "35px",
                    }}
                >
                    {/* -------------------------------------
                        SIMPLE THIN PATH
                    ------------------------------------- */}

                    <div
                        style={{
                            position: "absolute",
                            left: "25px",
                            right: "25px",
                            bottom: "30px",
                            height: "1px",
                            background:
                                "rgba(23, 58, 112, 0.20)",
                        }}
                    />

                    {/* -------------------------------------
                        MOVING MAN
                    ------------------------------------- */}

                    <motion.div
                        animate={{
                            x: [
                                "-220px",
                                "-170px",
                                "-80px",
                                "20px",
                                "120px",
                                "180px",
                                "220px",
                                "180px",
                                "120px",
                                "20px",
                                "-80px",
                                "-170px",
                                "-220px",
                            ],
                        }}
                        transition={{
                            duration: 10,
                            repeat: Infinity,
                            ease: "easeInOut",
                        }}
                        style={{
                            position: "absolute",
                            left: "50%",
                            bottom: "30px",
                            width: "65px",
                            height: "90px",
                            display: "flex",
                            alignItems: "flex-end",
                            justifyContent: "center",
                            transform: "translateX(-50%)",
                            zIndex: 2,
                        }}
                    >
                        <motion.img
                            src="/man.png"
                            alt="Walking person"
                            animate={{
                                y: [
                                    0,
                                    -1.5,
                                    0,
                                    -1.5,
                                    0,
                                ],

                                rotate: [
                                    0,
                                    0.8,
                                    0,
                                    -0.8,
                                    0,
                                ],

                                scaleX: [
                                    1,
                                    1,
                                    1,
                                    -1,
                                    -1,
                                ],
                            }}
                            transition={{
                                y: {
                                    duration: 0.7,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                },

                                rotate: {
                                    duration: 0.7,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                },

                                scaleX: {
                                    duration: 10,
                                    repeat: Infinity,
                                    ease: "linear",
                                    times: [
                                        0,
                                        0.24,
                                        0.49,
                                        0.51,
                                        1,
                                    ],
                                },
                            }}
                            style={{
                                width: "65px",
                                height: "90px",
                                objectFit: "contain",
                                userSelect: "none",
                                pointerEvents: "none",
                                WebkitUserDrag: "none",
                                transformOrigin:
                                    "center bottom",
                            }}
                        />
                    </motion.div>
                </div>

                {/* =========================================
                    MAIN TITLE
                ========================================= */}

                <motion.h1
                    initial={{
                        opacity: 0,
                        y: 10,
                    }}
                    animate={{
                        opacity: 1,
                        y: 0,
                    }}
                    transition={{
                        duration: 0.5,
                        delay: 0.15,
                    }}
                    style={{
                        margin: "0 0 14px",
                        fontSize: "36px",
                        fontWeight: "700",
                        color: "#172033",
                    }}
                >
                    {title}
                </motion.h1>

                {/* =========================================
                    DESCRIPTION
                ========================================= */}

                <motion.p
                    initial={{
                        opacity: 0,
                    }}
                    animate={{
                        opacity: 1,
                    }}
                    transition={{
                        duration: 0.5,
                        delay: 0.25,
                    }}
                    style={{
                        margin: "0",
                        maxWidth: "500px",
                        fontSize: "18px",
                        lineHeight: "1.6",
                        color: "#64748b",
                    }}
                >
                    {description}
                </motion.p>

                {/* =========================================
                    SEARCHING INDICATOR
                ========================================= */}

                <motion.div
                    initial={{
                        opacity: 0,
                    }}
                    animate={{
                        opacity: 1,
                    }}
                    transition={{
                        duration: 0.5,
                        delay: 0.4,
                    }}
                    style={{
                        marginTop: "30px",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        color: "#173A70",
                        fontSize: "15px",
                        fontWeight: "600",
                    }}
                >
                    <span>
                        Searching
                    </span>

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
                            delay: 0,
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
                </motion.div>

                {/* =========================================
                    NETWORK HINT
                ========================================= */}

                <motion.div
                    initial={{
                        opacity: 0,
                    }}
                    animate={{
                        opacity: 1,
                    }}
                    transition={{
                        duration: 0.5,
                        delay: 0.6,
                    }}
                    style={{
                        marginTop: "40px",
                        padding: "12px 20px",
                        borderRadius: "10px",
                        backgroundColor:
                            "rgba(23, 58, 112, 0.06)",
                        color: "#64748b",
                        fontSize: "14px",
                    }}
                >
                    Make sure both devices are connected to the same Wi-Fi
                    network
                </motion.div>
            </div>
        </div>
    );
}