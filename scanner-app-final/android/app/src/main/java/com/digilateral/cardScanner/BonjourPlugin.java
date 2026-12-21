
package com.digilateral.activa;

import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.util.Log;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.InetAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "BonjourPlugin")
public class BonjourPlugin extends Plugin {

    private static final String TAG = "AndroidBonjour";
    private static final String SERVICE_TYPE = "_carddisplay._tcp.";

    private NsdManager nsdManager;
    private NsdManager.DiscoveryListener discoveryListener;
    private NsdServiceInfo lastServiceInfo;
    private volatile InetAddress lastHost;
private volatile int lastPort;

    private Socket socket;
    private BufferedWriter writer;

    private final ExecutorService executor =
        Executors.newSingleThreadExecutor();

private final ExecutorService readerExecutor =
        Executors.newSingleThreadExecutor();

        private final ScheduledExecutorService reconnectExecutor =
        Executors.newSingleThreadScheduledExecutor();

private ScheduledFuture<?> reconnectTask;

    private volatile boolean running = false;
    private volatile boolean connected = false;
    private volatile boolean connecting = false;

    @PluginMethod
    public void start(PluginCall call) {
        if (running) {
            call.resolve();
            return;
        }

        nsdManager = (NsdManager)
                getContext().getSystemService(Context.NSD_SERVICE);

        if (nsdManager == null) {
            call.reject("Android NSD service is unavailable");
            return;
        }

        
        running = true;

        if (reconnectTask == null || reconnectTask.isCancelled()) {
    reconnectTask = reconnectExecutor.scheduleWithFixedDelay(() -> {
        if (running && !connected && !connecting
                && lastHost != null && lastPort > 0) {

            Log.d(TAG, "Attempting automatic reconnection");

            executor.execute(() -> connectSocket(lastHost, lastPort));
        }
    }, 2, 3, TimeUnit.SECONDS);
}

        discoveryListener = new NsdManager.DiscoveryListener() {

            @Override
            public void onDiscoveryStarted(String serviceType) {
                Log.e(TAG, "Bonjour discovery started");
            }

            @Override
            public void onServiceFound(NsdServiceInfo serviceInfo) {
                Log.d(TAG, "Service found: " + serviceInfo.getServiceName());

                if (!serviceInfo.getServiceType().contains("carddisplay")) {
    return;
}

lastServiceInfo = serviceInfo;

                JSObject event = new JSObject();
                event.put("endpoint", serviceInfo.getServiceName());
                notifyListeners("displayFound", event);

                resolveService(serviceInfo);
            }

           @Override
public void onServiceLost(NsdServiceInfo serviceInfo) {
    Log.e(TAG, "Display service lost");

    lastServiceInfo = null;
    lastHost = null;
    lastPort = 0;

    closeSocket();

    notifyListeners("displayLost", new JSObject());
}

            @Override
            public void onDiscoveryStopped(String serviceType) {
                Log.d(TAG, "Discovery stopped");
            }

            @Override
            public void onStartDiscoveryFailed(String serviceType, int errorCode) {
                Log.e(TAG, "Discovery start failed: " + errorCode);
                running = false;
                call.reject("Bonjour discovery failed: " + errorCode);
            }

            @Override
            public void onStopDiscoveryFailed(String serviceType, int errorCode) {
                Log.e(TAG, "Discovery stop failed: " + errorCode);
            }
        };

        try {
            nsdManager.discoverServices(
                    SERVICE_TYPE,
                    NsdManager.PROTOCOL_DNS_SD,
                    discoveryListener
            );

            call.resolve();

        } catch (Exception e) {
            running = false;
            call.reject("Could not start Bonjour discovery", e);
        }
    }

