import {
    useCallback,
    useEffect,
    useState,
} from "react";

export function useWebRTC(signaling) {
    const [connected, setConnected] = useState(false);

    const [connectionState, setConnectionState] =
        useState("idle");

    const [error, setError] = useState(null);

    /*
     * The old implementation created a WebRTC peer
     * connection here.
     *
     * We no longer need that.
     *
     * The SignalingClient is now our direct TCP transport.
     */

    useEffect(() => {
        if (!signaling) {
            console.error(
                "[Scanner TCP] No signaling client."
            );

            return;
        }

        /*
         * Bonjour / Network.framework connection ready.
         */
        const unsubscribeOpen =
            signaling.onOpen(() => {
                console.log(
                    "[Scanner TCP] Display connected"
                );

                setConnected(true);
                setConnectionState("connected");
                setError(null);
            });

        /*
         * Bonjour / Network.framework connection lost.
         */
        const unsubscribeClose =
            signaling.onClose(() => {
                console.log(
                    "[Scanner TCP] Display disconnected"
                );

                setConnected(false);
                setConnectionState("disconnected");
            });

        /*
         * Transport error.
         */
        const unsubscribeError =
            signaling.onError((err) => {
                console.error(
                    "[Scanner TCP] Error:",
                    err
                );

                setError(
                    err?.message ||
                        "TCP connection error"
                );

                setConnected(false);
                setConnectionState("failed");
            });


            const unsubscribeMessage =
    signaling.onMessage((message) => {
        console.log(
            "[Scanner TCP] Message received:",
            message
        );

        if (
            message?.type ===
            "MAN_REACHED_END"
        ) {
            console.log(
                "[Scanner TCP] Display says man reached end"
            );

            // Scanner action here
        }
    });

        /*
         * Cleanup.
         */
        return () => {
            unsubscribeOpen();
            unsubscribeClose();
            unsubscribeError();
            unsubscribeMessage();
    
            setConnected(false);
        };
    }, [signaling]);

    /*
     * Send a message directly through
     * Network.framework TCP.
     *
     * No WebRTC.
     * No DataChannel.
     */
    const send = useCallback(
        (data) => {
            if (!signaling) {
                throw new Error(
                    "[TCP] Signaling client is not available."
                );
            }

            if (!connected) {
                throw new Error(
                    "[TCP] Display is not connected."
                );
            }

            console.log(
                "[Scanner TCP] Sending:",
                data
            );

            signaling.send(data);
        },
        [signaling, connected]
    );

    /*
     * Reconnect the direct TCP connection.
     */
    const reconnect = useCallback(() => {
        console.log(
            "[Scanner TCP] Reconnecting..."
        );

        setError(null);
        setConnected(false);
        setConnectionState("connecting");

        signaling?.close();
        signaling?.connect();
    }, [signaling]);


    const onMessage = useCallback(
    (handler) => {
        if (!signaling) {
            return () => {};
        }

        return signaling.onMessage(handler);
    },
    [signaling]
);

    return {
        connected,
        connectionState,
        error,
        send,
        reconnect,
        onMessage,
    };
}