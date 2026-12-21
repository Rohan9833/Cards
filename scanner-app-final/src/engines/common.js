const API_URL = import.meta.env.VITE_API_URL;

/** Send { type, [field]: value } to the Display. Never throws. */
export function sendMessage(webrtc, message, value) {
  try {
    webrtc?.send({ type: message.type, [message.field]: value });
  } catch {
    // Display not connected yet - ignore
  }
}

/** Record a scan for this scanner key. Fire and forget. */
export function logScan(scannerKey, value) {
  const token = localStorage.getItem("accessToken");

  fetch(`${API_URL}/api/mr/scan`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ scannerType: scannerKey, meta: { value } }),
  })
    .then((r) => {
      if (!r.ok) console.warn("[SCAN API] failed:", r.status);
    })
    .catch((e) => console.warn("[SCAN API] error:", e));
}
