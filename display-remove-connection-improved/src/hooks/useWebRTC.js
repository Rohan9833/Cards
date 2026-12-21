import { useCallback, useEffect, useRef, useState } from "react";

import { SignalingClient } from "../services/webrtc/signaling";
import {
    CONNECTION_STATE,
    PEER_ROLE,
} from "../config/constants";

/* =========================================================
   useWebRTC (Display)
   ---------------------------------------------------------
   The filename is kept for compatibility with the existing
   Display application.

   WebRTC is no longer used.

   Transport:

       Scanner
          ↓
       Bonjour
          ↓
       Network.framework TCP
          ↓
       Display
          ↓
       Incoming messages
          ↓
       lastMessage

   Existing MAN_MOVEMENT and SEQUENCE handling is preserved.
========================================================= */

export function useWebRTC() {
    const [connectionState, setConnectionState] =
        useState(CONNECTION_STATE.IDLE);

    const [lastMessage, setLastMessage] = useState(null);

    const [error, setError] = useState(null);

    const [manX, setManX] = useState(0);
    const [sequence, setSequence] = useState(null);

    const signalingRef = useRef(null);

    const teardown = useCallback(() => {
        signalingRef.current?.close();
        signalingRef.current = null;
    }, []);

    const start = useCallback(() => {
        teardown();

        setError(null);
        setConnectionState(
            CONNECTION_STATE.CONNECTING
        );

        const signaling = new SignalingClient({
    role: PEER_ROLE.SCANNER,
    mode: "questionnaire",
});

        signalingRef.current = signaling;

        /*
         * Network.framework TCP connection is ready.
         */
        signaling.onOpen(() => {
            console.log(
                "[Display TCP] Scanner connected"
            );

            setError(null);

            setConnectionState(
                CONNECTION_STATE.CONNECTED
            );
        });

        /*
         * TCP connection lost.
         */
        signaling.onClose(() => {
            console.log(
                "[Display TCP] Scanner disconnected"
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
        });

        /*
         * Receive messages directly from
         * Network.framework TCP.
         */
        signaling.onMessage((message) => {
            console.log(
                "[Display TCP] Message received:",
                message
            );

            /*
             * Store the latest message.

             * This allows the Display to handle
             * backend-driven messages such as:

             * {
             *   type: "QUESTION_ANSWER",
             *   questionId: "q1",
             *   answer: "RED"
             * }
             */
            setLastMessage(message);

            /*
             * MAN_MOVEMENT
             */
            if (
                message?.type ===
                "MAN_MOVEMENT"
            ) {
                /*
                 * Forward the Scanner's value exactly
                 * as received.
                 */
                setManX(message.x);
            }

            /*
             * SEQUENCE
             */
            if (
                message?.type ===
                "SEQUENCE"
            ) {
                console.log(
                    "[Display TCP] Sequence received:",
                    message.sequence
                );

                setSequence(message.sequence);
            }

            /*
             * QUESTION_ANSWER does not need to be
             * hardcoded here.

             * It is already available through
             * lastMessage.
             */
            if (
    message?.type ===
    "QUESTION_ANSWER"
) {
    console.log(
        "[Display TCP] Question answers received:",
        message.answers
    );
}
        });

        /*
         * TCP transport error.
         */
        signaling.onError((err) => {
            console.error(
                "[Display TCP] Error:",
                err
            );

            setError(
                err?.message ||
                    "TCP connection error"
            );

            setConnectionState(
                CONNECTION_STATE.FAILED
            );
        });

        console.log(
            "[Display TCP] Starting Bonjour..."
        );

        signaling.connect();
    }, [teardown]);

    useEffect(() => {
        start();

        return () => {
            teardown();
        };

        // Intentionally start once for the Display lifecycle.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const resetManX = useCallback(() => {
        setManX(0);
    }, []);

    const resetSequence = useCallback(() => {
        setSequence(null);
    }, []);

    const resetLastMessage = useCallback(() => {
        setLastMessage(null);
    }, []);

    return {
        connected:
            connectionState ===
            CONNECTION_STATE.CONNECTED,

        connectionState,

        error,

        manX,

        sequence,

        lastMessage,

        resetManX,

        resetSequence,

        resetLastMessage,
    };
}