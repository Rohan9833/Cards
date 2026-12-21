import { registerPlugin } from "@capacitor/core";

const BonjourPlugin = registerPlugin("BonjourPlugin");

class DisplayModeService {
    constructor() {
        this.mode = null;
        this.listeners = new Map();
        this.nativeListeners = [];
        this.initialized = false;
    }

    async initialize() {
        if (this.initialized) {
            return;
        }

        this.initialized = true;

        const connectionReadyListener =
            await BonjourPlugin.addListener(
                "connectionReady",
                (data) => {
                    this.emit("connectionReady", data);
                }
            );

        const connectionLostListener =
            await BonjourPlugin.addListener(
                "connectionLost",
                (data) => {
                    this.emit("connectionLost", data);
                }
            );

        const messageListener =
            await BonjourPlugin.addListener(
                "message",
                (message) => {
                    this.emit("message", message);
                }
            );

        this.nativeListeners.push(
            connectionReadyListener,
            connectionLostListener,
            messageListener
        );
    }

    async start(mode) {
        if (!mode) {
            throw new Error(
                "DisplayModeService.start(): mode is required"
            );
        }

        await this.initialize();

        /*
         * Stop the previous display mode first.
         *
         * This is important when the user changes:
         *
         * Equalizer → Puzzle
         *
         * The iPad must stop advertising Equalizer
         * before starting Puzzle.
         */
        if (this.mode && this.mode !== mode) {
            await this.stop();
        }

        this.mode = mode;

        console.log(
            "[DisplayModeService] Starting mode:",
            mode
        );

        const result = await BonjourPlugin.start({
            mode,
        });

        console.log(
            "[DisplayModeService] Started:",
            result
        );

        return result;
    }

    async stop() {
        console.log(
            "[DisplayModeService] Stopping mode:",
            this.mode
        );

        try {
            await BonjourPlugin.stop();
        } finally {
            this.mode = null;
        }
    }

    async send(message) {
        if (!message || typeof message !== "object") {
            throw new Error(
                "DisplayModeService.send(): message must be an object"
            );
        }

        if (!this.mode) {
            throw new Error(
                "DisplayModeService.send(): display mode is not started"
            );
        }

        console.log(
            "[DisplayModeService] Sending:",
            message
        );

        return BonjourPlugin.send(message);
    }

    on(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, new Set());
        }

        this.listeners
            .get(event)
            .add(callback);

        return () => {
            this.off(event, callback);
        };
    }

    off(event, callback) {
        const callbacks =
            this.listeners.get(event);

        if (!callbacks) {
            return;
        }

        callbacks.delete(callback);

        if (callbacks.size === 0) {
            this.listeners.delete(event);
        }
    }

    emit(event, data) {
        const callbacks =
            this.listeners.get(event);

        if (!callbacks) {
            return;
        }

        callbacks.forEach((callback) => {
            try {
                callback(data);
            } catch (error) {
                console.error(
                    `[DisplayModeService] Error in ${event} listener:`,
                    error
                );
            }
        });
    }

    getMode() {
        return this.mode;
    }

    async destroy() {
        await this.stop();

        for (const listener of this.nativeListeners) {
            try {
                await listener.remove();
            } catch (error) {
                console.warn(
                    "[DisplayModeService] Failed to remove listener:",
                    error
                );
            }
        }

        this.nativeListeners = [];
        this.listeners.clear();
        this.initialized = false;
    }
}

export const displayModeService =
    new DisplayModeService();