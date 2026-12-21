import { CONNECTION_STATE } from "../../config/constants";

/* =========================================================
   SCANNER PAIRING (status overlay)
   ---------------------------------------------------------
   Pure presentation - no WebRTC/signaling logic lives here.
   Reads state from useWebRTC (via App.jsx) and renders a
   small status badge + optional reconnect button on top of
   CardDirectionScanner.

   Does NOT import or know about CardDirectionScanner.
========================================================= */

const STATUS_LABEL = {
    [CONNECTION_STATE.IDLE]: "Starting…",
    [CONNECTION_STATE.CONNECTING]: "Connecting to network…",
    [CONNECTION_STATE.WAITING_FOR_DISPLAY]: "Waiting for Display…",
    [CONNECTION_STATE.CONNECTED]: "Display Connected",
    [CONNECTION_STATE.DISCONNECTED]: "Display Disconnected",
    [CONNECTION_STATE.FAILED]: "Connection Failed",
};

const STATUS_COLOR = {
    [CONNECTION_STATE.IDLE]: "bg-gray-600",
    [CONNECTION_STATE.CONNECTING]: "bg-yellow-600",
    [CONNECTION_STATE.WAITING_FOR_DISPLAY]: "bg-yellow-600",
    [CONNECTION_STATE.CONNECTED]: "bg-green-600",
    [CONNECTION_STATE.DISCONNECTED]: "bg-red-600",
    [CONNECTION_STATE.FAILED]: "bg-red-700",
};

export default function ScannerPairing({ connectionState, error, onReconnect }) {
    const label = STATUS_LABEL[connectionState] || connectionState;
    const color = STATUS_COLOR[connectionState] || "bg-gray-600";

    const showReconnect =
        connectionState === CONNECTION_STATE.DISCONNECTED ||
        connectionState === CONNECTION_STATE.FAILED;

    return (
        <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-col items-start gap-2">
            <div
                className={`pointer-events-auto rounded px-3 py-1 text-sm font-medium text-white ${color}`}
            >
                {label}
            </div>

            {error && (
                <div className="pointer-events-auto max-w-xs rounded bg-black/70 px-3 py-1 text-xs text-red-300">
                    {error.message || String(error)}
                </div>
            )}

            {showReconnect && (
                <button
                    type="button"
                    onClick={onReconnect}
                    className="pointer-events-auto rounded bg-white/90 px-3 py-1 text-xs font-medium text-black"
                >
                    Reconnect
                </button>
            )}
        </div>
    );
}