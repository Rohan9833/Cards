import { useCallback, useEffect, useRef, useState } from "react";
import { Menu, X, LogOut, Trash2, ChevronRight, RefreshCw } from "lucide-react";

import EqualizerDisplay from "./equalizer/EqualizerDisplay";
import RotateDisplay from "./RotateDisplay";
import SequenceDisplay from "./SequenceDisplay";
import RemoveDisplay from "./RemoveDisplay";
import AnimationDisplay from "./AnimationDisplay";

import { displayModeService } from "./DisplayModeService";

// Paste the contents of your old PREVIEW_CSS template string into this file
// (without the surrounding backticks). It replaces the manual <style> injection.
import "./displayHubPreview.css";

import person from "../assets/person.png";
import rotate from "../assets/rotate.png";
import equalizer from "../assets/equalizer.png";
import sequence1 from "../assets/sequence1.png";
import sequence2 from "../assets/sequence2.png";
import sequence3 from "../assets/sequence3.png";
import remove1 from "../assets/remove1.png";
import remove2 from "../assets/remove2.png";
import remove3 from "../assets/remove3.png";

import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
} from "../services/authStorage";

// ============================================================
// MODE CONFIG
// ============================================================

// Single source of truth for which modes this build can actually render.
const DISPLAY_COMPONENTS = {
  equalizer: EqualizerDisplay,
  rotate: RotateDisplay,
  sequence: SequenceDisplay,
  remove: RemoveDisplay,
  animation: AnimationDisplay,
};

const MODE_INFO = {
  equalizer: { description: "Move the card up and down.", accent: "blue" },
  rotate: { description: "Rotate the card in every direction.", accent: "violet" },
  sequence: { description: "Arrange cards in the correct sequence.", accent: "emerald" },
  remove: { description: "Remove the cards one by one.", accent: "rose" },
  animation: { description: "Move the character across the display.", accent: "amber" },
  questionnaire: { description: "Complete the questionnaire activity.", accent: "cyan" },
};

// `arrow` was missing before, which rendered the arrow button unstyled.
const ACCENTS = {
  blue: {
    border: "border-blue-100",
    wash: "bg-gradient-to-br from-blue-50 via-white to-blue-100/40",
    line: "bg-blue-500",
    number: "bg-blue-50 text-blue-600",
    hover: "group-hover:border-blue-200",
    arrow: "bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white",
  },
  violet: {
    border: "border-violet-100",
    wash: "bg-gradient-to-br from-violet-50 via-white to-violet-100/40",
    line: "bg-violet-500",
    number: "bg-violet-50 text-violet-600",
    hover: "group-hover:border-violet-200",
    arrow: "bg-violet-50 text-violet-600 group-hover:bg-violet-600 group-hover:text-white",
  },
  emerald: {
    border: "border-emerald-100",
    wash: "bg-gradient-to-br from-emerald-50 via-white to-emerald-100/40",
    line: "bg-emerald-500",
    number: "bg-emerald-50 text-emerald-600",
    hover: "group-hover:border-emerald-200",
    arrow: "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white",
  },
  rose: {
    border: "border-rose-100",
    wash: "bg-gradient-to-br from-rose-50 via-white to-rose-100/40",
    line: "bg-rose-500",
    number: "bg-rose-50 text-rose-600",
    hover: "group-hover:border-rose-200",
    arrow: "bg-rose-50 text-rose-600 group-hover:bg-rose-600 group-hover:text-white",
  },
  amber: {
    border: "border-amber-100",
    wash: "bg-gradient-to-br from-amber-50 via-white to-amber-100/40",
    line: "bg-amber-500",
    number: "bg-amber-50 text-amber-600",
    hover: "group-hover:border-amber-200",
    arrow: "bg-amber-50 text-amber-600 group-hover:bg-amber-500 group-hover:text-white",
  },
  cyan: {
    border: "border-cyan-100",
    wash: "bg-gradient-to-br from-cyan-50 via-white to-cyan-100/40",
    line: "bg-cyan-500",
    number: "bg-cyan-50 text-cyan-600",
    hover: "group-hover:border-cyan-200",
    arrow: "bg-cyan-50 text-cyan-600 group-hover:bg-cyan-600 group-hover:text-white",
  },
};

const titleCase = (text = "") =>
  text
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

// ============================================================
// DISPLAY HUB
// ============================================================

