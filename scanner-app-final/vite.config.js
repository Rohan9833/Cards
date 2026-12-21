import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [
        react(),
        basicSsl(),
        tailwindcss(),
    ],

    server: {
        host: "0.0.0.0",
        port: 5173,
        https: true,

        proxy: {
            "/ws": {
                target: "ws://127.0.0.1:8080",
                ws: true,
                changeOrigin: true,
            },
        },
    },
});