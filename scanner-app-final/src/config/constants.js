/* =========================================================
   SIGNALING
   ---------------------------------------------------------
   No cloud/tunnel service. This must point at a signaling
   server reachable on the SAME Wi-Fi / hotspot as the
   Display (see /signaling-server for a minimal one).

   Override at build time with a .env file:
     VITE_SIGNALING_URL=ws://192.168.1.20:8080
========================================================= */

export const SIGNALING_URL =
    import.meta.env.VITE_SIGNALING_URL ||
    `wss://${window.location.host}/ws`;

export const RECONNECT_DELAY_MS = 2000;
export const MAX_RECONNECT_DELAY_MS = 10000;

/* =========================================================
   PEER CONNECTION
   ---------------------------------------------------------
   No STUN/TURN servers: both devices are expected to be on
   the same local network, so a direct host/srflx candidate
   pair is enough. Add a STUN entry here later ONLY if you
   need to survive symmetric NAT on some Wi-Fi routers.
========================================================= */

export const ICE_SERVERS = [];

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
   ---------------------------------------------------------
   Drives the ScannerPairing status UI.
========================================================= */

export const CONNECTION_STATE = {
    IDLE: "idle",
    CONNECTING: "connecting",
    WAITING_FOR_DISPLAY: "waiting_for_display",
    CONNECTED: "connected",
    DISCONNECTED: "disconnected",
    FAILED: "failed",
};

/* =========================================================
   APP VERSION
   ---------------------------------------------------------
   Sent to the backend as `x-app-version` so scanners with a
   higher `minAppVersion` show "Update required". Bump
   VITE_APP_VERSION in .env on every store release.
========================================================= */

export const APP_VERSION =
    import.meta.env.VITE_APP_VERSION || "1.0.0";
