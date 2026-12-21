import { PEER_ROLE } from "../../config/constants";
import { BonjourPlugin } from "../bonjour/bonjour";

export class SignalingClient {
    constructor({
    role = PEER_ROLE.DISPLAY,
    mode = "rotate",
} = {}) {
    this.role = role;
    this.mode = mode;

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
                const connectionReadyListener =
                    await BonjourPlugin.addListener(
                        "connectionReady",
                        () => {
                            console.log(
                                "[Display Bonjour] Scanner connection ready"
                            );

                            this.connected = true;
                            this.connecting = false;

                            if (this._closedByUser) {
                                return;
                            }

                            this.openHandlers.forEach(
                                (handler) => handler()
                            );
                        }
                    );

                this.listeners.push(connectionReadyListener);

                const connectionLostListener =
                    await BonjourPlugin.addListener(
                        "connectionLost",
                        () => {
                            console.log(
                                "[Display Bonjour] Scanner connection lost"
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
                                "[Display Bonjour] Received:",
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
                    "[Display Bonjour] Native listeners registered"
                );
            } catch (error) {
                console.error(
                    "[Display Bonjour] Failed to register listeners:",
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
             * Register native listeners FIRST.
             */
            await this._registerNativeListeners();

            if (this._closedByUser) {
                return;
            }

            this.connecting = true;

            console.log(
                "[Display Signaling] Starting Bonjour service..."
            );

            await BonjourPlugin.start({ mode: this.mode });

            console.log(
                "[Display Signaling] Bonjour service started"
            );
        } catch (error) {
            this.connecting = false;
            this.connected = false;

            console.error(
                "[Display Signaling] Bonjour start failed:",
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
            "[Display Signaling] Sending:",
            data.type || data.kind
        );

        console.log("[Display Signaling] Calling BonjourPlugin.send:", data);

return BonjourPlugin.send(data)
    .then((result) => {
        if (result?.success === false) {
            throw new Error(
                result.error || "Bonjour send failed"
            );
        }

        console.log(
            "[Display Signaling] Sent:",
            data.type || data.kind
        );
    })
            .catch((error) => {
                console.error(
                    "[Display Signaling] Send failed:",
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
            "[Display Signaling] Closing Bonjour"
        );

        BonjourPlugin.stop()
            .then(() => {
                console.log(
                    "[Display Signaling] Bonjour stopped"
                );
            })
            .catch((error) => {
                console.error(
                    "[Display Signaling] Bonjour stop failed:",
                    error
                );
            });
    }
}