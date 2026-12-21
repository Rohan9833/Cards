import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

// ----------------------------------------------------------------------
// 1. CONFIGURATION
// ----------------------------------------------------------------------

const SEQUENCES = [
    [1, 2, 3],
    [1, 3, 2],
    [2, 1, 3],
    [2, 3, 1],
    [3, 1, 2],
    [3, 2, 1],
];

const CARD_IDS = [1, 2, 3];
const SLOT_NAMES = ["left", "center", "right"];
const SLOT_INDEX = { left: 0, center: 1, right: 2 };

const CARD_IMAGES = {
    1: "/acid.png",
    2: "/persistence.png",
    3: "/motility.png",
};

const SHUFFLE_EVERY_MS = 3200;
const DURATION = 1.0; // seconds — one shuffle

// Tuning knobs (all in % of the card's OWN size, so they scale with it)
const LIFT_Y = -30; // how high the "over" card arcs
const DIP_Y = 6; // how far the "under" cards sink
const LIFT_SCALE = 1.06;

// ----------------------------------------------------------------------
// 2. SLOT POSES
//    x / y are % of the card's own width / height.
//    Because the offset is relative to the card, the spacing can never
//    fall out of sync with the card size (the old cqw + margin mismatch
//    was one cause of cards overlapping / collapsing).
// ----------------------------------------------------------------------

const SLOT_POSE = {
    left: { x: -125, y: 5, scale: 0.91, rotateZ: -3, z: 1 },
    center: { x: 0, y: 0, scale: 1, rotateZ: 0, z: 3 },
    right: { x: 125, y: 5, scale: 0.91, rotateZ: 3, z: 1 },
};

const pct = (v) => `${v}%`;

const getSlots = (sequence) => {
    const slots = {};
    sequence.forEach((card, i) => {
        slots[card] = SLOT_NAMES[i];
    });
    return slots;
};

// ----------------------------------------------------------------------
// 3. AUTOMATIC ROLES — no hand-written transition table
//
//    Every card that changes slot is a "mover". The mover travelling the
//    furthest (ties → the one going right) is the "lift" card: it arcs
//    OVER the others. All other movers are "under" cards: they slide
//    with a slight dip and stay beneath. This works for swaps AND for the
//    3-card rotations in your sequence, with nothing to keep in sync.
// ----------------------------------------------------------------------

const getRoles = (prevSlots, currSlots) => {
    const movers = CARD_IDS.filter(
        (id) => prevSlots[id] !== currSlots[id]
    ).map((id) => {
        const delta = SLOT_INDEX[currSlots[id]] - SLOT_INDEX[prevSlots[id]];
        return { id, dist: Math.abs(delta), dir: Math.sign(delta) };
    });

    movers.sort((a, b) => b.dist - a.dist || b.dir - a.dir);

    const roles = {};
    movers.forEach((m, i) => {
        roles[m.id] = i === 0 ? "lift" : "under";
    });
    return roles;
};

// ----------------------------------------------------------------------
// 4. PER-CARD MOTION
//
//    Rules that keep the cards from collapsing:
//     • keyframes start from `null` (= current value) and END exactly on
//       the destination slot's pose (scale, rotation, y) — nothing snaps.
//     • the animation target depends ONLY on {prev, curr}, so re-renders
//       can never swap it for a spring halfway through the move.
//     • the card never scales below its smallest slot scale.
//     • z-index is set instantly (not interpolated) and reset to the
//       slot's z-index by `transitionEnd`.
// ----------------------------------------------------------------------

const EASE_IN_OUT = [0.65, 0, 0.35, 1];

const REST_TRANSITION = {
    type: "spring",
    stiffness: 170,
    damping: 24,
    zIndex: { duration: 0 },
};

