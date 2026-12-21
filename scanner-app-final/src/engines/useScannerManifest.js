import { useCallback, useEffect, useRef, useState } from "react";
import { App } from "@capacitor/app";
import { Network } from "@capacitor/network";
import { getAccessToken } from "../services/authStorage";

import { APP_VERSION } from "../config/constants";

const API_URL = import.meta.env.VITE_API_URL;

const MAX_RETRIES = 3;
const RETRY_DELAYS = [1000, 2000, 4000];

export function useScannerManifest() {
  const [scanners, setScanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const mountedRef = useRef(true);
  const loadingRef = useRef(false);

  const sleep = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms));

  const fetchScanners = useCallback(async () => {
    const token = await getAccessToken();

    if (!token) {
      throw new Error("Not signed in");
    }

    const res = await fetch(`${API_URL}/api/mr/scanners`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "x-app-version": APP_VERSION,
      },
    });

    let data = null;

    try {
      data = await res.json();
       console.log("[SCANNER API RESPONSE]", data);
    } catch {
      throw new Error("Invalid server response");
    }

    if (!res.ok) {
      const error = new Error(
        data?.message || "Failed to load scanners"
      );

      error.status = res.status;

      throw error;
    }

    if (!Array.isArray(data?.scanners)) {
      throw new Error("Invalid scanner response");
    }

    return data.scanners;
  }, []);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      // Prevent multiple simultaneous requests.
      if (loadingRef.current) return;

      loadingRef.current = true;

      if (!silent && mountedRef.current) {
        setLoading(true);
        setError("");
      }

      try {
        let lastError = null;

        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
          try {
            const result = await fetchScanners();

            if (!mountedRef.current) return;

            setScanners(result);
            setError("");

            return;
          } catch (error) {
            lastError = error;

            // Authentication errors should NOT be retried.
            if (
              error?.status === 401 ||
              error?.status === 403
            ) {
              throw error;
            }

            // No more retries.
            if (attempt === MAX_RETRIES) {
              break;
            }

            await sleep(RETRY_DELAYS[attempt]);
          }
        }

        throw lastError || new Error("Failed to load scanners");
      } catch (error) {
        console.error("[SCANNER MANIFEST]", error);

        if (!mountedRef.current) return;

        setError(
          error?.message || "Failed to load scanners"
        );

        // Important:
        // We don't replace an already loaded scanner list
        // with [] because of a temporary network failure.
      } finally {
        loadingRef.current = false;

        if (mountedRef.current) {
          setLoading(false);
        }
      }
    },
    [fetchScanners]
  );

  useEffect(() => {
    mountedRef.current = true;

    // Initial fetch.
    load();

    let appStateListener;
    let networkListener;

    const setupListeners = async () => {
      /*
       * Capacitor app lifecycle.
       * When the app comes back to foreground,
       * silently refresh scanner availability.
       */
      appStateListener = await App.addListener(
        "appStateChange",
        ({ isActive }) => {
          if (isActive) {
            load({ silent: true });
          }
        }
      );

      /*
       * Network reconnect.
       * If internet becomes available again,
       * silently refresh scanners.
       */
      networkListener = await Network.addListener(
        "networkStatusChange",
        ({ connected }) => {
          if (connected) {
            load({ silent: true });
          }
        }
      );
    };

    setupListeners();

    return () => {
      mountedRef.current = false;

      appStateListener?.remove();
      networkListener?.remove();
    };
  }, [load]);

  return {
    scanners,
    loading,
    error,
    reload: () => load({ silent: false }),
  };
}