import { PEER_ROLE } from "../../config/constants";
import { BonjourPlugin } from "../bonjour/bonjour";

export class SignalingClient {
    constructor({
    role = PEER_ROLE.SCANNER,
    scannerKey,
} = {}) {
    this.role = role;
    this.scannerKey = scannerKey;

        this.connected = false;
        this.connecting = false;

        this.messageHandlers = new Set();
        this.openHandlers = new Set();
        this.closeHandlers = new Set();
        this.errorHandlers = new Set();

        this.listeners = [];

        this._closedByUser = false;
        this._listenersRegistered = false;
        this._listenersPromise = null;
    }

    /*
     * ---------------------------------------------------------
     * Register native Bonjour listeners
     * ---------------------------------------------------------
     */

    _registerNativeListeners() {
        if (this._listenersPromise) {
            return this._listenersPromise;
        }

        this._listenersPromise = (async () => {
            try {
                const displayFoundListener =
                    await BonjourPlugin.addListener(
                        "displayFound",
                        (event) => {
                            console.log(
                                "[Scanner Bonjour] Display found:",
                                event?.endpoint
                            );
                        }
                    );

                this.listeners.push(displayFoundListener);

                const displayLostListener =
                    await BonjourPlugin.addListener(
                        "displayLost",
                        () => {
                            console.log(
                                "[Scanner Bonjour] Display lost"
                            );
                        }
                    );

                this.listeners.push(displayLostListener);

                const connectionReadyListener =
                    await BonjourPlugin.addListener(
                        "connectionReady",
                        async () => {
                            console.log(
                                "[Scanner Bonjour] Connection ready"
                            );

                            this.connected = true;
                            this.connecting = false;

                            if (this._closedByUser) {
                                return;
                            }

                            this.openHandlers.forEach(
                                (handler) => handler()
                            );

                            /*
                             * -------------------------------------------------
                             * TEMPORARY DIRECT TCP TEST
                             *
                             * This verifies that the existing Bonjour /
                             * Network.framework connection can carry normal
                             * application data without WebRTC.
                             * -------------------------------------------------
                             */

                            
                        }
                    );

                this.listeners.push(connectionReadyListener);

                const connectionLostListener =
                    await BonjourPlugin.addListener(
                        "connectionLost",
                        () => {
                            console.log(
                                "[Scanner Bonjour] Connection lost"
                            );

                            const wasConnected =
                                this.connected ||
                                this.connecting;

                            this.connected = false;
                            this.connecting = false;

                            if (
                                wasConnected &&
                                !this._closedByUser
                            ) {
                                this.closeHandlers.forEach(
                                    (handler) => handler()
                                );
                            }
                        }
                    );

                this.listeners.push(connectionLostListener);

                const messageListener =
                    await BonjourPlugin.addListener(
                        "message",
                        (message) => {
                            if (this._closedByUser) {
                                return;
                            }

                            console.log(
                                "[Scanner Bonjour] Received:",
                                message
                            );

                            this.messageHandlers.forEach(
                                (handler) => handler(message)
                            );
                        }
                    );

                this.listeners.push(messageListener);

                this._listenersRegistered = true;

                console.log(
                    "[Scanner Bonjour] Native listeners registered"
                );

            } catch (error) {

                console.error(
                    "[Scanner Bonjour] Failed to register listeners:",
                    error
                );

                this._emitError(
                    error instanceof Error
                        ? error
                        : new Error(
                            "[Bonjour] Failed to register listeners"
                        )
                );

                throw error;
            }
        })();

        return this._listenersPromise;
    }

    /*
     * ---------------------------------------------------------
     * Connect
     * ---------------------------------------------------------
     */

    async connect() {
        if (this.connected || this.connecting) {
            return;
        }

        this._closedByUser = false;

        try {

            /*
             * IMPORTANT:
             *
             * Register all native listeners BEFORE starting
             * Bonjour. This prevents connectionReady/message
             * events from being missed.
             */

            await this._registerNativeListeners();

            if (this._closedByUser) {
                return;
            }

            this.connecting = true;

            console.log(
                "[Signaling scanner] Starting Bonjour..."
            );

            if (!this.scannerKey) {
    throw new Error("[Bonjour] Missing scannerKey");
}

console.log(
    "[Signaling scanner] Starting Bonjour with scannerKey:",
    this.scannerKey
);

await BonjourPlugin.start({
    scannerKey: this.scannerKey,
});

            console.log(
                "[Signaling scanner] Bonjour started"
            );

        } catch (error) {

            this.connecting = false;
            this.connected = false;

            console.error(
                "[Signaling scanner] Bonjour start failed:",
                error
            );

            this._emitError(
                error instanceof Error
                    ? error
                    : new Error(
                        "[Bonjour] Failed to start"
                    )
            );
        }
    }

    /*
     * ---------------------------------------------------------
     * Send signaling message
     * ---------------------------------------------------------
     */

    send(data) {
        if (!this.connected) {
            throw new Error(
                "[signaling] Bonjour connection is not ready."
            );
        }

        console.log(
            "[Signaling scanner] Sending:",
            data.type
        );

        BonjourPlugin.send(data)
            .then(() => {

                console.log(
                    "[Signaling scanner] Sent:",
                    data.type
                );

            })
            .catch((error) => {

                console.error(
                    "[Signaling scanner] Send failed:",
                    error
                );

                this._emitError(
                    error instanceof Error
                        ? error
                        : new Error(
                            "[Bonjour] Failed to send message"
                        )
                );
            });
    }

    /*
     * ---------------------------------------------------------
     * Event subscriptions
     * ---------------------------------------------------------
     */

    onMessage(handler) {
        this.messageHandlers.add(handler);

        return () => {
            this.messageHandlers.delete(handler);
        };
    }

    onOpen(handler) {
        this.openHandlers.add(handler);

        return () => {
            this.openHandlers.delete(handler);
        };
    }

    onClose(handler) {
        this.closeHandlers.add(handler);

        return () => {
            this.closeHandlers.delete(handler);
        };
    }

    onError(handler) {
        this.errorHandlers.add(handler);

        return () => {
            this.errorHandlers.delete(handler);
        };
    }

    /*
     * ---------------------------------------------------------
     * Error
     * ---------------------------------------------------------
     */

    _emitError(error) {
        this.errorHandlers.forEach(
            (handler) => handler(error)
        );
    }

    /*
     * ---------------------------------------------------------
     * Close
     * ---------------------------------------------------------
     */

    close() {
        this._closedByUser = true;

        this.connected = false;
        this.connecting = false;

        console.log(
            "[Signaling scanner] Closing Bonjour"
        );

        BonjourPlugin.stop()
            .then(() => {

                console.log(
                    "[Signaling scanner] Bonjour stopped"
                );

            })
            .catch((error) => {

                console.error(
                    "[Signaling scanner] Bonjour stop failed:",
                    error
                );
            });
    } }