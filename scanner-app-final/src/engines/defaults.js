/* =========================================================
   ENGINE DEFAULTS
   ---------------------------------------------------------
   Whatever the backend sends in `scanner.config` is merged
   over these, so a scanner document only needs the values
   that differ. The defaults reproduce the original
   hard-coded scanners.
========================================================= */

const frames = {
  stableFrames: 5,
  lostFrames: 12,
  detectInterval: 80,
  maxWidth: 960,
  tickMs: 500,
  logScans: true,
};

export const ENGINE_DEFAULTS = {
  "aruco-sequence": {
    ...frames,
    markerIds: [1, 2, 3],
    message: { type: "SEQUENCE", field: "sequence" },
  },
  "aruco-missing": {
    ...frames,
    markerIds: [1, 2, 3],
    sequenceByMissing: { 1: "123", 2: "231", 3: "321" },
    message: { type: "SEQUENCE", field: "sequence" },
  },
  "aruco-rotation": {
    ...frames,
    markerIds: [1, 2],
    referenceAngle: 45,
    bucketSize: 90,
    message: { type: "CARD_ROTATION", field: "rotation" },
  },
  "aruco-position": {
    ...frames,
    detectInterval: 50,
    markerIds: [1, 2],
    lineY: 0.5,
    aboveValue: "123",
    belowValue: "132",
    showLine: true,
    message: { type: "CARD_ROTATION", field: "rotation" },
  },
  "aruco-layout": {
    ...frames,
    stableFrames: 8,
    detectInterval: 0,
    topId: 1,
    bottomLeftId: 2,
    bottomRightId: 3,
    message: { type: "MARKERS_JOINED", field: "value" },
    successValue: 1,
  },
  animation: {
    markerId: 1,
    logScans: true,
  },


  erase: {
    markerId: 1,
    searchWidth: 512,
    roiFactor: 3.0,
    roiMinSrc: 160,
    roiMaxSrc: 576,
    roiCanvas: 256,
    minCutoff: 6.0,
    beta: 60,
    dCutoff: 8.0,
    leadMs: 0,
    maxLead: 0,
    lostMs: 400,
    sendEpsilon: 0.0003,
    activeXMin: 0,
    activeXMax: 1,
    activeYMin: 0,
    activeYMax: 1,
    brushFactor: 1.0,
    brushMin: 0.03,
    brushMax: 0.15,
    debug: true,
    logScans: false,
    tickMs: 500,
  },


  questionnaire: {
  ui: {
    background: "#0f172a",
    textColor: "#ffffff",
    primaryColor: "#8b5cf6",

    question: {
      fontSize: 32,
      fontWeight: 700,
      color: "#ffffff",
    },

    option: {
      background: "#1e293b",
      color: "#ffffff",
      borderColor: "#334155",

      selectedBackground: "#7c3aed",
      selectedColor: "#ffffff",

      borderRadius: 16,
      padding: 20,
      fontSize: 18,
      fontWeight: 500,
    },

    progress: {
      enabled: true,
      color: "#8b5cf6",
      background: "#334155",
      height: 8,
    },
  },
},
};

export function withDefaults(engine, config) {
  return { ...(ENGINE_DEFAULTS[engine] || {}), ...(config || {}) };
}