export default function DisplayHub() {
  const [selectedMode, setSelectedMode] = useState(null);
  const [startingId, setStartingId] = useState(null); // which card is starting
  const [leaving, setLeaving] = useState(false);

  const [displayModes, setDisplayModes] = useState([]);
  const [loadingModes, setLoadingModes] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const [notice, setNotice] = useState("");

  const accountMenuRef = useRef(null);
  const noticeTimer = useRef(null);

  const starting = startingId !== null;

  const showNotice = useCallback((message) => {
    setNotice(message);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 3200);
  }, []);

  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  // ------------------------------------------------------------
  // Close account menu: outside tap (mouse + touch) and Escape
  // ------------------------------------------------------------
  useEffect(() => {
    if (!menuOpen) return;

    const onPointerDown = (event) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  // ------------------------------------------------------------
  // Load display modes (abortable, with retry)
  // ------------------------------------------------------------
  useEffect(() => {
    const controller = new AbortController();

    const loadDisplayModes = async () => {
      try {
        setLoadingModes(true);
        setLoadError("");

        const accessToken = await getAccessToken();
        if (!accessToken) throw new Error("Your session has expired. Please log in again.");

        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/api/mr/scanners`,
          {
            method: "GET",
            signal: controller.signal,
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "x-app-version": "1.0.0",
            },
          }
        );

        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data?.message || "Failed to load display modes.");

        const modes = (data?.scanners || [])
          .filter((item) => item.enabled === true && item.updateRequired !== true)
          .map((item) => ({
            id: item.key || item.id,
            name: item.name || item.key || item.id,
            icon: item.icon || "📱",
            preview: item.preview || item.key || item.id,
          }));

        setDisplayModes(modes);
      } catch (error) {
        if (error?.name === "AbortError") return;
        console.error("[DisplayHub] Failed to load display modes:", error);
        setDisplayModes([]);
        setLoadError(error?.message || "Failed to load display modes.");
      } finally {
        if (!controller.signal.aborted) setLoadingModes(false);
      }
    };

    loadDisplayModes();
    return () => controller.abort();
  }, [reloadKey]);

  // ------------------------------------------------------------
  // Select / leave a mode
  // ------------------------------------------------------------
  const handleSelectMode = async (mode) => {
    if (starting) return;

    // Server may enable a mode this app build can't render yet.
    if (!DISPLAY_COMPONENTS[mode]) {
      showNotice("This display isn't available in this version of the app.");
      return;
    }

    try {
      setStartingId(mode);
      await displayModeService.start(mode);
      setSelectedMode(mode);
    } catch (error) {
      console.error("[DisplayHub] Failed to start mode:", error);
      showNotice("Couldn't start this display. Please try again.");
    } finally {
      setStartingId(null);
    }
  };

  const handleBackToHub = async () => {
    if (leaving) return;
    setLeaving(true);
    try {
      await displayModeService.stop();
    } catch (error) {
      console.error("[DisplayHub] Failed to stop mode:", error);
    } finally {
      setSelectedMode(null);
      setLeaving(false);
    }
  };

  // ------------------------------------------------------------
  // Account actions
  // ------------------------------------------------------------
  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);

    const refreshToken = await getRefreshToken();
    try {
      if (refreshToken) {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/api/auth/logout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        });
        if (!response.ok) console.error("Logout API failed:", await response.text());
      }
    } catch (error) {
      console.error("Logout API error:", error);
    } finally {
      await clearTokens();
      window.location.reload();
    }
  };

  const handleDeleteAccount = async () => {
    if (deleting) return;

    try {
      setDeleting(true);
      setDeleteError("");

      const accessToken = await getAccessToken();
      if (!accessToken) throw new Error("Your session has expired. Please log in again.");

      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/mr/account`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.message || "Failed to delete account.");

      await clearTokens();
      window.location.reload();
    } catch (error) {
      console.error("Delete account error:", error);
      setDeleteError(error?.message || "Unable to delete your account. Please try again.");
      setDeleting(false);
    }
  };

  // ============================================================
  // ACTIVE DISPLAY
  // ============================================================

  const ActiveDisplay = selectedMode ? DISPLAY_COMPONENTS[selectedMode] : null;

  if (ActiveDisplay) {
    return (
      <div className="relative min-h-[100dvh]">
        <ActiveDisplay />
        <BackButton onClick={handleBackToHub} disabled={leaving} />
      </div>
    );
  }

  // ============================================================
  // HUB
  // ============================================================

  return (
    <main className="hub-enter relative min-h-[100dvh] overflow-x-hidden bg-[#f4f7fb] text-[#0b172a]">
      <style>{`
        @keyframes hubEnter { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        @keyframes hubPop { from { opacity: 0; transform: scale(.97); } to { opacity: 1; transform: none; } }
        .hub-enter { animation: hubEnter .28s ease-out; }
        .hub-pop { animation: hubPop .18s ease-out; }
        @media (prefers-reduced-motion: reduce) { .hub-enter, .hub-pop { animation: none; } }
      `}</style>

      {/* Background glow */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-[#1769e0]/10 via-[#1769e0]/[0.03] to-transparent" />

      <div className="relative mx-auto min-h-[100dvh] w-full max-w-6xl px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))] sm:px-6 sm:pt-5 lg:px-8">
        {/* HEADER */}
        <header className="px-2 pb-6 pt-2 sm:pb-7 sm:pt-3 lg:pt-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-[-0.03em] text-slate-900 sm:text-3xl lg:text-[36px]">
                Display Hub
              </h1>
              <p className="mt-1 text-sm text-slate-500 sm:text-[15px]">
                Choose a display experience
              </p>
            </div>

            {/* ACCOUNT MENU */}
            <div ref={accountMenuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition-all duration-200 hover:bg-slate-50 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769e0] active:scale-95 sm:h-12 sm:w-12"
              >
                {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="hub-pop absolute right-0 top-[calc(100%+8px)] z-50 w-60 origin-top-right rounded-xl border border-slate-200 bg-white p-1.5 shadow-[0_10px_30px_rgba(15,23,42,0.10)]"
                >
                  <div className="px-3 py-2.5">
                    <p className="text-[11px] font-semibold text-slate-400">Account</p>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    disabled={loggingOut}
                    onClick={() => {
                      setMenuOpen(false);
                      handleLogout();
                    }}
                    className="group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <LogOut className="h-[17px] w-[17px] text-slate-400 transition-colors group-hover:text-slate-700" />
                    <span className="text-sm font-medium text-slate-700">Log out</span>
                  </button>

                  <div className="mx-3 my-1 h-px bg-slate-100" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setDeleteError("");
                      setConfirmDelete(true);
                    }}
                    className="group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 hover:bg-red-50"
                  >
                    <Trash2 className="h-[17px] w-[17px] text-slate-400 transition-colors group-hover:text-red-500" />
                    <span className="text-sm font-medium text-slate-700 transition-colors group-hover:text-red-600">
                      Delete account
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* CONTENT */}
        {loadingModes ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4" aria-busy="true">
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={index}
                className="h-[225px] animate-pulse rounded-3xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : loadError ? (
          <StateCard
            title="Couldn't load display modes"
            message={loadError}
            action={
              <button
                type="button"
                onClick={() => setReloadKey((k) => k + 1)}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#1769e0] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#135bc4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769e0] focus-visible:ring-offset-2 active:scale-95"
              >
                <RefreshCw className="h-4 w-4" />
                Try again
              </button>
            }
          />
        ) : displayModes.length === 0 ? (
          <StateCard
            title="No display modes available"
            message="Nothing is enabled for your account yet."
            action={
              <button
                type="button"
                onClick={() => setReloadKey((k) => k + 1)}
                className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-95"
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </button>
            }
          />
        ) : (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {displayModes.map((display, index) => {
              const modeKey = String(display.preview || display.id || "").toLowerCase();
              const info = MODE_INFO[modeKey] || {};
              const accent = ACCENTS[info.accent] || ACCENTS.blue;
              const number = String(index + 1).padStart(2, "0");
              const isStarting = startingId === display.id;
              const dimmed = starting && !isStarting;

              return (
                <button
                  key={display.id}
                  type="button"
                  aria-busy={isStarting}
                  aria-disabled={starting}
                  onClick={() => handleSelectMode(display.id)}
                  className={`group relative min-h-[225px] overflow-hidden rounded-3xl border bg-white p-3 text-left shadow-[0_2px_10px_rgba(15,23,42,0.05)] transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769e0] focus-visible:ring-offset-2 active:scale-[0.985] [@media(hover:hover)]:hover:-translate-y-1 [@media(hover:hover)]:hover:shadow-[0_12px_30px_rgba(15,23,42,0.10)] sm:p-4 ${accent.border} ${accent.hover} ${
                    starting ? "pointer-events-none" : ""
                  } ${dimmed ? "opacity-50" : ""}`}
                >
                  <div className={`pointer-events-none absolute inset-0 opacity-70 ${accent.wash}`} />

                  <div
                    className={`absolute right-3 top-3 z-20 flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-[10px] font-bold tracking-wider ${accent.number}`}
                  >
                    {number}
                  </div>

                  <div className="relative z-10 mb-3 flex h-[108px] w-full items-center justify-center overflow-hidden rounded-2xl border border-white/80 bg-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <Preview type={display.preview || display.id} icon={display.icon} />
                  </div>

                  <div className="relative z-10 pb-9 pr-1">
                    <h3 className="min-w-0 truncate text-[15px] font-semibold tracking-[-0.01em] text-[#0b172a] transition-colors duration-200 group-hover:text-[#1769e0] sm:text-[16px]">
                      {titleCase(display.name)} Display
                    </h3>

                    <p className="mt-2 line-clamp-2 min-h-[32px] text-[11px] leading-4 text-slate-500 sm:text-[12px]">
                      {info.description || `Start the ${display.name} display mode.`}
                    </p>

                    <div className="mt-2.5 h-[3px] w-10 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full w-full origin-left scale-x-75 rounded-full opacity-50 transition-all duration-300 group-hover:scale-x-100 group-hover:opacity-100 ${accent.line}`}
                      />
                    </div>
                  </div>

                  {/* Arrow: smaller, tucked in the corner so it never covers the text */}
                  <div
                    className={`absolute bottom-3 right-3 z-30 flex h-8 w-8 items-center justify-center rounded-[10px] transition-all duration-200 group-hover:translate-x-0.5 sm:bottom-4 sm:right-4 ${accent.arrow}`}
                  >
                    <ChevronRight className="h-4 w-4" strokeWidth={2.4} />
                  </div>

                  {/* Only the tapped card shows the starting overlay */}
                  {isStarting && (
                    <div className="absolute inset-0 z-50 flex items-center justify-center bg-white/50 backdrop-blur-[1px]">
                      <div className="flex items-center gap-2 rounded-full bg-slate-900/85 px-3 py-1.5 text-[11px] font-semibold text-white">
                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        Starting…
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </section>
        )}

        {!loadingModes && displayModes.length > 0 && (
          <p className="mt-6 text-center text-[11px] text-slate-400">
            Tap a mode to start the display
          </p>
        )}
      </div>

      {/* TOAST */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[10000] flex justify-center px-4"
      >
        {notice && (
          <div className="hub-pop rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
            {notice}
          </div>
        )}
      </div>

      {/* DELETE CONFIRMATION */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-[10001] flex items-end justify-center bg-slate-900/40 p-4 backdrop-blur-[2px] sm:items-center"
          onClick={() => !deleting && setConfirmDelete(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            onClick={(e) => e.stopPropagation()}
            className="hub-pop w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-500">
              <Trash2 className="h-5 w-5" />
            </div>

            <h2 id="delete-title" className="mt-4 text-base font-semibold text-slate-900">
              Delete your account?
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              This permanently removes your account and can't be undone.
            </p>

            {deleteError && (
              <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                {deleteError}
              </p>
            )}

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteAccount}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-70"
              >
                {deleting && (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                )}
                {deleting ? "Deleting…" : "Delete account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

// ============================================================
// EMPTY / ERROR STATE
// ============================================================

function StateCard({ title, message, action }) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center shadow-[0_2px_10px_rgba(15,23,42,0.05)]">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-xl text-slate-400">
        —
      </div>
      <h2 className="mt-4 text-sm font-bold text-slate-800">{title}</h2>
      <p className="mx-auto mt-1 max-w-xs text-xs text-slate-500">{message}</p>
      {action}
    </div>
  );
}

// ============================================================
// PREVIEW (styles live in displayHubPreview.css)
// ============================================================

function Preview({ type, icon }) {
  if (type === "rotate") {
    return (
      <div className="preview-stage">
        <div className="rotate-stage">
          <div className="rotate-card">
            <img src={rotate} alt="" />
          </div>
          <div className="sequence-shadow" />
        </div>
      </div>
    );
  }

  if (type === "sequence") {
    return (
      <div className="preview-stage">
        <div className="sequence-stage">
          <div className="sequence-card sequence-card-1"><img src={sequence1} alt="" /></div>
          <div className="sequence-card sequence-card-2"><img src={sequence2} alt="" /></div>
          <div className="sequence-card sequence-card-3"><img src={sequence3} alt="" /></div>
          <div className="sequence-shadow" />
        </div>
      </div>
    );
  }

  if (type === "remove") {
    return (
      <div className="preview-stage">
        <div className="remove-stage">
          <div className="remove-card remove-card-1"><img src={remove1} alt="" /></div>
          <div className="remove-card remove-card-2"><img src={remove2} alt="" /></div>
          <div className="remove-card remove-card-3"><img src={remove3} alt="" /></div>
          <div className="sequence-shadow" />
        </div>
      </div>
    );
  }

  if (type === "equalizer") {
    return (
      <div className="preview-stage">
        <div className="equalizer-stage">
          <div className="equalizer-card">
            <img src={equalizer} alt="" />
          </div>
          <div className="sequence-shadow" />
        </div>
      </div>
    );
  }

  if (type === "animation") {
    return (
      <div className="person-stage">
        <div className="person-track">
          <div className="person-shadow" />
          <img src={person} alt="" className="person-image" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-3xl shadow-[0_4px_15px_rgba(15,23,42,0.08)]">
      {icon || "📱"}
    </div>
  );
}

// ============================================================
// BACK BUTTON
// ============================================================

function BackButton({ onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="fixed left-4 top-[calc(1rem+env(safe-area-inset-top))] z-[9999] flex items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-4 py-2 text-sm font-semibold text-slate-800 shadow-lg backdrop-blur transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769e0] active:scale-95 disabled:opacity-60"
    >
      <span aria-hidden="true">←</span>
      Back
    </button>
  );
}