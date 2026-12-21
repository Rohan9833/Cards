import { useCallback, useEffect, useState } from "react";

import { displayModeService } from "../../../DisplayModeService";

import { CONNECTION_STATE } from "../config/constants";

export function useWebRTC() {
    const [connectionState, setConnectionState] =
        useState(CONNECTION_STATE.IDLE);

    const [error, setError] = useState(null);

    const [manX, setManX] = useState(0);

    useEffect(() => {
        let mounted = true;

        displayModeService
            .initialize()
            .then(() => {
                if (!mounted) return;

                console.log(
                    "[Animation Display] Display service initialized"
                );

                setError(null);

                setConnectionState(
                    CONNECTION_STATE.CONNECTING
                );
            })
            .catch((err) => {
                console.error(
                    "[Animation Display] Failed to initialize:",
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

        const removeConnectionReady =
            displayModeService.on(
                "connectionReady",
                () => {
                    if (!mounted) return;

                    console.log(
                        "[Animation Display] Scanner connected"
                    );

                    setError(null);

                    setConnectionState(
                        CONNECTION_STATE.CONNECTED
                    );
                }
            );

        const removeConnectionLost =
            displayModeService.on(
                "connectionLost",
                () => {
                    if (!mounted) return;

                    console.log(
                        "[Animation Display] Scanner disconnected"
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

        const removeMessage =
            displayModeService.on(
                "message",
                (message) => {
                    if (!mounted) return;

                    console.log(
                        "[Animation Display] Message received:",
                        message
                    );

                    if (
                        message?.type ===
                        "MAN_MOVEMENT"
                    ) {
                        setManX(message.x);
                    }
                }
            );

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

    // NEW: send messages back to Scanner
    const sendMessage = useCallback(async (message) => {
        try {
            console.log(
                "[Animation Display] Sending:",
                message
            );

            return await displayModeService.send(message);
        } catch (error) {
            console.error(
                "[Animation Display] Failed to send message:",
                error
            );

            throw error;
        }
    }, []);

    return {
        connected:
            connectionState ===
            CONNECTION_STATE.CONNECTED,

        connectionState,

        error,

        manX,

        resetManX,

        sendMessage,
    };
}