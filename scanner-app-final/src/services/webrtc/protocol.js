/* =========================================================
   WEBRTC MESSAGE PROTOCOL
   ---------------------------------------------------------
   Small, dependency-free envelope format for messages sent
   over the DataChannel to the Display.

   Kept completely separate from card detection - the
   detector never imports this file directly, it goes
   through webrtc.send() from useWebRTC.
========================================================= */

export const MESSAGE_TYPES = {
    MAN_MOVEMENT: "MAN_MOVEMENT",
    SEQUENCE: "SEQUENCE",
    CARD_ROTATION: "CARD_ROTATION",
};

export function createMessage(type, payload = {}) {
    if (!type) {
        throw new Error("[protocol] Message type is required.");
    }

    return { type, ...payload };
}

export function createCardRotationMessage(rotation) {
    return createMessage(
        MESSAGE_TYPES.CARD_ROTATION,
        { rotation }
    );
}

export function createManMovementMessage(x) {
    return createMessage(MESSAGE_TYPES.MAN_MOVEMENT, { x });
}

export function createSequenceMessage(sequence) {
    return createMessage(MESSAGE_TYPES.SEQUENCE, { sequence });
}

export function isValidMessage(message) {
    if (!message || typeof message !== "object") {
        return false;
    }

    if (typeof message.type !== "string" || !message.type) {
        return false;
    }

    return true;
}

export function serializeMessage(message) {
    if (!isValidMessage(message)) {
        throw new Error("[protocol] Cannot serialize an invalid message.");
    }

    return JSON.stringify(message);
}

export function parseMessage(raw) {
    let parsed;

    try {
        parsed = JSON.parse(raw);
    } catch (e) {
        throw new Error("[protocol] Received malformed JSON message.");
    }

    if (!isValidMessage(parsed)) {
        throw new Error("[protocol] Received message failed validation.");
    }

    return parsed;
}