    private void resolveService(NsdServiceInfo serviceInfo) {
        try {
            nsdManager.resolveService(
                    serviceInfo,
                    new NsdManager.ResolveListener() {

                        @Override
                        public void onResolveFailed(
                                NsdServiceInfo info,
                                int errorCode
                        ) {
                            Log.e(TAG, "Resolve failed: " + errorCode);
                        }

                        @Override
                        public void onServiceResolved(NsdServiceInfo info) {
                            InetAddress host = info.getHost();
                            int port = info.getPort();

                            lastHost = host;
lastPort = port;

Log.d(TAG, "Saved Display address: " + lastHost + ":" + lastPort);

                            if (host == null || port <= 0) {
                                Log.e(TAG, "Invalid service address");
                                return;
                            }

                            Log.d(TAG, "Resolved: " + host + ":" + port);

                            executor.execute(() -> connectSocket(host, port));
                        }
                    }
            );
        } catch (Exception e) {
            Log.e(TAG, "Resolve error", e);
        }
    }

    private void connectSocket(InetAddress host, int port) {

    if (!running || connected || connecting) {
        return;
    }

    connecting = true;

    Socket newSocket = new Socket();

    try {
        Log.d(TAG, "Connecting to Display: " + host + ":" + port);

        newSocket.connect(
                new java.net.InetSocketAddress(host, port),
                8000
        );

        socket = newSocket;

        writer = new BufferedWriter(
                new OutputStreamWriter(
                        newSocket.getOutputStream(),
                        StandardCharsets.UTF_8
                )
        );

        connected = true;

        Log.d(TAG, "TCP connection established");

        JSObject event = new JSObject();
        event.put("endpoint", host.getHostAddress() + ":" + port);

        notifyListeners("connectionReady", event);

        readerExecutor.execute(() -> readMessages(newSocket));

    } catch (Exception e) {
        Log.e(TAG, "TCP connection failed", e);

        try {
            newSocket.close();
        } catch (Exception ignored) {
        }

        closeSocket();

    } finally {
        connecting = false;
    }
}

    private void readMessages(Socket currentSocket) {
    try {
        BufferedReader reader = new BufferedReader(
                new InputStreamReader(
                        currentSocket.getInputStream(),
                        StandardCharsets.UTF_8
                )
        );

        String line;

        while (
                running &&
                connected &&
                !currentSocket.isClosed() &&
                (line = reader.readLine()) != null
        ) {
            if (line.trim().isEmpty()) {
                continue;
            }

            Log.e(TAG, "Received from Display: " + line);

            JSONObject json = new JSONObject(line);
            JSObject message = JSObject.fromJSONObject(json);

            notifyListeners("message", message);
        }

    } catch (Exception e) {
        Log.e(TAG, "Read connection ended", e);
    } finally {
        if (socket == currentSocket && connected) {
            closeSocket();
            notifyListeners("connectionLost", new JSObject());
        }
    }
}

    @PluginMethod

public void send(PluginCall call) {
    if (!connected || writer == null) {
        call.reject("Bonjour TCP connection is not ready");
        return;
    }

    String json = call.getData().toString();

    executor.execute(() -> {
        try {
            Log.e(TAG, "Attempting to send: " + json);

            writer.write(json);
            writer.write("\n");
            writer.flush();

            Log.e(TAG, "Message sent successfully: " + json);

            call.resolve();

        } catch (Exception e) {
            Log.e(TAG, "Send failed", e);
            call.reject("Failed to send Bonjour message", e);
        }
    });
}

    @PluginMethod
public void stop(PluginCall call) {
    Log.d(TAG, "Stopping Bonjour connection");

    running = false;
    connecting = false;

    if (reconnectTask != null) {
        reconnectTask.cancel(true);
        reconnectTask = null;
    }

    if (nsdManager != null && discoveryListener != null) {
        try {
            nsdManager.stopServiceDiscovery(discoveryListener);
        } catch (Exception e) {
            Log.w(TAG, "Discovery already stopped", e);
        }
    }

    closeSocket();

    lastHost = null;
    lastPort = 0;
    lastServiceInfo = null;

    notifyListeners("connectionLost", new JSObject());

    call.resolve();
}

    private synchronized void closeSocket() {
        connected = false;

        try {
            if (socket != null) {
                socket.close();
            }
        } catch (Exception ignored) {
        }

        socket = null;
        writer = null;
    }
}
