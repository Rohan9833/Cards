import { motion } from "motion/react";
import logo from "../../assets/logo.png";

export default function ScannerWaiting() {
    return (
        <div
            style={{
                width: "100%",
                height: "100dvh",
                minHeight: "100vh",
                position: "relative",
                overflow: "hidden",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background:
                    "radial-gradient(circle at 50% 42%, rgba(45, 105, 190, 0.10), transparent 32%), #F7F9FC",
                fontFamily:
                    '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif',
                color: "#172033",
            }}
        >
            {/* Background ambient glow */}
            <motion.div
                animate={{
                    scale: [1, 1.12, 1],
                    opacity: [0.35, 0.5, 0.35],
                }}
                transition={{
                    duration: 4,
                    repeat: Infinity,
                    ease: "easeInOut",
                }}
                style={{
                    position: "absolute",
                    width: "420px",
                    height: "420px",
                    borderRadius: "50%",
                    background:
                        "radial-gradient(circle, rgba(36, 91, 160, 0.10), transparent 68%)",
                    filter: "blur(10px)",
                    pointerEvents: "none",
                }}
            />

            {/* Main content */}
            <div
                style={{
                    position: "relative",
                    zIndex: 2,
                    width: "100%",
                    maxWidth: "720px",
                    padding: "32px",
                    boxSizing: "border-box",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    textAlign: "center",
                }}
            >
                {/* Logo */}
                <motion.img
                    src={logo}
                    alt="Activa"
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                    style={{
                        width: "132px",
                        height: "92px",
                        objectFit: "contain",
                        marginBottom: "34px",
                        display: "block",
                    }}
                />

                {/* Device connection area */}
                <div
                    style={{
                        width: "100%",
                        maxWidth: "470px",
                        height: "190px",
                        position: "relative",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: "38px",
                    }}
                >
                    {/* Left glow */}
                    <motion.div
                        animate={{
                            opacity: [0.15, 0.35, 0.15],
                            scale: [0.9, 1.1, 0.9],
                        }}
                        transition={{
                            duration: 2.8,
                            repeat: Infinity,
                            ease: "easeInOut",
                        }}
                        style={{
                            position: "absolute",
                            left: "5px",
                            top: "30px",
                            width: "130px",
                            height: "130px",
                            borderRadius: "50%",
                            background:
                                "radial-gradient(circle, rgba(23,58,112,0.14), transparent 68%)",
                            pointerEvents: "none",
                        }}
                    />

                    {/* Scanner / Phone */}
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.6 }}
                        style={{
                            position: "relative",
                            width: "92px",
                            height: "142px",
                            borderRadius: "18px",
                            padding: "5px",
                            boxSizing: "border-box",
                            background:
                                "linear-gradient(145deg, #234A82, #102E5D)",
                            boxShadow:
                                "0 18px 40px rgba(23,58,112,0.20), inset 0 1px 0 rgba(255,255,255,0.18)",
                            flexShrink: 0,
                        }}
                    >
                        {/* Phone screen */}
                        <div
                            style={{
                                position: "relative",
                                width: "100%",
                                height: "100%",
                                overflow: "hidden",
                                borderRadius: "14px",
                                background:
                                    "linear-gradient(180deg, #F8FBFF 0%, #EAF1FA 100%)",
                            }}
                        >
                            {/* Dynamic island / camera */}
                            <div
                                style={{
                                    position: "absolute",
                                    top: "7px",
                                    left: "50%",
                                    transform: "translateX(-50%)",
                                    width: "27px",
                                    height: "5px",
                                    borderRadius: "10px",
                                    background: "#152B4D",
                                }}
                            />

                            {/* Scanner area */}
                            <div
                                style={{
                                    position: "absolute",
                                    left: "13px",
                                    right: "13px",
                                    top: "35px",
                                    bottom: "20px",
                                    border: "1px solid rgba(23,58,112,0.15)",
                                    borderRadius: "10px",
                                    background:
                                        "linear-gradient(180deg, rgba(255,255,255,0.9), rgba(229,238,249,0.8))",
                                }}
                            >
                                {/* Corner brackets */}
                                <div
                                    style={{
                                        position: "absolute",
                                        inset: "15px",
                                        border: "1.5px solid rgba(23,58,112,0.45)",
                                        borderRadius: "7px",
                                    }}
                                />

                                {/* Scanning line */}
                                <motion.div
                                    animate={{
                                        top: ["25%", "72%", "25%"],
                                        opacity: [0.5, 1, 0.5],
                                    }}
                                    transition={{
                                        duration: 2.2,
                                        repeat: Infinity,
                                        ease: "easeInOut",
                                    }}
                                    style={{
                                        position: "absolute",
                                        left: "18px",
                                        right: "18px",
                                        height: "2px",
                                        borderRadius: "4px",
                                        background:
                                            "linear-gradient(90deg, transparent, #3A78C2, transparent)",
                                        boxShadow:
                                            "0 0 8px rgba(58,120,194,0.5)",
                                    }}
                                />
                            </div>
                        </div>
                    </motion.div>

                    {/* Connection path */}
                    <div
                        style={{
                            position: "absolute",
                            left: "104px",
                            right: "104px",
                            top: "50%",
                            transform: "translateY(-50%)",
                            height: "48px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        {/* Base line */}
                        <div
                            style={{
                                position: "absolute",
                                left: "0",
                                right: "0",
                                height: "1px",
                                background:
                                    "linear-gradient(90deg, transparent, rgba(23,58,112,0.18), transparent)",
                            }}
                        />

                        {/* Animated signal */}
                        {[0, 1, 2, 3].map((index) => (
                            <motion.div
                                key={index}
                                animate={{
                                    x: ["-55px", "55px"],
                                    opacity: [0, 1, 0],
                                    scale: [0.7, 1, 0.7],
                                }}
                                transition={{
                                    duration: 1.8,
                                    repeat: Infinity,
                                    delay: index * 0.38,
                                    ease: "easeInOut",
                                }}
                                style={{
                                    position: "absolute",
                                    width: "6px",
                                    height: "6px",
                                    borderRadius: "50%",
                                    background: "#285B9D",
                                    boxShadow:
                                        "0 0 10px rgba(40,91,157,0.35)",
                                }}
                            />
                        ))}

                        {/* Center wireless icon */}
                        <motion.div
                            animate={{
                                opacity: [0.55, 1, 0.55],
                                scale: [0.95, 1.05, 0.95],
                            }}
                            transition={{
                                duration: 1.8,
                                repeat: Infinity,
                                ease: "easeInOut",
                            }}
                            style={{
                                position: "relative",
                                zIndex: 2,
                                width: "34px",
                                height: "34px",
                                borderRadius: "50%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                background: "#FFFFFF",
                                border: "1px solid rgba(23,58,112,0.10)",
                                boxShadow:
                                    "0 6px 18px rgba(23,58,112,0.10)",
                                color: "#285B9D",
                                fontSize: "15px",
                            }}
                        >
                            ◌
                        </motion.div>
                    </div>

                    {/* Right glow */}
                    <motion.div
                        animate={{
                            opacity: [0.15, 0.35, 0.15],
                            scale: [0.9, 1.1, 0.9],
                        }}
                        transition={{
                            duration: 2.8,
                            repeat: Infinity,
                            delay: 0.4,
                            ease: "easeInOut",
                        }}
                        style={{
                            position: "absolute",
                            right: "5px",
                            top: "30px",
                            width: "130px",
                            height: "130px",
                            borderRadius: "50%",
                            background:
                                "radial-gradient(circle, rgba(36,91,160,0.12), transparent 68%)",
                            pointerEvents: "none",
                        }}
                    />

                    {/* Display / iPad */}
                    <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.6 }}
                        style={{
                            position: "relative",
                            width: "158px",
                            height: "108px",
                            padding: "5px",
                            boxSizing: "border-box",
                            borderRadius: "13px",
                            background:
                                "linear-gradient(145deg, #E8ECF2, #C8CED8)",
                            boxShadow:
                                "0 18px 40px rgba(35,48,67,0.15), inset 0 1px 1px rgba(255,255,255,0.8)",
                            flexShrink: 0,
                        }}
                    >
                        {/* Display screen */}
                        <div
                            style={{
                                width: "100%",
                                height: "100%",
                                borderRadius: "9px",
                                position: "relative",
                                overflow: "hidden",
                                background:
                                    "linear-gradient(145deg, #FFFFFF, #F3F7FB)",
                                border: "1px solid rgba(0,0,0,0.08)",
                            }}
                        >
                            {/* Display content */}
                            <motion.div
                                animate={{
                                    opacity: [0.35, 0.65, 0.35],
                                }}
                                transition={{
                                    duration: 2.2,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                }}
                                style={{
                                    position: "absolute",
                                    left: "25px",
                                    right: "25px",
                                    top: "28px",
                                    height: "48px",
                                    borderRadius: "8px",
                                    background:
                                        "linear-gradient(135deg, rgba(36,91,160,0.08), rgba(36,91,160,0.02))",
                                    border:
                                        "1px solid rgba(36,91,160,0.10)",
                                }}
                            />

                            {/* Display center */}
                            <div
                                style={{
                                    position: "absolute",
                                    left: "50%",
                                    top: "50%",
                                    transform: "translate(-50%, -50%)",
                                    width: "10px",
                                    height: "10px",
                                    borderRadius: "50%",
                                    background: "#D7E4F3",
                                }}
                            />

                            {/* Camera */}
                            <div
                                style={{
                                    position: "absolute",
                                    top: "5px",
                                    left: "50%",
                                    transform: "translateX(-50%)",
                                    width: "4px",
                                    height: "4px",
                                    borderRadius: "50%",
                                    background: "#AAB4C2",
                                }}
                            />
                        </div>
                    </motion.div>
                </div>

                {/* Status pill */}
                <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25, duration: 0.5 }}
                    style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                        padding: "7px 12px",
                        borderRadius: "999px",
                        background: "rgba(255,255,255,0.85)",
                        border: "1px solid rgba(23,58,112,0.08)",
                        boxShadow: "0 4px 14px rgba(23,58,112,0.05)",
                        marginBottom: "17px",
                    }}
                >
                    {/* Pulsing status dot */}
                    <span
                        style={{
                            position: "relative",
                            width: "7px",
                            height: "7px",
                            display: "block",
                        }}
                    >
                        <motion.span
                            animate={{
                                scale: [1, 1.8, 1],
                                opacity: [0.8, 0, 0.8],
                            }}
                            transition={{
                                duration: 1.5,
                                repeat: Infinity,
                            }}
                            style={{
                                position: "absolute",
                                inset: 0,
                                borderRadius: "50%",
                                background: "#3B82F6",
                            }}
                        />
                        <span
                            style={{
                                position: "absolute",
                                inset: "1px",
                                borderRadius: "50%",
                                background: "#3B82F6",
                            }}
                        />
                    </span>

                    <span
                        style={{
                            fontSize: "12px",
                            fontWeight: "500",
                            color: "#53657D",
                            letterSpacing: "0.01em",
                        }}
                    >
                        Looking for nearby Display
                    </span>
                </motion.div>

                {/* Heading */}
                <motion.h1
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35, duration: 0.5 }}
                    style={{
                        margin: 0,
                        fontSize: "32px",
                        lineHeight: "1.15",
                        fontWeight: "650",
                        letterSpacing: "-0.035em",
                        color: "#172033",
                    }}
                >
                    Searching for Display
                </motion.h1>

                {/* Description */}
                <motion.p
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.45, duration: 0.5 }}
                    style={{
                        margin: "13px 0 0",
                        maxWidth: "390px",
                        color: "#64748B",
                        fontSize: "14px",
                        lineHeight: "1.65",
                        letterSpacing: "-0.005em",
                    }}
                >
                    Turn on your Display to continue.
                    <br />
                    Make sure both devices are connected to the same Wi-Fi.
                </motion.p>

   
            </div>
        </div>
    );
}