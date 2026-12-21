/* =========================================================
   SIGNALING
   ---------------------------------------------------------
   The Display page is served over HTTPS, so the browser
   cannot open a plain ws:// connection to it - it must use
   wss:// against the SAME origin. Vite's dev-server proxy
   forwards /ws to the real signaling server
   (ws://127.0.0.1:8080), which stays plain ws:// and is
   shared with the Scanner. See vite.config.js.
========================================================= */

export const SIGNALING_URL =
    import.meta.env.VITE_SIGNALING_URL ||
    `wss://${window.location.host}/ws`;

export const RECONNECT_DELAY_MS = 2000;
export const MAX_RECONNECT_DELAY_MS = 10000;

/* =========================================================
   PEER CONNECTION
   ---------------------------------------------------------
   No STUN/TURN - same local network as the Scanner.
========================================================= */

export const ICE_SERVERS = [];

// Must match the Scanner's DATACHANNEL_LABEL. Display never
// creates this channel - it only accepts it via pc.ondatachannel.
export const DATACHANNEL_LABEL = "card-control";

/* =========================================================
   ROLES
========================================================= */

export const PEER_ROLE = {
    SCANNER: "scanner",
    DISPLAY: "display",
};

/* =========================================================
   CONNECTION STATE
========================================================= */

export const CONNECTION_STATE = {
    IDLE: "idle",
    CONNECTING: "connecting",
    WAITING_FOR_SCANNER: "waiting_for_scanner",
    CONNECTED: "connected",
    DISCONNECTED: "disconnected",
    FAILED: "failed",
};