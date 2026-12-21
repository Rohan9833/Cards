import { useEffect, useRef, useState } from "react";

/**
 * Camera + js-aruco2 loop shared by every ARUCO engine.
 *
 * onFrame(markers, { w, h }) is called at most every `detectInterval` ms
 * with the detected markers. The frame is also drawn to canvasRef.
 */
export function useArucoCamera({ detectInterval, maxWidth, onFrame }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [error, setError] = useState("");

  // always call the latest onFrame without restarting the camera
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;

  useEffect(() => {
    if (!window.AR) {
      setError("js-aruco2 not loaded. Check the <script> tags in index.html.");
      return;
    }

    const detector = new window.AR.Detector({ dictionaryName: "ARUCO" });
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    let raf;
    let stream;
    let last = 0;
    let cancelled = false;

    const loop = (t) => {
      if (cancelled) return;
      raf = requestAnimationFrame(loop);

      if (t - last < detectInterval) return;
      if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
      last = t;

      const scale = Math.min(1, maxWidth / video.videoWidth);
      const w = Math.round(video.videoWidth * scale);
      const h = Math.round(video.videoHeight * scale);

      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      ctx.drawImage(video, 0, 0, w, h);
      const markers = detector.detect(ctx.getImageData(0, 0, w, h));
      onFrameRef.current?.(markers, { w, h });
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 } },
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        video.srcObject = stream;
        await video.play();
        raf = requestAnimationFrame(loop);
      } catch (e) {
        setError("Camera unavailable: " + e.message + " (camera needs https or localhost)");
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [detectInterval, maxWidth]);

  return { videoRef, canvasRef, error };
}
