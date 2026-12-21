// Engines the mobile app knows how to run. A scanner document picks one of
// these and supplies its `config`. Adding a NEW engine needs an app release;
// adding a new scanner that uses an existing engine does not.
module.exports = {
  ENGINES: [
  "aruco-sequence",
  "aruco-missing",
  "aruco-rotation",
  "aruco-position",
  "aruco-layout",
  "animation",
  "dynamic",
],

  // Tile accent colours the app has styles for.
  ACCENTS: ["blue", "cyan", "violet", "rose", "amber", "emerald"],

  // Animated tile previews bundled in the app. "card" = generic placeholder
  // (or `previewImage` URL when set).
  PREVIEWS: ["card", "rotate", "sequence", "remove", "equalizer", "animation"],
};