const buildCardMotion = (fromSlot, toSlot, role, reduce) => {
    const from = SLOT_POSE[fromSlot];
    const to = SLOT_POSE[toSlot];

    const rest = {
        x: pct(to.x),
        y: pct(to.y),
        scale: to.scale,
        rotateZ: to.rotateZ,
        zIndex: to.z,
    };

    if (!role || reduce) {
        return {
            animate: rest,
            transition: reduce ? { duration: 0.01 } : REST_TRANSITION,
        };
    }

    const lift = role === "lift";
    const midY = (from.y + to.y) / 2 + (lift ? LIFT_Y : DIP_Y);
    const midScale = lift
        ? LIFT_SCALE
        : Math.min(from.scale, to.scale);

    const arc = {
        duration: DURATION,
        times: [0, 0.5, 1],
        ease: ["easeOut", "easeInOut"],
    };

    return {
        animate: {
            x: pct(to.x),
            y: [null, pct(midY), pct(to.y)],
            scale: [null, midScale, to.scale],
            rotateZ: to.rotateZ,
            zIndex: lift ? 10 : 1,
            transitionEnd: { zIndex: to.z },
        },
        transition: {
            delay: lift ? 0 : 0.06,
            x: { duration: DURATION, ease: EASE_IN_OUT },
            rotateZ: { duration: DURATION, ease: EASE_IN_OUT },
            y: arc,
            scale: arc,
            zIndex: { duration: 0 },
        },
    };
};

// ----------------------------------------------------------------------
// 5. MAIN COMPONENT
// ----------------------------------------------------------------------

