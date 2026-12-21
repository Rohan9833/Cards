import { useCallback, useEffect, useState } from "react";

import { displayModeService } from "../../../DisplayModeService";

import { CONNECTION_STATE } from "../config/constants";

/* =========================================================
   useWebRTC (Display / Remove)
   ---------------------------------------------------------
   WebRTC is no longer used.

   Transport:

       Scanner
          ↓
       Bonjour
          ↓
       Network.framework TCP
          ↓
       DisplayModeService
          ↓
       Remove Display
========================================================= */

export function useWebRTC() {
    const [connectionState, setConnectionState] =
        useState(CONNECTION_STATE.IDLE);

    const [error, setError] = useState(null);

    const [manX, setManX] = useState(0);
    const [sequence, setSequence] = useState(null);

    useEffect(() => {
        let mounted = true;

        /*
         * Initialize the shared display networking service.
         */
        displayModeService
            .initialize()
            .then(() => {
                if (!mounted) return;

                console.log(
                    "[Remove Display] Display service initialized"
                );

                setError(null);

                setConnectionState(
                    CONNECTION_STATE.CONNECTING
                );
            })
            .catch((err) => {
                console.error(
                    "[Remove Display] Failed to initialize:",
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
            });

        /*
         * Scanner connected.
         */
        const removeConnectionReady =
            displayModeService.on(
                "connectionReady",
                () => {
                    if (!mounted) return;

                    console.log(
                        "[Remove Display] Scanner connected"
                    );

                    setError(null);

                    setConnectionState(
                        CONNECTION_STATE.CONNECTED
                    );
                }
            );

        /*
         * Scanner disconnected.
         */
        const removeConnectionLost =
            displayModeService.on(
                "connectionLost",
                () => {
                    if (!mounted) return;

                    console.log(
                        "[Remove Display] Scanner disconnected"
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
         * Messages from Scanner.
         */
        const removeMessage =
            displayModeService.on(
                "message",
                (message) => {
                    if (!mounted) return;

                    console.log(
                        "[Remove Display] Message received:",
                        message
                    );

                    /*
                     * MAN_MOVEMENT
                     */
                    if (
                        message?.type ===
                        "MAN_MOVEMENT"
                    ) {
                        setManX(message.x);
                    }

                    /*
                     * SEQUENCE
                     *
                     * Kept because your existing
                     * Remove implementation uses it.
                     */
                    if (
                        message?.type ===
                        "SEQUENCE"
                    ) {
                        console.log(
                            "[Remove Display] Sequence received:",
                            message.sequence
                        );

                        setSequence(
                            message.sequence
                        );
                    }
                }
            );

        /*
         * Cleanup only this hook's listeners.
         *
         * IMPORTANT:
         * We do NOT call displayModeService.stop()
         * here because DisplayHub owns the lifecycle.
         */
        return () => {
            mounted = false;

            removeConnectionReady();
            removeConnectionLost();
            removeMessage();
        };
    }, []);

    const resetManX = useCallback(() => {
        setManX(0);
    }, []);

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

        sequence,

        resetManX,

        resetSequence,
    };
}