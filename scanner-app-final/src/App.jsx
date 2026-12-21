import { useEffect, useRef, useState } from "react";

import {
  ChevronRight,
  LogOut,
  Trash2,
  Menu,
  X,
} from "lucide-react";
import { BonjourPlugin } from "../src/services/bonjour/bonjour";
import {
  clearTokens,
  getRefreshToken,
  getAccessToken,
} from "../src/services/authStorage";
import logo from "../assets/logo.png";
import rotate from "./assets/rotate.png";
import equalizer from "./assets/equalizer.png";
import sequence1 from "./assets/sequence1.png";
import sequence2 from "./assets/sequence2.png";
import sequence3 from "./assets/sequence3.png";
import person from "./assets/person.png";
import remove1 from "./assets/remove1.png";
import remove2 from "./assets/remove2.png";
import remove3 from "./assets/remove3.png";
import ScannerHost from "./engines/ScannerHost";
import { ENGINES } from "./engines/registry";
import { getIcon } from "./engines/icons";
import { useScannerManifest } from "./engines/useScannerManifest";
import DisplayHub from "./display/DisplayHub";

import {
    getDeviceRole,
    DEVICE_ROLE,
} from "./services/device/DeviceRole";

console.log("🔥🔥🔥 COMBINED APP VERSION 001 🔥🔥🔥");

// Each accent now carries a soft tinted "stage" background used behind the
// animated previews, plus a ring colour for keyboard focus.
const ACCENTS = {
  blue: {
    icon: "bg-blue-600",
    iconLight: "bg-blue-50",
    text: "text-blue-600",
    border: "border-blue-100",
    glow: "group-hover:shadow-blue-100/60",
    card: "from-blue-50 to-white",
    stage: "from-blue-50 via-blue-50/40 to-transparent",
    ring: "focus-visible:ring-blue-500/40",
    hoverBorder: "hover:border-blue-200",
  },
  cyan: {
    icon: "bg-cyan-600",
    iconLight: "bg-cyan-50",
    text: "text-cyan-600",
    border: "border-cyan-100",
    glow: "group-hover:shadow-cyan-100/60",
    card: "from-cyan-50 to-white",
    stage: "from-cyan-50 via-cyan-50/40 to-transparent",
    ring: "focus-visible:ring-cyan-500/40",
    hoverBorder: "hover:border-cyan-200",
  },
  violet: {
    icon: "bg-violet-600",
    iconLight: "bg-violet-50",
    text: "text-violet-600",
    border: "border-violet-100",
    glow: "group-hover:shadow-violet-100/60",
    card: "from-violet-50 to-white",
    stage: "from-violet-50 via-violet-50/40 to-transparent",
    ring: "focus-visible:ring-violet-500/40",
    hoverBorder: "hover:border-violet-200",
  },
  rose: {
    icon: "bg-rose-500",
    iconLight: "bg-rose-50",
    text: "text-rose-500",
    border: "border-rose-100",
    glow: "group-hover:shadow-rose-100/60",
    card: "from-rose-50 to-white",
    stage: "from-rose-50 via-rose-50/40 to-transparent",
    ring: "focus-visible:ring-rose-500/40",
    hoverBorder: "hover:border-rose-200",
  },
  amber: {
    icon: "bg-amber-500",
    iconLight: "bg-amber-50",
    text: "text-amber-600",
    border: "border-amber-100",
    glow: "group-hover:shadow-amber-100/60",
    card: "from-amber-50 to-white",
    stage: "from-amber-50 via-amber-50/40 to-transparent",
    ring: "focus-visible:ring-amber-500/40",
    hoverBorder: "hover:border-amber-200",
  },
  emerald: {
    icon: "bg-emerald-600",
    iconLight: "bg-emerald-50",
    text: "text-emerald-600",
    border: "border-emerald-100",
    glow: "group-hover:shadow-emerald-100/60",
    card: "from-emerald-50 to-white",
    stage: "from-emerald-50 via-emerald-50/40 to-transparent",
    ring: "focus-visible:ring-emerald-500/40",
    hoverBorder: "hover:border-emerald-200",
  },
};

// Shared wrapper classes for the animated preview stages
const STAGE_WRAP =
  "relative z-10 flex h-[76px] w-[92px] shrink-0 items-center justify-center rounded-2xl";

