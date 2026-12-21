import {
    ICE_SERVERS,
    DATACHANNEL_LABEL,
    PEER_ROLE,
} from "../../config/constants";

/* =========================================================
   PEER CONNECTION
   ---------------------------------------------------------
   Scanner = offerer
   Display = answerer

   ICE candidates can arrive before the remote SDP answer.
   Those candidates are queued until setRemoteDescription()
   has completed.
========================================================= */

export function createPeerConnection({
    signaling,
    onDataChannelOpen,
    onDataChannelClose,
    onDataChannelMessage,
    onConnectionStateChange,
    onError,
}) {
    const pc = new RTCPeerConnection({
        iceServers: ICE_SERVERS,
    });

    let dataChannel = null;

    // ICE candidates received before the Display's answer.
    const pendingIceCandidates = [];

    const setupDataChannel = (channel) => {
        dataChannel = channel;

        dataChannel.onopen = () => {
            onDataChannelOpen?.();
        };

        dataChannel.onclose = () => {
            onDataChannelClose?.();
        };

        dataChannel.onmessage = (event) => {
            onDataChannelMessage?.(event.data);
        };

        dataChannel.onerror = () => {
            onError?.(
                new Error("[peerConnection] DataChannel error.")
            );
        };
    };

    pc.onicecandidate = (event) => {
        if (!event.candidate) {
            return;
        }

        try {
            signaling.send({
                kind: "ice-candidate",
                role: PEER_ROLE.SCANNER,
                candidate: {
                    candidate: event.candidate.candidate,
                    sdpMid: event.candidate.sdpMid,
                    sdpMLineIndex: event.candidate.sdpMLineIndex,
                },
            });
        } catch (err) {
            onError?.(err);
        }
    };

    pc.onconnectionstatechange = () => {
        onConnectionStateChange?.(pc.connectionState);
    };

    pc.oniceconnectionstatechange = () => {
    console.log(
        "[Scanner WebRTC] ICE connection state:",
        pc.iceConnectionState
    );
};

pc.onicegatheringstatechange = () => {
    console.log(
        "[Scanner WebRTC] ICE gathering state:",
        pc.iceGatheringState
    );
};

pc.onicecandidateerror = (event) => {
    console.error(
        "[Scanner WebRTC] ICE candidate error:",
        event
    );
};

    /* =========================================================
       SIGNALING
    ========================================================= */

    const unsubscribeSignaling = signaling.onMessage(
        async (message) => {
            try {
                // Ignore Scanner's own signaling messages.
                if (message.role === PEER_ROLE.SCANNER) {
                    return;
                }

                /* -------------------------------------------------
                   DISPLAY ANSWER
                ------------------------------------------------- */

                if (message.kind === "answer" && message.answer) {
                    console.log(
                        "[Scanner WebRTC] Display answer received"
                    );

                    await pc.setRemoteDescription(
                        new RTCSessionDescription(
                            message.answer
                        )
                    );

                    console.log(
                        "[Scanner WebRTC] Remote description set"
                    );

                    /* ---------------------------------------------
                       Apply ICE candidates that arrived early
                    --------------------------------------------- */

                    if (pendingIceCandidates.length > 0) {
                        console.log(
                            "[Scanner WebRTC] Applying queued ICE candidates:",
                            pendingIceCandidates.length
                        );

                        for (const candidate of pendingIceCandidates) {
                            await pc.addIceCandidate(candidate);
                        }

                        pendingIceCandidates.length = 0;

                        console.log(
                            "[Scanner WebRTC] Queued ICE candidates applied"
                        );
                    }

                    return;
                }

                /* -------------------------------------------------
                   DISPLAY ICE CANDIDATE
                ------------------------------------------------- */

                if (
                    message.kind === "ice-candidate" &&
                    message.candidate
                ) {
                    const candidate = new RTCIceCandidate(
                        message.candidate
                    );

                    if (pc.remoteDescription) {
                        console.log(
                            "[Scanner WebRTC] Adding ICE candidate"
                        );

                        await pc.addIceCandidate(candidate);
                    } else {
                        console.log(
                            "[Scanner WebRTC] Queueing ICE candidate - waiting for answer"
                        );

                        pendingIceCandidates.push(candidate);
                    }
                }
            } catch (err) {
                console.error(
                    "[Scanner WebRTC] Signaling/WebRTC error:",
                    err
                );

                onError?.(err);
            }
        }
    );

    /* =========================================================
       OFFERER
    ========================================================= */

    async function startAsOfferer() {
        console.log(
            "[Scanner WebRTC] Creating DataChannel..."
        );

        dataChannel = pc.createDataChannel(
            DATACHANNEL_LABEL
        );

        setupDataChannel(dataChannel);

        console.log(
            "[Scanner WebRTC] DataChannel created"
        );

        console.log(
            "[Scanner WebRTC] Calling createOffer..."
        );

        const offer = await pc.createOffer();

        console.log(
            "[Scanner WebRTC] createOffer succeeded"
        );

        console.log(
            "[Scanner WebRTC] Calling setLocalDescription..."
        );

        await pc.setLocalDescription(offer);

        console.log(
            "[Scanner WebRTC] setLocalDescription succeeded"
        );

        console.log(
            "[Scanner WebRTC] Sending offer through signaling..."
        );

        const localDescription = pc.localDescription;

        signaling.send({
            kind: "offer",
            role: PEER_ROLE.SCANNER,
            offer: {
                type: localDescription.type,
                sdp: localDescription.sdp,
            },
        });

        console.log(
            "[Scanner WebRTC] Offer sent"
        );
    }

    /* =========================================================
       DATA CHANNEL SEND
    ========================================================= */

    function send(data) {
        if (
            !dataChannel ||
            dataChannel.readyState !== "open"
        ) {
            throw new Error(
                "[peerConnection] DataChannel is not open."
            );
        }

        dataChannel.send(data);
    }

    /* =========================================================
       CLOSE
    ========================================================= */

    function close() {
        unsubscribeSignaling();

        pendingIceCandidates.length = 0;

        try {
            dataChannel?.close();
        } catch (e) {
            // Already closed - safe to ignore.
        }

        try {
            pc.close();
        } catch (e) {
            // Already closed - safe to ignore.
        }
    }

    return {
        startAsOfferer,
        send,
        close,

        get connectionState() {
            return pc.connectionState;
        },
    };
}