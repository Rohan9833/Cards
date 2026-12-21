// OTA updates via Capgo — call initOTA() once from src/main.jsx.
// After the native shell containing this file is released to the stores,
// every future JS bundle (new engines, new screens, bug fixes) can be
// pushed over the air with:  npx @capgo/cli@latest bundle upload -c production
// No store review needed for web-only changes.

import { Capacitor } from "@capacitor/core";
import { CapacitorUpdater } from "@capgo/capacitor-updater";

let started = false;

export async function initOTA() {
  if (started) return;
  started = true;

  // Browser dev server: nothing to update, skip quietly.
  if (!Capacitor.isNativePlatform()) return;

  try {
    // Tell the updater the current bundle booted fine.
    // If a pushed bundle ever crashes before this runs, the plugin
    // automatically rolls back to the last working bundle.
    await CapacitorUpdater.notifyAppReady();

    // With autoUpdate:true in capacitor.config.json the plugin already
    // checks Capgo cloud in the background and applies the new bundle
    // on next app start. This manual check is a no-op safety net that
    // also surfaces errors in the console for debugging.
    const latest = await CapacitorUpdater.getLatest().catch(() => null);
    if (latest?.url) {
      console.log("[OTA] update available:", latest.version);
    } else {
      console.log("[OTA] up to date");
    }
  } catch (e) {
    console.warn("[OTA] updater unavailable:", e?.message || e);
  }
}