export default function ConnectionScreen({
    title = "Waiting for Scanner",
    description = "Bring the Scanner device nearby to connect.",
    device = "DISPLAY",
}) {
    const reduceMotion = useReducedMotion();

    // ONE piece of state, updated atomically: where every card was, and
    // where it is going. No refs, no phase flags, no timeouts.
    const [shuffle, setShuffle] = useState({
        prev: SEQUENCES[0],
        curr: SEQUENCES[0],
        tick: 0,
    });

    useEffect(() => {
        let i = 0;
        const timer = setInterval(() => {
            if (document.hidden) return; // don't queue shuffles in background tabs

            const prev = SEQUENCES[i % SEQUENCES.length];
            i += 1;
            const curr = SEQUENCES[i % SEQUENCES.length];

            setShuffle((s) => ({ prev, curr, tick: s.tick + 1 }));
        }, SHUFFLE_EVERY_MS);

        return () => clearInterval(timer);
    }, []);

    // Preload so the first shuffle never reveals an unloaded image.
    useEffect(() => {
        Object.values(CARD_IMAGES).forEach((src) => {
            const img = new Image();
            img.src = src;
        });
    }, []);

    const prevSlots = getSlots(shuffle.prev);
    const currSlots = getSlots(shuffle.curr);
    const roles = getRoles(prevSlots, currSlots);

    return (
        <main className="connection-screen">
            <div className="background-glow background-glow-one" />
            <div className="background-glow background-glow-two" />

            <section className="connection-content">
                {/* Brand */}
                <motion.div
                    className="brand"
                    initial={{ opacity: 0, y: -18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, ease: "easeOut" }}
                >
                    <span className="brand-small">CARD</span>
                    <span className="brand-large">{device}</span>
                </motion.div>

                {/* Stage */}
                <motion.div
                    className="sequence-stage"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{
                        duration: 0.8,
                        delay: 0.15,
                        ease: [0.22, 1, 0.36, 1],
                    }}
                >
                    <motion.div
                        className="stage-glow"
                        animate={{
                            scale: [0.95, 1.05, 0.95],
                            opacity: [0.08, 0.14, 0.08],
                        }}
                        transition={{
                            duration: 5,
                            repeat: Infinity,
                            ease: "easeInOut",
                        }}
                    />

                    {/* Cards */}
                    <div className="cards">
                        {CARD_IDS.map((cardNumber) => {
                            const role = roles[cardNumber];
                            const { animate, transition } = buildCardMotion(
                                prevSlots[cardNumber],
                                currSlots[cardNumber],
                                role,
                                reduceMotion
                            );

                            const isLift = role === "lift" && !reduceMotion;

                            return (
                                <motion.div
                                    key={cardNumber}
                                    className="card-slot"
                                    initial={false}
                                    animate={animate}
                                    transition={transition}
                                >
                                    <div
                                        className="card"
                                        style={{
                                            backgroundImage: `url(${CARD_IMAGES[cardNumber]})`,
                                        }}
                                    />

                                    {/* key={tick} remounts it so the shadow
                                        replays even if the same card lifts
                                        twice in a row. Blur is static in CSS
                                        (animating filter is what makes it jank). */}
                                    <motion.div
                                        key={shuffle.tick}
                                        className="card-ground-shadow"
                                        initial={false}
                                        animate={
                                            isLift
                                                ? {
                                                      scaleX: [1, 0.7, 1],
                                                      opacity: [0.1, 0.04, 0.1],
                                                  }
                                                : { scaleX: 1, opacity: 0.1 }
                                        }
                                        transition={
                                            isLift
                                                ? {
                                                      duration: DURATION,
                                                      times: [0, 0.5, 1],
                                                      ease: "easeInOut",
                                                  }
                                                : { duration: 0.2 }
                                        }
                                    />
                                </motion.div>
                            );
                        })}
                    </div>
                </motion.div>

                {/* Message */}
                <motion.div
                    className="message"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                        duration: 0.7,
                        delay: 0.45,
                        ease: "easeOut",
                    }}
                >
                    <h1>{title}</h1>
                    <p>{description}</p>
                </motion.div>

                {/* Status */}
                <motion.div
                    className="status"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.6, delay: 0.65 }}
                >
                    <motion.span
                        className="status-dot"
                        animate={{
                            scale: [1, 1.3, 1],
                            opacity: [0.5, 1, 0.5],
                        }}
                        transition={{
                            duration: 1.8,
                            repeat: Infinity,
                            ease: "easeInOut",
                        }}
                    />
                    <span>Shuffling cards</span>
                </motion.div>
            </section>

            {/* ------------------------------------------------------------------
                STYLES  (only the stage / cards rules changed — see comments)
            ------------------------------------------------------------------ */}
            <style>{`
                * {
                    box-sizing: border-box;
                }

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
                        radial-gradient(
                            circle at 50% 35%,
                            rgba(23, 58, 112, 0.05),
                            transparent 40%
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

                    padding: clamp(20px, 4vw, 48px);
                }

                /* BACKGROUND */
                .background-glow {
                    position: absolute;
                    border-radius: 50%;
                    pointer-events: none;
                    filter: blur(6px);
                }
                .background-glow-one {
                    width: min(65vw, 620px);
                    height: min(65vw, 620px);
                    left: 50%;
                    top: 42%;
                    transform: translate(-50%, -50%);
                    background: radial-gradient(
                        circle,
                        rgba(23, 58, 112, 0.07),
                        transparent 70%
                    );
                }
                .background-glow-two {
                    width: 380px;
                    height: 380px;
                    right: -160px;
                    bottom: -160px;
                    background: radial-gradient(
                        circle,
                        rgba(80, 140, 220, 0.06),
                        transparent 70%
                    );
                }

                /* CONTENT */
                .connection-content {
                    position: relative;
                    z-index: 2;
                    width: min(100%, 920px);
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    text-align: center;
                }

                /* BRAND */
                .brand {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    margin-bottom: clamp(8px, 2vh, 18px);
                }
                .brand-small {
                    font-size: clamp(10px, 1.2vw, 14px);
                    font-weight: 700;
                    letter-spacing: clamp(3px, 0.5vw, 5px);
                    color: #173a70;
                }
                .brand-large {
                    margin-top: 4px;
                    font-size: clamp(24px, 3.5vw, 36px);
                    line-height: 1;
                    font-weight: 800;
                    letter-spacing: clamp(2px, 0.35vw, 4px);
                    color: #173a70;
                }

                /* STAGE — CHANGED: removed perspective (no 3D rotation is used,
                   and perspective + scale makes card images rasterise soft) */
                .sequence-stage {
                    position: relative;
                    width: min(92vw, 900px);
                    height: clamp(240px, 42dvh, 430px);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                .stage-glow {
                    position: absolute;
                    width: 50%;
                    aspect-ratio: 1;
                    border-radius: 50%;
                    background: radial-gradient(
                        circle,
                        rgba(43, 99, 169, 0.06),
                        transparent 70%
                    );
                    filter: blur(10px);
                    pointer-events: none;
                }

                /* CARDS CONTAINER — CHANGED: no flex / preserve-3d needed */
                .cards {
                    position: absolute;
                    inset: 0;
                    overflow: visible;
                    container-type: inline-size;
                }

                /* CARD SLOT — CHANGED:
                   • explicit width AND height (no aspect-ratio + flex + height:100%
                     chain that could resolve to 0 and collapse the image)
                   • centred with inset:0 + margin:auto, so it no longer depends on
                     margin-left/top values that ignored the clamp() width
                   • x/y offsets are % of this box (set from JS) */
                .card-slot {
                    --card-w: clamp(84px, 15cqw, 148px);

                    position: absolute;
                    inset: 0;
                    margin: auto;

                    width: var(--card-w);
                    height: calc(var(--card-w) / 0.7);

                    transform-origin: center center;
                    will-change: transform;
                }

                /* CARD — CHANGED: fills the slot absolutely, has a fallback colour,
                   dropped backface-visibility / preserve-3d (they force flat
                   compositing quirks and can flicker mid-animation) */
                .card {
                    position: absolute;
                    inset: 0;

                    border-radius: clamp(12px, 1.5vw, 18px);

                    background-color: #dfe8f3;
                    background-position: center;
                    background-repeat: no-repeat;
                    background-size: cover;

                    box-shadow:
                        0 14px 30px rgba(23, 58, 112, 0.12),
                        0 4px 10px rgba(23, 58, 112, 0.06);

                    overflow: hidden;
                }

                /* SHADOW — CHANGED: blur is static; only scale/opacity animate */
                .card-ground-shadow {
                    position: absolute;
                    left: 21%;
                    bottom: -10px;
                    width: 58%;
                    height: 11px;
                    border-radius: 50%;
                    background: rgba(23, 58, 112, 0.12);
                    filter: blur(10px);
                    pointer-events: none;
                    transform-origin: center;
                }

                /* MESSAGE */
                .message h1 {
                    margin: 0;
                    font-size: clamp(24px, 3.6vw, 38px);
                    line-height: 1.15;
                    font-weight: 700;
                    color: #172033;
                }
                .message p {
                    margin: 8px 0 0;
                    max-width: 560px;
                    font-size: clamp(14px, 1.8vw, 18px);
                    line-height: 1.5;
                    color: #64748b;
                }

                /* STATUS */
                .status {
                    margin-top: clamp(16px, 2.5vh, 26px);
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    color: #64748b;
                    font-size: clamp(13px, 1.6vw, 16px);
                    font-weight: 500;
                }
                .status-dot {
                    width: 7px;
                    height: 7px;
                    border-radius: 50%;
                    background: #173a70;
                    opacity: 0.7;
                    box-shadow: 0 0 12px rgba(23, 58, 112, 0.20);
                }

                /* IPAD LANDSCAPE */
                @media (orientation: landscape) and (max-height: 600px) {
                    .connection-content {
                        display: grid;
                        grid-template-columns: 0.75fr 1.25fr;
                        grid-template-rows: auto auto auto;
                        column-gap: clamp(25px, 5vw, 80px);
                        align-items: center;
                        text-align: left;
                    }
                    .brand {
                        grid-column: 2;
                        grid-row: 1;
                        align-items: flex-start;
                        margin: 0 0 4px;
                    }
                    .sequence-stage {
                        grid-column: 1;
                        grid-row: 1 / 4;
                        width: min(46vw, 500px);
                        height: clamp(220px, 65vh, 310px);
                    }
                    .message {
                        grid-column: 2;
                        grid-row: 2;
                        align-self: center;
                    }
                    .status {
                        grid-column: 2;
                        grid-row: 3;
                        margin-top: 10px;
                    }
                }

                /* SMALL HEIGHT */
                @media (max-height: 500px) {
                    .brand {
                        margin-bottom: 2px;
                    }
                    .sequence-stage {
                        height: 205px;
                    }
                    .message p {
                        margin-top: 4px;
                    }
                    .status {
                        margin-top: 9px;
                    }
                }

                /* REDUCED MOTION */
                @media (prefers-reduced-motion: reduce) {
                    *, *::before, *::after {
                        animation-duration: 0.01ms !important;
                        animation-iteration-count: 1 !important;
                        transition-duration: 0.01ms !important;
                    }
                }
            `}</style>
        </main>
    );
}