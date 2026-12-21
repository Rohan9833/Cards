import {
  FilesetResolver,
  HandLandmarker,
} from "@mediapipe/tasks-vision";

let handLandmarker = null;
console.log("[HAND] FingerDetection.js FILE LOADED");

export async function initializeFingerDetection() {
  console.log("[HAND] Initialization started");

  try {
    if (handLandmarker) {
      console.log("[HAND] Already initialized");
      return handLandmarker;
    }

    console.log("[HAND] Loading MediaPipe WASM");

    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
    );

    console.log("[HAND] WASM loaded");

    handLandmarker = await HandLandmarker.createFromOptions(
      vision,
      {
        baseOptions: {
          modelAssetPath: "/models/hand_landmarker.task",
          delegate: "CPU",
        },
        runningMode: "VIDEO",
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      }
    );

    console.log("[HAND] Model initialized successfully");

    return handLandmarker;
  } catch (error) {
    console.error("[HAND] Initialization failed:", error);
    throw error;
  }
}
export function detectFingers(video) {
  console.log("[HAND] Detection called");

  if (!handLandmarker) {
    console.error("[HAND] Model is NOT initialized");

    return {
      fingerDetected: false,
      fingerCount: 0,
      hands: [],
    };
  }

  console.log("[HAND] Model initialized");
  console.log("[HAND] Video:", video.videoWidth, video.videoHeight);
  console.log("[HAND] Ready state:", video.readyState);

  try {
    const result = handLandmarker.detectForVideo(
      video,
      performance.now()
    );

    const hands = result.landmarks || [];

    console.log("[HAND] Detected hands:", hands.length);

    return {
      fingerDetected: hands.length > 0,
      fingerCount: hands.length,
      hands,
    };
  } catch (error) {
    console.error("[HAND] Detection failed:", error);

    return {
      fingerDetected: false,
      fingerCount: 0,
      hands: [],
    };
  }
}

export function closeFingerDetection() {
  if (handLandmarker) {
    console.log("[FingerDetection] Closing detector");

    handLandmarker.close();
    handLandmarker = null;
  }
}