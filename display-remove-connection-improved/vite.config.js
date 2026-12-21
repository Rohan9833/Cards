import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";

/* =========================================================
   DISPLAY VITE CONFIG
   ---------------------------------------------------------
   - basicSsl(): serves this app over HTTPS with a self-signed
     cert (required so the browser will allow camera-adjacent
     APIs / secure-context features and so we can use wss://).
   - host 0.0.0.0: reachable from the Scanner device on the
     same Wi-Fi/hotspot at https://<display-ip>:5173.
   - proxy "/ws": forwards the browser's wss://<host>/ws
     connection to the plain ws://127.0.0.1:8080 signaling
     server, unchanged. `ws: true` is required for Vite's
     proxy to upgrade the connection instead of treating it
     as a normal HTTP request.
========================================================= */

export default defineConfig({
    plugins: [react(), basicSsl()],
    server: {
        host: "0.0.0.0",
        port: 5173,
        proxy: {
            "/ws": {
                target: "ws://127.0.0.1:8080",
                ws: true,
            },
        },
    },
});