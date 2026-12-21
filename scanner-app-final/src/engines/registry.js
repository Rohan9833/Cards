import ArucoScanner from "./ArucoScanner";
import AnimationScanner from "./animation/AnimationScanner";
import EraserScanner from "./erase/EraserScanner";

import DynamicScanner from "./dynamic/DynamicScanner";

/**
 * engine name (scanner.engine from the backend) -> React component.
 * Adding a NEW engine = add it here + ship an app release.
 * A scanner whose engine is not listed shows "update required".
 */
export const ENGINES = {
  "aruco-sequence": ArucoScanner,
  "aruco-missing": ArucoScanner,
  "aruco-rotation": ArucoScanner,
  "aruco-position": ArucoScanner,
  "aruco-layout": ArucoScanner,

  animation: AnimationScanner,
  erase: EraserScanner,
  dynamic: DynamicScanner,
};