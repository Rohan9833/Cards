import { useCallback, useEffect, useState } from "react";

import { displayModeService } from "../../../DisplayModeService";
import { CONNECTION_STATE } from "../config/constants";

/* =========================================================
   useWebRTC (Rotate Display)
   ---------------------------------------------------------
   Filename kept for compatibility with the existing
   Rotate application.

   WebRTC is NOT used.

   Transport:

       Scanner
          ↓
       Bonjour
          ↓
       Network.framework TCP
          ↓
       DisplayModeService
          ↓
       This hook
          ↓
       Rotate UI

   Messages used by Rotate:

       MAN_MOVEMENT
       CARD_ROTATION
========================================================= */

export function useWebRTC() {
    const [connectionState, setConnectionState] =
        useState(CONNECTION_STATE.IDLE);

    const [error, setError] = useState(null);

    const [manX, setManX] = useState(0);
    const [rotation, setRotation] = useState(null);

    useEffect(() => {
        let mounted = true;

        /*
         * Make sure the shared display service
         * has initialized its native listeners.
         */
        displayModeService
            .initialize()
            .then(() => {
                if (!mounted) return;

                setError(null);

                setConnectionState(
                    CONNECTION_STATE.CONNECTING
                );
            })
            .catch((err) => {
                console.error(
                    "[Rotate Display] Failed to initialize:",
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
         * -----------------------------------------
         * CONNECTION READY
         * -----------------------------------------
         */
        const removeConnectionReady =
            displayModeService.on(
                "connectionReady",
                () => {
                    if (!mounted) return;

                    console.log(
                        "[Rotate Display] Scanner connected"
                    );

                    setError(null);

                    setConnectionState(
                        CONNECTION_STATE.CONNECTED
                    );
                }
            );

        /*
         * -----------------------------------------
         * CONNECTION LOST
         * -----------------------------------------
         */
        const removeConnectionLost =
            displayModeService.on(
                "connectionLost",
                () => {
                    if (!mounted) return;

                    console.log(
                        "[Rotate Display] Scanner disconnected"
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
         * MESSAGE
         * -----------------------------------------
         */
        const removeMessage =
            displayModeService.on(
                "message",
                (message) => {
                    if (!mounted) return;

                    console.log(
                        "[Rotate Display] Message received:",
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
                         * Keep the exact value received
                         * from Scanner.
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
                            "[Rotate Display] Rotation received:",
                            message.rotation
                        );

                        setRotation(
                            message.rotation
                        );
                    }
                }
            );

        /*
         * -----------------------------------------
         * CLEANUP
         * -----------------------------------------
         *
         * IMPORTANT:
         *
         * We do NOT call:
         *
         * displayModeService.stop()
         *
         * here.
         *
         * DisplayHub owns the lifecycle of the
         * actual Bonjour display mode.
         */
        return () => {
            mounted = false;

            removeConnectionReady();
            removeConnectionLost();
            removeMessage();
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

    return {
        connected:
            connectionState ===
            CONNECTION_STATE.CONNECTED,

        connectionState,

        error,

        manX,

        rotation,

        resetManX,

        resetRotation,
    };
}