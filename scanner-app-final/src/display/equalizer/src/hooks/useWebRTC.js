import { useCallback, useEffect, useState } from "react";

import { displayModeService } from "../../../DisplayModeService";
import { CONNECTION_STATE } from "../config/constants";

/* =========================================================
   useWebRTC (Display)
   ---------------------------------------------------------
   Filename kept for compatibility.

   WebRTC is NOT used.

   Transport is owned by DisplayModeService:

       Scanner
          ↓
       Bonjour
          ↓
       Network.framework TCP
          ↓
       DisplayModeService
          ↓
       this hook
          ↓
       Equalizer UI
========================================================= */

export function useWebRTC() {
    const [connectionState, setConnectionState] =
        useState(CONNECTION_STATE.IDLE);

    const [error, setError] = useState(null);

    const [manX, setManX] = useState(0);
    const [rotation, setRotation] = useState(null);
    const [sequence, setSequence] = useState(null);

    /*
     * Start listening to the shared display service.
     */
    useEffect(() => {
        let mounted = true;

        const setup = async () => {
            try {
                setError(null);

                setConnectionState(
                    CONNECTION_STATE.CONNECTING
                );

                /*
                 * Make sure DisplayModeService has
                 * registered its native Bonjour listeners.
                 */
                await displayModeService.initialize();

                /*
                 * -----------------------------------------
                 * TCP CONNECTION READY
                 * -----------------------------------------
                 */
                const removeConnectionReady =
                    displayModeService.on(
                        "connectionReady",
                        () => {
                            if (!mounted) return;

                            console.log(
                                "[Equalizer Display] Scanner connected"
                            );

                            setError(null);

                            setConnectionState(
                                CONNECTION_STATE.CONNECTED
                            );
                        }
                    );

                /*
                 * -----------------------------------------
                 * TCP CONNECTION LOST
                 * -----------------------------------------
                 */
                const removeConnectionLost =
                    displayModeService.on(
                        "connectionLost",
                        () => {
                            if (!mounted) return;

                            console.log(
                                "[Equalizer Display] Scanner disconnected"
                            );

                            setConnectionState((previous) => {
                                if (
                                    previous ===
                                    CONNECTION_STATE.CONNECTED
                                ) {
                                    return CONNECTION_STATE.DISCONNECTED;
                                }

                                return previous;
                            });
                        }
                    );

                /*
                 * -----------------------------------------
                 * TCP MESSAGE
                 * -----------------------------------------
                 */
                const removeMessage =
                    displayModeService.on(
                        "message",
                        (message) => {
                            if (!mounted) return;

                            console.log(
                                "[Equalizer Display] Message received:",
                                message
                            );

                            /*
                             * ---------------------------------
                             * MAN_MOVEMENT
                             * ---------------------------------
                             */
                            if (
                                message?.type ===
                                "MAN_MOVEMENT"
                            ) {
                                /*
                                 * Keep the Scanner value
                                 * exactly as received.
                                 */
                                setManX(message.x);
                            }

                            /*
                             * ---------------------------------
                             * CARD_ROTATION
                             * ---------------------------------
                             */
                            if (
                                message?.type ===
                                "CARD_ROTATION"
                            ) {
                                console.log(
                                    "[Equalizer Display] Rotation received:",
                                    message.rotation
                                );

                                const receivedRotation =
                                    String(
                                        message.rotation
                                    );

                                if (
                                    receivedRotation === "123" ||
                                    receivedRotation === "132"
                                ) {
                                    console.log(
                                        "[Equalizer Display] Converting rotation to sequence:",
                                        receivedRotation
                                    );

                                    setRotation(
                                        receivedRotation
                                    );

                                    setSequence(
                                        receivedRotation
                                    );
                                }
                            }

                            /*
                             * ---------------------------------
                             * SEQUENCE
                             * ---------------------------------
                             */
                            if (
                                message?.type ===
                                "SEQUENCE"
                            ) {
                                console.log(
                                    "[Equalizer Display] Sequence received:",
                                    message.sequence
                                );

                                if (
                                    message.sequence === "123" ||
                                    message.sequence === "132"
                                ) {
                                    setSequence(
                                        message.sequence
                                    );
                                } else {
                                    console.log(
                                        "[Equalizer Display] Ignoring invalid sequence:",
                                        message.sequence
                                    );
                                }
                            }
                        }
                    );

                /*
                 * -----------------------------------------
                 * ERROR
                 * -----------------------------------------
                 *
                 * DisplayModeService currently does not
                 * expose an "error" event, so transport
                 * errors are handled by the native service
                 * and connectionLost.
                 *
                 * We intentionally don't create another
                 * SignalingClient here.
                 */

                return () => {
                    removeConnectionReady();
                    removeConnectionLost();
                    removeMessage();
                };
            } catch (err) {
                console.error(
                    "[Equalizer Display] Failed to initialize:",
                    err
                );

                if (!mounted) return;

                setError(
                    err?.message ||
                        "Display service initialization failed"
                );

                setConnectionState(
                    CONNECTION_STATE.FAILED
                );
            }
        };

        let cleanup;

        setup().then((cleanupFunction) => {
            cleanup = cleanupFunction;
        });

        return () => {
            mounted = false;

            if (cleanup) {
                cleanup();
            }
        };
    }, []);

    /*
     * -----------------------------------------
     * RESET MAN
     * -----------------------------------------
     */
    const resetManX = useCallback(() => {
        setManX(0);
    }, []);

    /*
     * -----------------------------------------
     * RESET ROTATION
     * -----------------------------------------
     */
    const resetRotation = useCallback(() => {
        setRotation(null);
    }, []);

    /*
     * -----------------------------------------
     * RESET SEQUENCE
     * -----------------------------------------
     */
    const resetSequence = useCallback(() => {
        setSequence(null);
    }, []);

    return {
        connected:
            connectionState ===
            CONNECTION_STATE.CONNECTED,

        connectionState,

        error,

        manX,

        rotation,

        sequence,

        resetManX,

        resetRotation,

        resetSequence,
    };
}