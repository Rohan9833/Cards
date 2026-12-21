import gsap from "gsap";
import { useEffect, useRef } from "react";

// ----------------------------------------------------------------------
// 1. CONFIGURATION
// ----------------------------------------------------------------------

const CARD_IDS = [1, 2, 3];

const CARD_IMAGES = {
    1: "/acid.png",
    2: "/persistence.png",
    3: "/motility.png",
};

const PICK_ANIMATION = {
    // Very fast "pick" feeling
    disappearDuration: 0.22,

    // Remaining cards close the gap
    moveDuration: 0.42,

    // Small pause while only 2 cards are visible
    twoCardPause: 0.18,

    // Bring the picked card back
    restoreDuration: 0.42,

    // Small pause before the next card is picked
    threeCardPause: 0.32,

    // How much of the original gap remains
    // 0.45 = cards move noticeably closer without touching
    remainingGapRatio: 0.45,
};

// ----------------------------------------------------------------------
// 2. MAIN COMPONENT
// ----------------------------------------------------------------------

export default function CardPickingScreen({
    title = "Choose a Card",
    description = "Select one or two cards to continue.",
    device = "DISPLAY",
}) {
    const stageRef = useRef(null);
    const cardRefs = useRef({});
    const shadowRefs = useRef({});
    const timelineRef = useRef(null);

    // Preload images
    useEffect(() => {
        Object.values(CARD_IMAGES).forEach((src) => {
            const img = new Image();
            img.src = src;
        });
    }, []);

    // Clean up on unmount
    useEffect(() => {
        return () => {
            if (timelineRef.current) {
                timelineRef.current.kill();
                timelineRef.current = null;
            }

            CARD_IDS.forEach((id) => {
                const card = cardRefs.current[id];

                if (card) {
                    gsap.killTweensOf(card);
                }
            });
        };
    }, []);

    // Reset everything back to rest state
    const resetCards = () => {
        CARD_IDS.forEach((id) => {
            const card = cardRefs.current[id];
            const shadow = shadowRefs.current[id];

            if (card) {
                gsap.set(card, {
                    clearProps: "all",
                    x: 0,
                    y: 0,
                    rotation: 0,
                    scale: 1,
                    opacity: 1,
                });
            }

            if (shadow) {
                gsap.set(shadow, {
                    clearProps: "all",
                    scaleX: 1,
                    opacity: 0.12,
                });
            }
        });
    };

    // ------------------------------------------------------------------
    // 3. CONTINUOUS AUTOMATIC SEQUENCE
    //    123 → 23 → 123 → 13 → 123 → 12 → 123 → repeat
    //    Pair is re-centered on the stage after each pick.
    // ------------------------------------------------------------------

    const playAutomaticSequence = () => {
        if (timelineRef.current) {
            timelineRef.current.kill();
            timelineRef.current = null;
        }

        resetCards();

        const masterTimeline = gsap.timeline({
            repeat: -1,
            repeatDelay: 0,
        });

        timelineRef.current = masterTimeline;

        const addCardPick = (cardId) => {
            const stage = stageRef.current;
            if (!stage) return;

            const selectedCard = cardRefs.current[cardId];

            const remainingIds = CARD_IDS.filter(
                (id) => id !== cardId
            );

            const firstCard = cardRefs.current[remainingIds[0]];
            const secondCard = cardRefs.current[remainingIds[1]];

            const selectedShadow =
                shadowRefs.current[cardId];

            const firstShadow =
                shadowRefs.current[remainingIds[0]];

            const secondShadow =
                shadowRefs.current[remainingIds[1]];

            if (!selectedCard || !firstCard || !secondCard) {
                return;
            }

            /*
             * Stage center — the pair will end up centered on the
             * stage regardless of which card was picked.
             */
            const stageRect = stage.getBoundingClientRect();
            const stageCenter =
                stageRect.left + stageRect.width / 2;

            const firstRect =
                firstCard.getBoundingClientRect();

            const secondRect =
                secondCard.getBoundingClientRect();

            const firstCenter =
                firstRect.left + firstRect.width / 2;

            const secondCenter =
                secondRect.left + secondRect.width / 2;

            const originalGap =
                Math.abs(secondCenter - firstCenter);

            const targetGap =
                originalGap *
                PICK_ANIMATION.remainingGapRatio;

            /*
             * Place the pair symmetrically around the stage center.
             */
            const firstTargetCenter =
                stageCenter - targetGap / 2;

            const secondTargetCenter =
                stageCenter + targetGap / 2;

            const firstDelta =
                firstTargetCenter - firstCenter;

            const secondDelta =
                secondTargetCenter - secondCenter;

            /*
             * 1. QUICK PICK
             */
            masterTimeline.to(
                selectedCard,
                {
                    y: -10,
                    scale: 1.015,
                    rotation:
                        cardId === 1
                            ? -1.5
                            : cardId === 3
                                ? 1.5
                                : 0,
                    duration: 0.08,
                    ease: "power2.out",
                }
            );

            if (selectedShadow) {
                masterTimeline.to(
                    selectedShadow,
                    {
                        scaleX: 0.75,
                        opacity: 0.04,
                        duration: 0.08,
                        ease: "power2.out",
                    },
                    "<"
                );
            }

            /*
             * 2. CARD DISAPPEARS
             */
            masterTimeline.to(
                selectedCard,
                {
                    y: -30,
                    scale: 0.94,
                    opacity: 0,
                    rotation:
                        cardId === 1
                            ? -2
                            : cardId === 3
                                ? 2
                                : 0,
                    duration:
                        PICK_ANIMATION.disappearDuration,
                    ease: "power2.in",
                }
            );

            /*
             * 3. REMAINING TWO CARDS CLOSE THE GAP
             *    AND RE-CENTER ON THE STAGE
             */
            masterTimeline.to(
                firstCard,
                {
                    x: `+=${firstDelta}`,
                    rotation: 0,
                    duration:
                        PICK_ANIMATION.moveDuration,
                    ease: "power3.out",
                },
                "+=0.04"
            );

            masterTimeline.to(
                secondCard,
                {
                    x: `+=${secondDelta}`,
                    rotation: 0,
                    duration:
                        PICK_ANIMATION.moveDuration,
                    ease: "power3.out",
                },
                "<"
            );

            if (firstShadow) {
                masterTimeline.to(
                    firstShadow,
                    {
                        scaleX: 0.88,
                        opacity: 0.10,
                        duration:
                            PICK_ANIMATION.moveDuration,
                        ease: "power3.out",
                    },
                    "<"
                );
            }

            if (secondShadow) {
                masterTimeline.to(
                    secondShadow,
                    {
                        scaleX: 0.88,
                        opacity: 0.10,
                        duration:
                            PICK_ANIMATION.moveDuration,
                        ease: "power3.out",
                    },
                    "<"
                );
            }

            /*
             * 4. TEMPORARY TWO-CARD STATE
             */
            masterTimeline.to(
                {},
                {
                    duration:
                        PICK_ANIMATION.twoCardPause,
                }
            );

            /*
             * 5. RESTORE SELECTED CARD
             */
            masterTimeline.to(
                selectedCard,
                {
                    x: 0,
                    y: 0,
                    scale: 1,
                    opacity: 1,
                    rotation: 0,
                    duration:
                        PICK_ANIMATION.restoreDuration,
                    ease: "power3.out",
                }
            );

            /*
             * 6. RESTORE REMAINING CARDS
             */
            masterTimeline.to(
                firstCard,
                {
                    x: 0,
                    y: 0,
                    rotation: 0,
                    scale: 1,
                    duration:
                        PICK_ANIMATION.restoreDuration,
                    ease: "power3.out",
                },
                "<"
            );

            masterTimeline.to(
                secondCard,
                {
                    x: 0,
                    y: 0,
                    rotation: 0,
                    scale: 1,
                    duration:
                        PICK_ANIMATION.restoreDuration,
                    ease: "power3.out",
                },
                "<"
            );

            if (selectedShadow) {
                masterTimeline.to(
                    selectedShadow,
                    {
                        scaleX: 1,
                        opacity: 0.12,
                        duration:
                            PICK_ANIMATION.restoreDuration,
                        ease: "power3.out",
                    },
                    "<"
                );
            }

            if (firstShadow) {
                masterTimeline.to(
                    firstShadow,
                    {
                        scaleX: 1,
                        opacity: 0.12,
                        duration:
                            PICK_ANIMATION.restoreDuration,
                        ease: "power3.out",
                    },
                    "<"
                );
            }

            if (secondShadow) {
                masterTimeline.to(
                    secondShadow,
                    {
                        scaleX: 1,
                        opacity: 0.12,
                        duration:
                            PICK_ANIMATION.restoreDuration,
                        ease: "power3.out",
                    },
                    "<"
                );
            }

            /*
             * 7. FULL THREE-CARD STATE
             */
            masterTimeline.to(
                {},
                {
                    duration:
                        PICK_ANIMATION.threeCardPause,
                }
            );
        };

        /*
         * EXACT ORDER:
         *
         * 123 → 23 → 123
         * 123 → 13 → 123
         * 123 → 12 → 123
         *
         * Then repeat.
         */
        addCardPick(1);
        addCardPick(2);
        addCardPick(3);

        return masterTimeline;
    };

    // ------------------------------------------------------------------
    // 4. AUTOMATIC DEMO (continuous)
    // ------------------------------------------------------------------

    useEffect(() => {
        const timer = setTimeout(() => {
            playAutomaticSequence();
        }, 700);

        return () => {
            clearTimeout(timer);

            if (timelineRef.current) {
                timelineRef.current.kill();
                timelineRef.current = null;
            }
        };

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ------------------------------------------------------------------
    // 5. RENDER
    // ------------------------------------------------------------------

    return (
        <main className="picking-screen">
            <div className="background-glow background-glow-one" />
            <div className="background-glow background-glow-two" />

            <section className="picking-content">
                <div className="brand">
                    <span className="brand-small">CARD</span>
                    <span className="brand-large">{device}</span>
                </div>

                <div ref={stageRef} className="picking-stage">
                    <div className="stage-glow" />

                    <div className="cards">
                        {CARD_IDS.map((cardNumber) => (
                            <div
                                key={cardNumber}
                                ref={(el) => {
                                    cardRefs.current[cardNumber] = el;
                                }}
                                className={`card-slot card-${cardNumber}`}
                            >
                                <div
                                    className="card"
                                    style={{
                                        backgroundImage: `url(${CARD_IMAGES[cardNumber]})`,
                                    }}
                                />
                                <div
                                    ref={(el) => {
                                        shadowRefs.current[cardNumber] = el;
                                    }}
                                    className="card-ground-shadow"
                                />
                            </div>
                        ))}
                    </div>
                </div>

                <div className="message">
                    <h1>{title}</h1>
                    <p>{description}</p>
                </div>
            </section>

            <style>{`
                * {
                    box-sizing: border-box;
                }

                .picking-screen {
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

                .picking-content {
                    position: relative;
                    z-index: 2;
                    width: min(100%, 920px);
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    text-align: center;
                }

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

                .picking-stage {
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

                .cards {
                    position: absolute;
                    inset: 0;
                    overflow: visible;
                }

                .card-slot {
                    --card-w: clamp(84px, 15cqw, 148px);
                    position: absolute;
                    left: 50%;
                    top: 50%;
                    width: var(--card-w);
                    height: calc(var(--card-w) / 0.7);
                    margin-left: calc(var(--card-w) / -2);
                    margin-top: calc(var(--card-w) / -0.7 / 2);
                    transform-origin: center center;
                    will-change: transform;
                }

                .card-1 {
                    margin-left: calc(var(--card-w) * -1.35);
                }
                .card-2 {
                    margin-left: calc(var(--card-w) * -0.5);
                }
                .card-3 {
                    margin-left: calc(var(--card-w) * 0.35);
                }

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

                @media (orientation: landscape) and (max-height: 600px) {
                    .picking-content {
                        display: grid;
                        grid-template-columns: 0.75fr 1.25fr;
                        grid-template-rows: auto auto;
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
                    .picking-stage {
                        grid-column: 1;
                        grid-row: 1 / 3;
                        width: min(46vw, 500px);
                        height: clamp(220px, 65vh, 310px);
                    }
                    .message {
                        grid-column: 2;
                        grid-row: 2;
                        align-self: center;
                    }
                }

                @media (max-height: 500px) {
                    .brand {
                        margin-bottom: 2px;
                    }
                    .picking-stage {
                        height: 205px;
                    }
                    .message p {
                        margin-top: 4px;
                    }
                }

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