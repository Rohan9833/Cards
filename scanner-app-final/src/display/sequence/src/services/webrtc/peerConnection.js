import { ICE_SERVERS, PEER_ROLE } from "../../config/constants";
import { TestDisplayBridge } from "./services/webrtc/TestDisplayBridge";
/* =========================================================
   PEER CONNECTION (Display / Answerer)
   ---------------------------------------------------------
   Display NEVER creates an offer and NEVER creates the
   DataChannel. It only:

     - answers the Scanner's offer
     - relays ICE candidates both ways
     - accepts the DataChannel via pc.ondatachannel
     - forwards parsed messages upward

   No card-detection or movement logic lives here or
   anywhere in the Display app.
========================================================= */

export function createPeerConnection({
    signaling,
    onDataChannelOpen,
    onDataChannelClose,
    onDataChannelMessage,
    onConnectionStateChange,
    onError,
}) {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    let dataChannel = null;

    const setupDataChannel = (channel) => {
        dataChannel = channel;

        dataChannel.onopen = () => {
            console.log("[Display WebRTC] DataChannel opened");
            onDataChannelOpen?.();
        };

        dataChannel.onclose = () => {
            onDataChannelClose?.();
        };

        dataChannel.onmessage = (event) => {
            console.log("[Display WebRTC] Message received", event.data);
            onDataChannelMessage?.(event.data);
        };

        dataChannel.onerror = () => {
            onError?.(new Error("[peerConnection] DataChannel error."));
        };
    };

    // Display accepts the Scanner-created channel here - it never
    // calls pc.createDataChannel() itself.
    pc.ondatachannel = (event) => {
        setupDataChannel(event.channel);
    };

    pc.onicecandidate = (event) => {
        if (event.candidate) {
            try {
                signaling.send({
    kind: "ice-candidate",
    role: PEER_ROLE.DISPLAY,
    candidate: {
        candidate: event.candidate.candidate,
        sdpMid: event.candidate.sdpMid,
        sdpMLineIndex: event.candidate.sdpMLineIndex,
    },
});
            } catch (err) {
                onError?.(err);
            }
        }
    };

    pc.onconnectionstatechange = () => {
        console.log("[Display WebRTC] Connection state:", pc.connectionState);
        onConnectionStateChange?.(pc.connectionState);
    };


    pc.oniceconnectionstatechange = () => {
    console.log(
        "[Display WebRTC] ICE connection state:",
        pc.iceConnectionState
    );
};

pc.onicegatheringstatechange = () => {
    console.log(
        "[Display WebRTC] ICE gathering state:",
        pc.iceGatheringState
    );
};

pc.onicecandidateerror = (event) => {
    console.error(
        "[Display WebRTC] ICE candidate error:",
        event
    );
};

    const unsubscribeSignaling = signaling.onMessage(async (message) => {
        try {
            if (message.role === PEER_ROLE.DISPLAY) {
                // Ignore our own messages if the signaling server
                // broadcasts to every connected client, including sender.
                return;
            }

            if (message.kind === "offer" && message.offer) {
                console.log("[Display WebRTC] Offer received");

                await pc.setRemoteDescription(
                    new RTCSessionDescription(message.offer)
                );

                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);

                await signaling.send({
    kind: "answer",
    role: PEER_ROLE.DISPLAY,
    answer: {
        type: pc.localDescription.type,
        sdp: pc.localDescription.sdp,
    },
});

console.log(
    "[Display WebRTC] Answer sent successfully"
);
            } else if (message.kind === "ice-candidate" && message.candidate) {
                console.log("[Display WebRTC] ICE candidate received");
                await pc.addIceCandidate(new RTCIceCandidate(message.candidate));
            }
        } catch (err) {
            onError?.(err);
        }
    });

    function close() {
        unsubscribeSignaling();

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
        close,
        get connectionState() {
            return pc.connectionState;
        },
    };
}