// The scanners that ship in the app, expressed as engine + config.
// Values reproduce the behaviour of the old hard-coded scanners exactly.
// Used by seedScanners.js. The app keeps a copy (src/engines/defaultManifest.js)
// for the demo account and as an offline fallback.

const frames = {
  stableFrames: 5,
  lostFrames: 12,
  detectInterval: 80,
  maxWidth: 960,
};

module.exports = [
  // =========================================================
  // ROTATE
  // =========================================================
  {
    key: "rotate",
    title: "Rotate",
    description: "Control card rotation",
    icon: "RotateCw",
    accent: "blue",
    preview: "rotate",
    order: 1,

    engine: "aruco-rotation",

    config: {
      ...frames,
      markerIds: [1, 2],
      referenceAngle: 45,
      bucketSize: 90,

      message: {
        type: "CARD_ROTATION",
        field: "rotation",
      },

      logScans: true,
    },
  },

  // =========================================================
  // SEQUENCE
  // =========================================================
  {
    key: "sequence",
    title: "Sequence",
    description: "Detect card sequences",
    icon: "ListOrdered",
    accent: "cyan",
    preview: "sequence",
    order: 2,

    engine: "aruco-sequence",

    config: {
      ...frames,
      markerIds: [1, 2, 3],

      message: {
        type: "SEQUENCE",
        field: "sequence",
      },

      logScans: true,
    },
  },

  // =========================================================
  // EQUALIZER
  // =========================================================
  {
    key: "equalizer",
    title: "Equalizer",
    description: "Control equalizer actions",
    icon: "SlidersHorizontal",
    accent: "violet",
    preview: "equalizer",
    order: 3,

    engine: "aruco-position",

    config: {
      ...frames,
      detectInterval: 50,
      markerIds: [1, 2],
      lineY: 0.5,

      aboveValue: "123",
      belowValue: "132",

      showLine: true,

      message: {
        type: "CARD_ROTATION",
        field: "rotation",
      },

      logScans: true,
    },
  },

  // =========================================================
  // REMOVE
  // =========================================================
  {
    key: "remove",
    title: "Remove",
    description: "Remove detected cards",
    icon: "Minus",
    accent: "rose",
    preview: "remove",
    order: 4,

    engine: "aruco-missing",

    config: {
      ...frames,
      markerIds: [1, 2, 3],

      sequenceByMissing: {
        1: "123",
        2: "231",
        3: "321",
      },

      message: {
        type: "SEQUENCE",
        field: "sequence",
      },

      logScans: true,
    },
  },

  // =========================================================
  // ANIMATION
  // =========================================================
  {
    key: "animation",
    title: "Animation",
    description: "Control animated actions",
    icon: "Play",
    accent: "amber",
    preview: "animation",
    order: 5,

    engine: "animation",

    config: {
      markerId: 1,
      logScans: true,
    },
  },

  // =========================================================
  // PUZZLE
  // =========================================================
  {
    key: "puzzle",
    title: "Puzzle",
    description: "Sequence puzzle detection",
    icon: "Puzzle",
    accent: "emerald",
    preview: "card",
    order: 6,

    engine: "aruco-layout",

    config: {
      stableFrames: 8,
      detectInterval: 0,
      maxWidth: 960,

      topId: 1,
      bottomLeftId: 2,
      bottomRightId: 3,

      message: {
        type: "MARKERS_JOINED",
        field: "value",
      },

      successValue: 1,

      logScans: true,
    },
  },

  // =========================================================
  // ERASE
  // =========================================================
  {
    key: "erase",
    title: "Erase",
    description: "Erase cards with the eraser marker",
    icon: "Move",
    accent: "rose",
    preview: "card",
    order: 7,

    engine: "erase",

    config: {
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
  },

     // QUESTIONNAIRE
  // =========================================================
  {
  key: "questionnaire",
  title: "Questions",
  description: "Answer the questions",
  icon: "CircleHelp",
  accent: "violet",
  preview: "card",
  order: 8,

  engine: "dynamic",

  config: {
    screens: [
      {
        id: "questionnaire",
        type: "screen",

        style: {
          width: "100%",
          height: "100dvh",
          minWidth: 0,
          minHeight: 0,
          boxSizing: "border-box",

          background: "#FFFFFF",

          // Safe-area aware padding
          paddingTop: "max(16px, env(safe-area-inset-top))",
          paddingRight: "max(16px, env(safe-area-inset-right))",
          paddingBottom: "max(12px, env(safe-area-inset-bottom))",
          paddingLeft: "max(16px, env(safe-area-inset-left))",

          display: "flex",
          flexDirection: "column",
          alignItems: "center",

          overflow: "hidden",
        },

        children: [
          // =================================================
          // SCROLLABLE CONTENT
          // =================================================
          {
            id: "questionnaire-body",
            type: "column",

            style: {
              flex: "1 1 auto",
              width: "100%",
              maxWidth: "680px",
              minWidth: 0,
              minHeight: 0,

              // Space for top area / Back button
              paddingTop: "clamp(54px, 8vh, 72px)",

              paddingLeft: "clamp(2px, 1vw, 8px)",
              paddingRight: "clamp(2px, 1vw, 8px)",
              paddingBottom: "clamp(8px, 2vh, 16px)",

              boxSizing: "border-box",

              overflowY: "auto",
              overflowX: "hidden",

              WebkitOverflowScrolling: "touch",
              overscrollBehavior: "contain",
            },

            children: [
              // =================================================
              // TITLE
              // =================================================
              {
                id: "questionnaire-title",
                type: "text",
                text: "A Few Quick Questions",

                style: {
                  width: "100%",

                  color: "#111827",

                  fontSize: "clamp(26px, 7vw, 32px)",
                  fontWeight: 800,
                  lineHeight: 1.15,

                  textAlign: "left",

                  margin: 0,

                  flexShrink: 0,
                  maxWidth: "100%",

                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                },
              },

              // =================================================
              // SUBTITLE
              // =================================================
              {
                id: "questionnaire-subtitle",
                type: "text",
                text: "Please select one or more options",

                style: {
                  width: "100%",

                  marginTop: "6px",

                  color: "#6B7280",

                  fontSize: "clamp(14px, 3.8vw, 16px)",
                  fontWeight: 400,
                  lineHeight: 1.4,

                  textAlign: "left",

                  flexShrink: 0,
                  maxWidth: "100%",

                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                },
              },

              // =================================================
              // QUESTION 1
              // =================================================
              {
                id: "q1-heading",
                type: "text",
                text: "1. Which symptom are you experiencing?",

                style: {
                  width: "100%",

                  marginTop: "clamp(24px, 4vh, 32px)",
                  marginBottom: "4px",

                  color: "#111827",

                  fontSize: "clamp(17px, 4.5vw, 20px)",
                  fontWeight: 700,
                  lineHeight: 1.3,

                  textAlign: "left",

                  flexShrink: 0,
                  maxWidth: "100%",

                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                },
              },

              // HEADACHE
              {
                id: "option-headache",
                type: "button",
                text: "Headache",

                selectedKey: "selectedOptions",
                selectedValue: "HEADACHE",

                toggleKey: "selectedOptions",
                toggleValue: "HEADACHE",

                selectedStyle: {
                  color: "#4F46E5",
                  fontWeight: 600,
                },

                style: {
                  width: "100%",
                  minWidth: 0,
                  minHeight: "44px",

                  padding: "6px 4px",

                  boxSizing: "border-box",

                  background: "transparent",
                  border: "none",
                  borderRadius: 0,
                  boxShadow: "none",

                  color: "#374151",

                  fontSize: "clamp(16px, 4.2vw, 18px)",
                  fontWeight: 500,
                  lineHeight: 1.35,

                  textAlign: "left",

                  cursor: "pointer",
                  flexShrink: 0,

                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                },
              },

              // CHEST PAIN
              {
                id: "option-chest-pain",
                type: "button",
                text: "Chest Pain",

                selectedKey: "selectedOptions",
                selectedValue: "CHEST_PAIN",

                toggleKey: "selectedOptions",
                toggleValue: "CHEST_PAIN",

                selectedStyle: {
                  color: "#4F46E5",
                  fontWeight: 600,
                },

                style: {
                  width: "100%",
                  minWidth: 0,
                  minHeight: "44px",

                  padding: "6px 4px",

                  boxSizing: "border-box",

                  background: "transparent",
                  border: "none",
                  borderRadius: 0,
                  boxShadow: "none",

                  color: "#374151",

                  fontSize: "clamp(16px, 4.2vw, 18px)",
                  fontWeight: 500,
                  lineHeight: 1.35,

                  textAlign: "left",

                  cursor: "pointer",
                  flexShrink: 0,

                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                },
              },

              // =================================================
              // QUESTION 2
              // =================================================
              {
                id: "q2-heading",
                type: "text",
                text: "2. How severe is the symptom?",

                style: {
                  width: "100%",

                  marginTop: "clamp(22px, 3.5vh, 30px)",
                  marginBottom: "4px",

                  color: "#111827",

                  fontSize: "clamp(17px, 4.5vw, 20px)",
                  fontWeight: 700,
                  lineHeight: 1.3,

                  textAlign: "left",

                  flexShrink: 0,
                  maxWidth: "100%",

                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                },
              },

              // MILD
              {
                id: "option-mild",
                type: "button",
                text: "Mild",

                selectedKey: "selectedOptions",
                selectedValue: "MILD",

                toggleKey: "selectedOptions",
                toggleValue: "MILD",

                selectedStyle: {
                  color: "#4F46E5",
                  fontWeight: 600,
                },

                style: {
                  width: "100%",
                  minWidth: 0,
                  minHeight: "44px",

                  padding: "6px 4px",

                  boxSizing: "border-box",

                  background: "transparent",
                  border: "none",
                  borderRadius: 0,
                  boxShadow: "none",

                  color: "#374151",

                  fontSize: "clamp(16px, 4.2vw, 18px)",
                  fontWeight: 500,
                  lineHeight: 1.35,

                  textAlign: "left",

                  cursor: "pointer",
                  flexShrink: 0,

                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                },
              },

              // SEVERE
              {
                id: "option-severe",
                type: "button",
                text: "Severe",

                selectedKey: "selectedOptions",
                selectedValue: "SEVERE",

                toggleKey: "selectedOptions",
                toggleValue: "SEVERE",

                selectedStyle: {
                  color: "#4F46E5",
                  fontWeight: 600,
                },

                style: {
                  width: "100%",
                  minWidth: 0,
                  minHeight: "44px",

                  padding: "6px 4px",

                  boxSizing: "border-box",

                  background: "transparent",
                  border: "none",
                  borderRadius: 0,
                  boxShadow: "none",

                  color: "#374151",

                  fontSize: "clamp(16px, 4.2vw, 18px)",
                  fontWeight: 500,
                  lineHeight: 1.35,

                  textAlign: "left",

                  cursor: "pointer",
                  flexShrink: 0,

                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                },
              },

              // =================================================
              // QUESTION 3
              // =================================================
              {
                id: "q3-heading",
                type: "text",
                text: "3. How long have you experienced it?",

                style: {
                  width: "100%",

                  marginTop: "clamp(22px, 3.5vh, 30px)",
                  marginBottom: "4px",

                  color: "#111827",

                  fontSize: "clamp(17px, 4.5vw, 20px)",
                  fontWeight: 700,
                  lineHeight: 1.3,

                  textAlign: "left",

                  flexShrink: 0,
                  maxWidth: "100%",

                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                },
              },

              // LESS THAN ONE DAY
              {
                id: "option-less-than-one-day",
                type: "button",
                text: "Less than 1 day",

                selectedKey: "selectedOptions",
                selectedValue: "LESS_THAN_ONE_DAY",

                toggleKey: "selectedOptions",
                toggleValue: "LESS_THAN_ONE_DAY",

                selectedStyle: {
                  color: "#4F46E5",
                  fontWeight: 600,
                },

                style: {
                  width: "100%",
                  minWidth: 0,
                  minHeight: "44px",

                  padding: "6px 4px",

                  boxSizing: "border-box",

                  background: "transparent",
                  border: "none",
                  borderRadius: 0,
                  boxShadow: "none",

                  color: "#374151",

                  fontSize: "clamp(16px, 4.2vw, 18px)",
                  fontWeight: 500,
                  lineHeight: 1.35,

                  textAlign: "left",

                  cursor: "pointer",
                  flexShrink: 0,

                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                },
              },

              // MORE THAN ONE DAY
              {
                id: "option-more-than-one-day",
                type: "button",
                text: "More than 1 day",

                selectedKey: "selectedOptions",
                selectedValue: "MORE_THAN_ONE_DAY",

                toggleKey: "selectedOptions",
                toggleValue: "MORE_THAN_ONE_DAY",

                selectedStyle: {
                  color: "#4F46E5",
                  fontWeight: 600,
                },

                style: {
                  width: "100%",
                  minWidth: 0,
                  minHeight: "44px",

                  padding: "6px 4px",

                  boxSizing: "border-box",

                  background: "transparent",
                  border: "none",
                  borderRadius: 0,
                  boxShadow: "none",

                  color: "#374151",

                  fontSize: "clamp(16px, 4.2vw, 18px)",
                  fontWeight: 500,
                  lineHeight: 1.35,

                  textAlign: "left",

                  cursor: "pointer",
                  flexShrink: 0,

                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                },
              },
            ],
          },

          // =================================================
          // FOOTER
          // =================================================
          {
            id: "questionnaire-footer",
            type: "text",
            text: "Select one or more options, then show your selection on the Display",

            style: {
              flexShrink: 0,

              width: "100%",
              maxWidth: "680px",

              paddingTop: "6px",

              color: "#9CA3AF",

              fontSize: "clamp(12px, 3vw, 14px)",
              lineHeight: 1.3,

              textAlign: "center",

              overflowWrap: "break-word",
              wordBreak: "break-word",
            },
          },
        ],
      },
    ],

    // =========================================================
    // SCANNER METADATA
    // =========================================================
    minAppVersion: "1.0.0",

    isActive: true,
  },
},
];