function ScannerApp() {
  // `mode` holds the whole scanner entry (key, engine, config, ...) that was tapped
const [mode, setMode] = useState(null);
const [menuOpen, setMenuOpen] = useState(false);

const menuRef = useRef(null);


  // scanner list comes from the backend (cached, with built-in fallback)
  const {
    scanners,
    loading: scannersLoading,
    error: scannersError,
    reload: reloadScanners,
  } = useScannerManifest();


  useEffect(() => {
  if (!menuOpen) return;

  const handleOutsideClick = (event) => {
    if (menuRef.current && !menuRef.current.contains(event.target)) {
      setMenuOpen(false);
    }
  };

  document.addEventListener("mousedown", handleOutsideClick);
  document.addEventListener("touchstart", handleOutsideClick);

  return () => {
    document.removeEventListener("mousedown", handleOutsideClick);
    document.removeEventListener("touchstart", handleOutsideClick);
  };
}, [menuOpen]);

  // =========================================================
  // LOGOUT
  // =========================================================

  const handleLogout = async () => {
    const refreshToken = await getRefreshToken();

    try {
      if (refreshToken) {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/api/auth/logout`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              refreshToken,
            }),
          }
        );

        if (!response.ok) {
          console.error("Logout API failed:", await response.text());
        }
      }
    } catch (error) {
      console.error("Logout API error:", error);
    } finally {
  // Always clear local authentication
  await clearTokens();

  // Return to the normal app entry point.
  // Do not reload while a reset-password deep link is active.
  window.location.href = "/";
}
  };

// =========================================================
// DELETE ACCOUNT
// =========================================================

const handleDeleteAccount = async () => {
  const confirmed = window.confirm(
    "Are you sure you want to permanently delete your account? This action cannot be undone."
  );

  if (!confirmed) return;

  try {
    const accessToken = await getAccessToken();

    if (!accessToken) {
      throw new Error("Authentication session expired.");
    }

    const response = await fetch(
      `${import.meta.env.VITE_API_URL}/api/mr/account`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data?.message || "Failed to delete account.");
    }

    // Account deleted successfully
    await clearTokens();

    // Go back to login screen
    window.location.reload();
  } catch (error) {
    console.error("Delete account error:", error);

    alert(
      error?.message ||
        "Unable to delete your account. Please try again."
    );
  }
};

  // =========================================================
  // BACK FROM MODE
  // =========================================================

  const handleBack = async () => {
    try {
      await BonjourPlugin.stop();
      console.log("Bonjour connection stopped");
    } catch (error) {
      console.error("Failed to stop Bonjour:", error);
    } finally {
      setMode(null);
    }
  };

  const renderMode = (content) => (
    <div className="relative min-h-screen">
      <button
        onClick={handleBack}
        className="fixed left-4 top-[calc(1rem+env(safe-area-inset-top))] z-[9999] flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-4 py-2 text-sm font-semibold text-slate-800 shadow-lg backdrop-blur transition active:scale-95"
      >
        <span aria-hidden="true">←</span>
        Back
      </button>

      {content}
    </div>
  );

  if (mode) {
    // key = scanner key so switching scanners always remounts a fresh engine
    return renderMode(<ScannerHost key={mode.key} scanner={mode} />);
  }

  return (
    <>
      <style>{`
/* =========================================================
   ROTATE CARD ANIMATION

   0° → 90° → 180° → 270° → 360°
   Smooth continuous rotation
========================================================= */

.rotate-stage {
  position: relative;
  width: 82px;
  height: 72px;

  perspective: 500px;
  transform-style: preserve-3d;
}


/* =========================================================
   ROTATE CARD
========================================================= */

.rotate-card {
  position: absolute;

  left: 20px;
  top: 6px;

  width: 42px;
  height: 60px;

  overflow: hidden;

  border-radius: 7px;

  border: 1px solid rgba(255, 255, 255, 0.95);

  background: white;

  box-shadow:
    0 5px 14px rgba(15, 23, 42, 0.18);

  transform-origin: center center;

  will-change: transform;

  backface-visibility: hidden;

  animation:
    rotateCard
    4s
    cubic-bezier(0.45, 0, 0.2, 1)
    infinite;
}


/* =========================================================
   CARD IMAGE
========================================================= */

.rotate-card img {
  width: 100%;
  height: 100%;

  object-fit: cover;

  display: block;
}


/* =========================================================
   0 → 90 → 180 → 270 → 360
========================================================= */

@keyframes rotateCard {

  /* 0° */
  0% {
    transform:
      translate3d(0, 0, 45px)
      rotateZ(0deg);
  }


  /* 90° */
  25% {
    transform:
      translate3d(0, 0, 45px)
      rotateZ(90deg);
  }


  /* 180° */
  50% {
    transform:
      translate3d(0, 0, 45px)
      rotateZ(180deg);
  }


  /* 270° */
  75% {
    transform:
      translate3d(0, 0, 45px)
      rotateZ(270deg);
  }


  /* 360° */
  100% {
    transform:
      translate3d(0, 0, 45px)
      rotateZ(360deg);
  }
}
/* =========================================================
   EQUALIZER CARD ANIMATION

   Card moves:
   DOWN → UP → DOWN → UP → DOWN
   Smooth continuous loop
========================================================= */

.equalizer-stage {
  position: relative;
  width: 82px;
  height: 72px;

  perspective: 500px;
  transform-style: preserve-3d;
}


/* =========================================================
   EQUALIZER CARD
========================================================= */

.equalizer-card {
  position: absolute;

  left: 20px;
  top: 6px;

  width: 42px;
  height: 60px;

  overflow: hidden;

  border-radius: 7px;

  border: 1px solid rgba(255, 255, 255, 0.95);

  background: white;

  box-shadow:
    0 5px 14px rgba(15, 23, 42, 0.18);

  transform-origin: center center;

  will-change: transform;

  backface-visibility: hidden;

  animation:
    equalizerMove
    2.8s
    cubic-bezier(0.45, 0, 0.2, 1)
    infinite;
}


/* =========================================================
   CARD IMAGE
========================================================= */

.equalizer-card img {
  width: 100%;
  height: 100%;

  object-fit: cover;

  display: block;
}


/* =========================================================
   SMOOTH UP / DOWN ANIMATION

   0%   = DOWN
   25%  = UP
   50%  = DOWN
   75%  = UP
   100% = DOWN

   0% and 100% are IDENTICAL
   so there is no hard reset.
========================================================= */

@keyframes equalizerMove {

  /* -------------------------
     DOWN
  ------------------------- */

  0% {
    transform:
      translate3d(0, 0, 45px)
      rotateZ(0deg)
      scale(1);

    z-index: 30;
  }


  /* -------------------------
     MOVE UP
  ------------------------- */

  25% {
    transform:
      translate3d(0, -13px, 45px)
      rotateZ(0deg)
      scale(1);

    z-index: 30;
  }


  /* -------------------------
     BACK DOWN
  ------------------------- */

  50% {
    transform:
      translate3d(0, 0, 45px)
      rotateZ(0deg)
      scale(1);

    z-index: 30;
  }


  /* -------------------------
     UP AGAIN
  ------------------------- */

  75% {
    transform:
      translate3d(0, -13px, 45px)
      rotateZ(0deg)
      scale(1);

    z-index: 30;
  }


  /* -------------------------
     DOWN

     EXACT SAME POSITION AS 0%
  ------------------------- */

  100% {
    transform:
      translate3d(0, 0, 45px)
      rotateZ(0deg)
      scale(1);

    z-index: 30;
  }
}
  /* =========================================================
     SEQUENCE CARD ANIMATION
  ========================================================= */

  .sequence-stage {
    position: relative;
    width: 82px;
    height: 72px;
    perspective: 500px;
    transform-style: preserve-3d;
  }

  .sequence-card {
    position: absolute;
    left: 20px;
    top: 6px;

    width: 42px;
    height: 60px;

    overflow: hidden;
    border-radius: 7px;

    border: 1px solid rgba(255, 255, 255, 0.95);
    background: white;

    box-shadow:
      0 5px 14px rgba(15, 23, 42, 0.18);

    transform-origin: center center;

    will-change:
      transform,
      opacity;

    backface-visibility: hidden;

    animation-duration: 7.5s;

    animation-timing-function:
      cubic-bezier(0.45, 0, 0.2, 1);

    animation-iteration-count: infinite;
  }


  /* =========================================================
     SEQUENCE CARD 1
  ========================================================= */

  .sequence-card-1 {
    animation-name: sequenceShuffle1;
  }

  @keyframes sequenceShuffle1 {

    0%,
    18% {
      transform:
        translate3d(0, 0, 45px)
        rotateZ(0deg)
        rotateY(0deg)
        scale(1);

      z-index: 30;
      opacity: 1;
    }

    30%,
    70% {
      transform:
        translate3d(-17px, 5px, -10px)
        rotateZ(-12deg)
        rotateY(-8deg)
        scale(0.84);

      z-index: 10;
      opacity: 0.92;
    }

    88%,
    100% {
      transform:
        translate3d(0, 0, 45px)
        rotateZ(0deg)
        rotateY(0deg)
        scale(1);

      z-index: 30;
      opacity: 1;
    }
  }


  /* =========================================================
     SEQUENCE CARD 2
  ========================================================= */

  .sequence-card-2 {
    animation-name: sequenceShuffle2;
  }

  @keyframes sequenceShuffle2 {

    0%,
    22% {
      transform:
        translate3d(16px, 5px, -10px)
        rotateZ(12deg)
        rotateY(8deg)
        scale(0.84);

      z-index: 10;
      opacity: 0.92;
    }

    34%,
    52% {
      transform:
        translate3d(0, 0, 45px)
        rotateZ(0deg)
        rotateY(0deg)
        scale(1);

      z-index: 30;
      opacity: 1;
    }

    64%,
    100% {
      transform:
        translate3d(16px, 5px, -10px)
        rotateZ(12deg)
        rotateY(8deg)
        scale(0.84);

      z-index: 10;
      opacity: 0.92;
    }
  }


  /* =========================================================
     SEQUENCE CARD 3
  ========================================================= */

  .sequence-card-3 {
    animation-name: sequenceShuffle3;
  }

  @keyframes sequenceShuffle3 {

    0%,
    48% {
      transform:
        translate3d(-17px, 5px, -10px)
        rotateZ(-12deg)
        rotateY(-8deg)
        scale(0.84);

      z-index: 10;
      opacity: 0.92;
    }

    60%,
    78% {
      transform:
        translate3d(0, 0, 45px)
        rotateZ(0deg)
        rotateY(0deg)
        scale(1);

      z-index: 30;
      opacity: 1;
    }

    90%,
    100% {
      transform:
        translate3d(-17px, 5px, -10px)
        rotateZ(-12deg)
        rotateY(-8deg)
        scale(0.84);

      z-index: 10;
      opacity: 0.92;
    }
  }


  .sequence-card img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }


  /* =========================================================
     REMOVE CARD ANIMATION

     3 cards visible
          ↓
     ONE card gets removed
          ↓
     2 cards visible
          ↓
     RESET to 3 cards
          ↓
     next card gets removed

     Total cycle = 9 seconds
  ========================================================= */

  .remove-stage {
    position: relative;
    width: 82px;
    height: 72px;

    perspective: 500px;
    transform-style: preserve-3d;
  }

  .remove-card {
    position: absolute;

    left: 20px;
    top: 6px;

    width: 42px;
    height: 60px;

    overflow: hidden;

    border-radius: 7px;

    border: 1px solid rgba(255, 255, 255, 0.95);

    background: white;

    box-shadow:
      0 5px 14px rgba(15, 23, 42, 0.18);

    transform-origin: center center;

    will-change:
      transform,
      opacity;

    backface-visibility: hidden;

    animation-duration: 9s;

    animation-timing-function:
      cubic-bezier(0.45, 0, 0.2, 1);

    animation-iteration-count: infinite;
  }


  /* =========================================================
     REMOVE CARD 1

     First:
     3 cards visible

     Then:
     Card 1 slides LEFT and disappears

     Then:
     2 cards remain

     Then:
     RESET
  ========================================================= */

  .remove-card-1 {
    animation-name: removeCard1;
  }

  @keyframes removeCard1 {

    /* -------------------------
       NORMAL 3 CARD STACK
    ------------------------- */

    0%,
    7% {
      transform:
        translate3d(0, 0, 45px)
        rotateZ(0deg)
        rotateY(0deg)
        scale(1);

      z-index: 30;
      opacity: 1;
    }


    /* -------------------------
       START REMOVING
    ------------------------- */

    10% {
      transform:
        translate3d(-12px, 0, 30px)
        rotateZ(-5deg)
        rotateY(-3deg)
        scale(0.98);

      z-index: 30;
      opacity: 1;
    }


    14% {
      transform:
        translate3d(-30px, -1px, 15px)
        rotateZ(-10deg)
        rotateY(-6deg)
        scale(0.93);

      z-index: 30;
      opacity: 1;
    }


    /* -------------------------
       LEAVING STACK
    ------------------------- */

    18% {
      transform:
        translate3d(-48px, -2px, 0)
        rotateZ(-16deg)
        rotateY(-10deg)
        scale(0.86);

      z-index: 30;
      opacity: 0.7;
    }


    /* -------------------------
       GONE
    ------------------------- */

    22%,
    27% {
      transform:
        translate3d(-65px, -4px, -15px)
        rotateZ(-22deg)
        rotateY(-14deg)
        scale(0.75);

      z-index: 1;
      opacity: 0;
    }


    /* -------------------------
       RESET TO 3 CARDS

       This is important:
       card 1 instantly comes back
       before card 2 starts.
    ------------------------- */

    33.33% {
      transform:
        translate3d(0, 0, 45px)
        rotateZ(0deg)
        rotateY(0deg)
        scale(1);

      z-index: 30;
      opacity: 1;
    }


    33.34%,
    100% {
      transform:
        translate3d(0, 0, 45px)
        rotateZ(0deg)
        rotateY(0deg)
        scale(1);

      z-index: 30;
      opacity: 1;
    }
  }


  /* =========================================================
     REMOVE CARD 2

     Card 2 is removed during the second phase.
  ========================================================= */

  .remove-card-2 {
    animation-name: removeCard2;
  }

  @keyframes removeCard2 {

    /* -------------------------
       NORMAL BACK POSITION
    ------------------------- */

    0%,
    33% {
      transform:
        translate3d(16px, 5px, -10px)
        rotateZ(12deg)
        rotateY(8deg)
        scale(0.84);

      z-index: 10;
      opacity: 0.92;
    }


    /* -------------------------
       COME FORWARD
    ------------------------- */

    36% {
      transform:
        translate3d(8px, 2px, 15px)
        rotateZ(6deg)
        rotateY(4deg)
        scale(0.93);

      z-index: 30;
      opacity: 1;
    }


    39% {
      transform:
        translate3d(0, 0, 45px)
        rotateZ(0deg)
        rotateY(0deg)
        scale(1);

      z-index: 30;
      opacity: 1;
    }


    /* -------------------------
       START REMOVING
    ------------------------- */

    43% {
      transform:
        translate3d(16px, 0, 25px)
        rotateZ(6deg)
        rotateY(4deg)
        scale(0.96);

      z-index: 30;
      opacity: 1;
    }


    47% {
      transform:
        translate3d(35px, -1px, 10px)
        rotateZ(12deg)
        rotateY(7deg)
        scale(0.9);

      z-index: 30;
      opacity: 0.75;
    }


    51% {
      transform:
        translate3d(52px, -3px, -5px)
        rotateZ(18deg)
        rotateY(11deg)
        scale(0.82);

      z-index: 30;
      opacity: 0.35;
    }


    /* -------------------------
       GONE
    ------------------------- */

    54%,
    60% {
      transform:
        translate3d(68px, -4px, -15px)
        rotateZ(23deg)
        rotateY(15deg)
        scale(0.74);

      z-index: 1;
      opacity: 0;
    }


    /* -------------------------
       RESET
    ------------------------- */

    66.66% {
      transform:
        translate3d(16px, 5px, -10px)
        rotateZ(12deg)
        rotateY(8deg)
        scale(0.84);

      z-index: 10;
      opacity: 0.92;
    }


    66.67%,
    100% {
      transform:
        translate3d(16px, 5px, -10px)
        rotateZ(12deg)
        rotateY(8deg)
        scale(0.84);

      z-index: 10;
      opacity: 0.92;
    }
  }


  /* =========================================================
     REMOVE CARD 3

     Card 3 is removed during the final phase.
  ========================================================= */

  .remove-card-3 {
    animation-name: removeCard3;
  }

  @keyframes removeCard3 {

    /* -------------------------
       NORMAL BACK POSITION
    ------------------------- */

    0%,
    66% {
      transform:
        translate3d(-17px, 5px, -10px)
        rotateZ(-12deg)
        rotateY(-8deg)
        scale(0.84);

      z-index: 10;
      opacity: 0.92;
    }


    /* -------------------------
       COME FORWARD
    ------------------------- */

    69% {
      transform:
        translate3d(-8px, 2px, 15px)
        rotateZ(-6deg)
        rotateY(-4deg)
        scale(0.93);

      z-index: 30;
      opacity: 1;
    }


    72% {
      transform:
        translate3d(0, 0, 45px)
        rotateZ(0deg)
        rotateY(0deg)
        scale(1);

      z-index: 30;
      opacity: 1;
    }


    /* -------------------------
       START REMOVING
    ------------------------- */

    76% {
      transform:
        translate3d(-16px, 0, 25px)
        rotateZ(-6deg)
        rotateY(-4deg)
        scale(0.96);

      z-index: 30;
      opacity: 1;
    }


    80% {
      transform:
        translate3d(-35px, -1px, 10px)
        rotateZ(-12deg)
        rotateY(-7deg)
        scale(0.9);

      z-index: 30;
      opacity: 0.75;
    }


    84% {
      transform:
        translate3d(-52px, -3px, -5px)
        rotateZ(-18deg)
        rotateY(-11deg)
        scale(0.82);

      z-index: 30;
      opacity: 0.35;
    }


    /* -------------------------
       GONE
    ------------------------- */

    87%,
    94% {
      transform:
        translate3d(-68px, -4px, -15px)
        rotateZ(-23deg)
        rotateY(-15deg)
        scale(0.74);

      z-index: 1;
      opacity: 0;
    }


    /* -------------------------
       RESET FOR NEXT LOOP
    ------------------------- */

    100% {
      transform:
        translate3d(-17px, 5px, -10px)
        rotateZ(-12deg)
        rotateY(-8deg)
        scale(0.84);

      z-index: 10;
      opacity: 0.92;
    }
  }


  /* =========================================================
     CARD STACK SHADOW
  ========================================================= */

  .sequence-shadow {
    position: absolute;

    left: 17px;
    bottom: 1px;

    width: 50px;
    height: 7px;

    border-radius: 999px;

    background:
      rgba(14, 165, 233, 0.16);

    filter: blur(7px);

    pointer-events: none;
  }


  /* =========================================================
     ANIMATION PERSON AREA
  ========================================================= */

  .person-stage {
  position: absolute;

  /* Start after the text area */
  left: 58%;

  /* Keep clear space for the arrow */
  right: 42px;

  top: 6px;
  bottom: 6px;

  overflow: hidden;

  pointer-events: none;

  z-index: 5;
}


  .person-track {
    position: absolute;

    inset: 0;

    width: 100%;
    height: 100%;

    overflow: hidden;
  }


  /* =========================================================
     PERSON
  ========================================================= */

  .person-image {
    position: absolute;

    left: 0;

    top: 50%;

    width: 40px;
    height: 58px;

    object-fit: contain;

    transform:
      translateY(-50%)
      scaleX(1);

    transform-origin: center center;

    will-change:
      left,
      transform;

    z-index: 10;

    animation:
      personWalk
      4.5s
      cubic-bezier(0.45, 0, 0.2, 1)
      infinite;
  }


  /* =========================================================
     PERSON WALK + HORIZONTAL MIRROR
  ========================================================= */

  @keyframes personWalk {

    /* START LEFT → FACING RIGHT */

    0% {
      left: 0;

      transform:
        translateY(-50%)
        scaleX(1);

      opacity: 1;
    }


    8% {
      left: 0;

      transform:
        translateY(-50%)
        scaleX(1);

      opacity: 1;
    }


    /* WALK RIGHT */

    48% {
      left: calc(100% - 40px);

      transform:
        translateY(-50%)
        scaleX(1);

      opacity: 1;
    }


    /* PAUSE RIGHT */

    60% {
      left: calc(100% - 40px);

      transform:
        translateY(-50%)
        scaleX(1);

      opacity: 1;
    }


    /* MIRROR HORIZONTALLY */

    61% {
      left: calc(100% - 40px);

      transform:
        translateY(-50%)
        scaleX(-1);

      opacity: 1;
    }


    /* WALK LEFT */

    92% {
      left: 0;

      transform:
        translateY(-50%)
        scaleX(-1);

      opacity: 1;
    }


    /* PAUSE LEFT */

    98% {
      left: 0;

      transform:
        translateY(-50%)
        scaleX(-1);

      opacity: 1;
    }


    /* FLIP BACK */

    100% {
      left: 0;

      transform:
        translateY(-50%)
        scaleX(1);

      opacity: 1;
    }
  }


  /* =========================================================
     PERSON GROUND SHADOW
  ========================================================= */

  .person-shadow {
    position: absolute;

    left: 0;
    bottom: 5px;

    width: 36px;
    height: 5px;

    border-radius: 999px;

    background:
      rgba(15, 23, 42, 0.12);

    filter: blur(4px);

    pointer-events: none;

    animation:
      personShadow
      4.5s
      cubic-bezier(0.45, 0, 0.2, 1)
      infinite;
  }


  @keyframes personShadow {

    0% {
      left: 0;
      opacity: 0.65;
    }

    48% {
      left: calc(100% - 36px);
      opacity: 0.65;
    }

    60% {
      left: calc(100% - 36px);
      opacity: 0.65;
    }

    92% {
      left: 0;
      opacity: 0.65;
    }

    100% {
      left: 0;
      opacity: 0.65;
    }
  }


  /* =========================================================
     ACCESSIBILITY
  ========================================================= */

  @media (prefers-reduced-motion: reduce) {

    .rotate-card,
    .equalizer-card,
    .sequence-card,
    .remove-card,
    .person-image,
    .person-shadow {
      animation: none !important;
    }


    /* Sequence */

    .sequence-card-1 {
      transform:
        translate3d(0, 0, 45px)
        rotateZ(0deg)
        scale(1);

      z-index: 30;
    }


    .sequence-card-2 {
      transform:
        translate3d(-16px, 5px, -10px)
        rotateZ(-12deg)
        scale(0.84);

      z-index: 10;
    }


    .sequence-card-3 {
      transform:
        translate3d(16px, 5px, -10px)
        rotateZ(12deg)
        scale(0.84);

      z-index: 10;
    }


    /* Remove */

    .remove-card-1 {
      transform:
        translate3d(0, 0, 45px)
        rotateZ(0deg)
        scale(1);

      z-index: 30;
      opacity: 1;
    }


    .remove-card-2 {
      transform:
        translate3d(16px, 5px, -10px)
        rotateZ(12deg)
        scale(0.84);

      z-index: 10;
      opacity: 0.92;
    }


    .remove-card-3 {
      transform:
        translate3d(-17px, 5px, -10px)
        rotateZ(-12deg)
        scale(0.84);

      z-index: 10;
      opacity: 0.92;
    }


    /* Person */

    .person-image {
      left: 0;

      transform:
        translateY(-50%)
        scaleX(1);
    }


    .person-shadow {
      left: 0;
    }
  }

`}</style>


      {/* =========================================================
          MAIN PAGE
      ========================================================= */}

      <main className="relative h-[100dvh] w-full overflow-y-auto overscroll-y-contain bg-[#f4f7fb] text-[#0b172a]">

        {/* Soft decorative background glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-[#1769e0]/10 via-[#1769e0]/[0.03] to-transparent"
        />

        {/* =====================================================
            ACCOUNT MENU BUTTON (TOP-RIGHT CORNER)
        ===================================================== */}

<div
  ref={menuRef}
  className="fixed right-4 top-[calc(0.5rem+env(safe-area-inset-top))] z-[10001]"
>
  {/* Hamburger button */}
  <button
    type="button"
    onClick={() => setMenuOpen((prev) => !prev)}
    aria-label={menuOpen ? "Close account menu" : "Open account menu"}
    className="
      flex h-11 w-11 items-center justify-center rounded-full
      border border-slate-200 bg-white/95 text-slate-700
      shadow-[0_4px_14px_rgba(15,23,42,0.10)]
      backdrop-blur transition
      hover:bg-slate-50
      active:scale-95
    "
  >
    {menuOpen ? (
      <X size={20} strokeWidth={2} />
    ) : (
      <Menu size={20} strokeWidth={2} />
    )}
  </button>

  {/* Dropdown menu */}
  {menuOpen && (
    <div
      className="
        absolute right-0 mt-2 w-52 overflow-hidden rounded-2xl
        border border-slate-200 bg-white
        shadow-[0_12px_35px_rgba(15,23,42,0.15)]
      "
    >
      {/* Logout */}
      <button
        type="button"
        onClick={() => {
          setMenuOpen(false);
          handleLogout();
        }}
        className="
          flex w-full items-center gap-3 px-4 py-3
          text-left text-sm font-medium text-slate-700
          transition hover:bg-slate-50 active:bg-slate-100
        "
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
          <LogOut size={17} />
        </span>

        <span>Logout</span>
      </button>

      <div className="mx-4 border-t border-slate-100" />

      {/* Delete Account */}
      <button
        type="button"
        onClick={() => {
          setMenuOpen(false);
          handleDeleteAccount();
        }}
        className="
          flex w-full items-center gap-3 px-4 py-3
          text-left text-sm font-medium text-red-600
          transition hover:bg-red-50 active:bg-red-100
        "
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
          <Trash2 size={17} />
        </span>

        <span>Delete account</span>
      </button>
    </div>
  )}
</div>


        {/* =====================================================
            ACCOUNT DROPDOWN
        ===================================================== */}


        {/* =====================================================
            CONTENT CONTAINER
        ===================================================== */}

        <div
          className="
            relative
            mx-auto
            flex
            min-h-[100dvh]
            w-full
            max-w-2xl
            flex-col
            px-4
            pt-[calc(4rem+env(safe-area-inset-top))]
            pb-[calc(1.5rem+env(safe-area-inset-bottom))]
            sm:px-6
            sm:py-8
          "
        >

          {/* =====================================================
              HEADER
          ===================================================== */}

<header className="mb-6">
  <div className="flex items-center justify-center">
    <div className="-mt-20 m-0 flex flex-col items-center p-0">
      <img
        src={logo}
        alt="Logo"
        className="block m-0 p-0 w-50 h-50"
      />

      <div className="-mt-5 flex items-center gap-3">
        <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#1769e0]/50" />

        <p className="pl-[0.4em] text-[12px] font-semibold uppercase leading-none tracking-[0.4em] text-[#172d5e]">
          Scanner
        </p>

        <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#1769e0]/50" />
      </div>
    </div>
  </div>
</header>


          {/* =====================================================
              SECTION TITLE
          ===================================================== */}

          <div className="mb-2 flex items-center justify-between">

  <h2 className="text-[19px] font-semibold leading-none tracking-[-0.01em] text-[#0b172a]">
    Choose mode
  </h2>

  <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold leading-none text-slate-500 shadow-sm ring-1 ring-slate-200">
    {scanners.length} modes
  </span>

</div>


          {/* =====================================================
              MODE LIST
          ===================================================== */}

          <section className="flex flex-col gap-3">

            {scannersLoading && scanners.length === 0 && (
  <p className="py-10 text-center text-sm text-slate-400">
    Loading scanners...
  </p>
)}

{!scannersLoading && scannersError && scanners.length === 0 && (
  <div className="py-10 text-center">
    <p className="text-sm text-slate-500">
      {scannersError}
    </p>

    <button
      type="button"
      onClick={reloadScanners}
      className="mt-3 rounded-full bg-[#1769e0] px-4 py-2 text-sm font-semibold text-white active:scale-95"
    >
      Retry
    </button>
  </div>
)}



            {scanners.map((item, index) => {

              const Icon = getIcon(item.icon);
              const accent = ACCENTS[item.accent] || ACCENTS.blue;

            // Not usable: switched off for this division, or the scanner needs a
            // newer app (higher minAppVersion, or an engine this app doesn't have)
            const needsUpdate = item.updateRequired === true || !ENGINES[item.engine];
            const isEnabled = item.enabled === true && !needsUpdate;

return (
  <button
    key={item.key}
    type="button"
    disabled={!isEnabled}
    onClick={() => {
      if (isEnabled) {
        setMode(item);
      }
    }}
                  className={`
                    group
                    relative
                    flex
                    min-h-[108px]
                    w-full
                    items-center
                    gap-3
                    overflow-hidden
                    rounded-2xl
                    border
                    border-slate-200/80
                    bg-white
                    px-3.5
                    py-3
                    text-left
                    shadow-[0_2px_10px_rgba(15,23,42,0.05)]
                    transition-all
                    duration-200
                    hover:-translate-y-0.5
                    hover:shadow-[0_12px_28px_rgba(15,23,42,0.10)]
                    active:scale-[0.99]
                    focus:outline-none
                    focus-visible:ring-2
                    ${accent.ring}
                    ${accent.hoverBorder}
                    ${accent.glow}
                  `}
                >

                  {/* Tinted wash on the right side */}
                  <div
                    aria-hidden="true"
                    className={`
                      pointer-events-none
                      absolute
                      inset-y-0
                      right-0
                      w-3/5
                      bg-gradient-to-l
                      ${accent.stage}
                    `}
                  />

                  {/* Left accent */}
                  <div
                    className={`
                      absolute
                      left-0
                      top-0
                      h-full
                      w-1
                      ${accent.icon}
                      opacity-30
                      transition-opacity
                      group-hover:opacity-100
                    `}
                  />


                  {/* =================================================
                      LEFT SIDE — MODE INFO
                  ================================================= */}

                  <div className="relative z-10 flex min-w-0 flex-1 items-center gap-3">

  <div className="min-w-0 flex-1">

    {/* Number + title */}
    <div className="flex items-start gap-2">



      <h3
        className="
          min-w-0
          break-words
          text-[16px]
          font-semibold
          leading-5
          tracking-[-0.01em]
          text-[#0b172a]
          transition-colors
          duration-200
          group-hover:text-[#1769e0]
        "
      >
        {item.title}
      </h3>

    </div>

    {/* Description */}
    <p className="mt-1 text-[12px] leading-4 text-slate-500">
      {item.description}
    </p>

    {/* Accent line */}
    <div className="mt-2.5 h-[3px] w-10 overflow-hidden rounded-full bg-slate-100">
      <div
        className={`
          h-full
          w-full
          origin-left
          scale-x-75
          rounded-full
          ${accent.icon}
          opacity-50
          transition-all
          duration-300
          group-hover:scale-x-100
          group-hover:opacity-100
        `}
      />
    </div>

  </div>

</div>

                  {/* =================================================
                      PREVIEW (animated per mode)
                  ================================================= */}

                  {item.preview === "rotate" ? (

                    <div className={STAGE_WRAP}>

                      <div className="rotate-stage">

                        <div className="rotate-card">
                          <img
                            src={rotate}
                            alt="Rotate card"
                          />
                        </div>

                        <div className="sequence-shadow" />

                      </div>

                    </div>

                  ) : item.preview === "sequence" ? (

                    <div className={STAGE_WRAP}>
                      <div className="sequence-stage">

                        <div className="sequence-card sequence-card-1">
                          <img
                            src={sequence1}
                            alt="Sequence card 1"
                          />
                        </div>

                        <div className="sequence-card sequence-card-2">
                          <img
                            src={sequence2}
                            alt="Sequence card 2"
                          />
                        </div>

                        <div className="sequence-card sequence-card-3">
                          <img
                            src={sequence3}
                            alt="Sequence card 3"
                          />
                        </div>

                        <div className="sequence-shadow" />

                      </div>
                    </div>

                  ) : item.preview === "remove" ? (

                    <div className={STAGE_WRAP}>

                      <div className="remove-stage">

                        <div className="remove-card remove-card-1">
                          <img
                            src={remove1}
                            alt="Remove card 1"
                          />
                        </div>

                        <div className="remove-card remove-card-2">
                          <img
                            src={remove2}
                            alt="Remove card 2"
                          />
                        </div>

                        <div className="remove-card remove-card-3">
                          <img
                            src={remove3}
                            alt="Remove card 3"
                          />
                        </div>

                        <div className="sequence-shadow" />

                      </div>

                    </div>

                  ) : item.preview === "equalizer" ? (

                    <div className={STAGE_WRAP}>

                      <div className="equalizer-stage">

                        <div className="equalizer-card">
                          <img
                            src={equalizer}
                            alt="Equalizer card"
                          />
                        </div>

                        <div className="sequence-shadow" />

                      </div>

                    </div>

                  ) : item.preview === "animation" ? (

                    /* =================================================
                       ANIMATION PERSON
                    ================================================= */

                    <div className="person-stage">

                      <div className="person-track">

                        <div className="person-shadow" />

                        <img
                          src={person}
                          alt=""
                          className="person-image"
                        />

                      </div>

                    </div>

                  ) : (

                    /* =================================================
                       NORMAL CARD PLACEHOLDER
                    ================================================= */

                    <>

                      {/* Desktop */}
                      <div
                        className={`
                          relative
                          z-10
                          hidden
                          h-[78px]
                          w-[72px]
                          shrink-0
                          overflow-hidden
                          rounded-xl
                          border
                          sm:block
                          ${accent.border}
                          bg-gradient-to-br
                          ${accent.card}
                        `}
                      >

                        <div className="absolute inset-[7px] rounded-lg border border-white bg-white shadow-[0_3px_10px_rgba(15,23,42,0.10)]">

                          {item.previewImage ? (

                            <img
                              src={item.previewImage}
                              alt={`${item.title} card`}
                              className="h-full w-full rounded-lg object-cover"
                            />

                          ) : (

                            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5">

                              <div
                                className={`
                                  flex
                                  h-7
                                  w-7
                                  items-center
                                  justify-center
                                  rounded-lg
                                  ${accent.iconLight}
                                  ${accent.text}
                                `}
                              >
                                <Icon
                                  className="h-4 w-4"
                                  strokeWidth={1.8}
                                />
                              </div>

                              <span className="text-[7px] font-semibold uppercase tracking-wider text-slate-300">
                                Card
                              </span>

                            </div>

                          )}

                        </div>

                      </div>


                      {/* Mobile */}
                      <div
                        className={`
                          relative
                          z-10
                          flex
                          h-[76px]
                          w-[92px]
                          shrink-0
                          items-center
                          justify-center
                          rounded-lg
                          border
                          sm:hidden
                          ${accent.border}
                          bg-gradient-to-br
                          ${accent.card}
                        `}
                      >

                        <div className="flex h-14 w-10 items-center justify-center rounded-md bg-white shadow-sm">

                          <Icon
                            className={`h-3.5 w-3.5 ${accent.text}`}
                            strokeWidth={1.8}
                          />

                        </div>

                      </div>

                    </>

                  )}


                  {/* =================================================
                      ARROW
                  ================================================= */}

                  <div
                    className="
                      relative
                      z-20
                      flex
                      h-8
                      w-8
                      shrink-0
                      items-center
                      justify-center
                      rounded-full
                      border
                      border-slate-200
                      bg-white
                      text-slate-400
                      shadow-sm
                      transition-all
                      duration-200
                      group-hover:translate-x-0.5
                      group-hover:border-blue-200
                      group-hover:bg-[#1769e0]
                      group-hover:text-white
                    "
                  >
                    <ChevronRight className="h-4 w-4" />
                  </div>
                    {!isEnabled && (
  <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-200/70 backdrop-grayscale">
    <span className="rounded-full bg-slate-700/80 px-3 py-1 text-xs font-semibold text-white">
      {needsUpdate ? "Update required" : "Unavailable"}
    </span>
  </div>
)}
                </button>
              );
            })}

          </section>

          {/* =====================================================
              FOOTER HINT
          ===================================================== */}

          <p className="mt-6 text-center text-[11px] text-slate-400">
            Tap a mode to start scanning
          </p>

        </div>

      </main>
    </>
  );
}


export default function App() {
    const [deviceRole, setDeviceRole] = useState(null);

    useEffect(() => {
        console.log("🔥 Detecting device role...");

        getDeviceRole()
            .then((role) => {
                console.log("🔥 FINAL DEVICE ROLE:", role);
                setDeviceRole(role);
            })
            .catch((error) => {
                console.error(
                    "❌ Device role detection failed:",
                    error
                );

                // Safe fallback
                setDeviceRole(DEVICE_ROLE.SCANNER);
            });
    }, []);

    if (!deviceRole) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <div>Detecting device...</div>
            </div>
        );
    }

    if (deviceRole === DEVICE_ROLE.DISPLAY) {
        return <DisplayHub />;
    }

    return <ScannerApp />;
}