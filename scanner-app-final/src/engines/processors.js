/* =========================================================
   PROCESSORS  (pure logic, no React, no camera)
   ---------------------------------------------------------
   Each factory takes a merged config and returns
       process(markers, { w, h }) -> result

   `markers` is the js-aruco2 output: [{ id, corners }].
   result:
       fire    value to send, only on the frame it should fire
       status  (layout only) { status, text } for the banner
       skip    true = this frame changes no state

   The detection maths is copied 1:1 from the original
   scanners; only the constants now come from config.
========================================================= */

const centre = (c) => ({
  x: (c[0].x + c[1].x + c[2].x + c[3].x) / 4,
  y: (c[0].y + c[1].y + c[2].y + c[3].y) / 4,
});

/** First occurrence of every wanted id -> Map(id -> { x, y, c }) */
function collect(markers, ids) {
  const found = new Map();
  for (const m of markers) {
    if (!ids.includes(m.id) || found.has(m.id)) continue;
    if (!m.corners || m.corners.length !== 4) continue;
    found.set(m.id, { ...centre(m.corners), c: m.corners });
  }
  return found;
}

/**
 * Shared "same value for N frames, then fire once until the markers
 * were gone for M frames" state machine (sequence / missing / rotation).
 *   value ""  -> markers lost this frame
 */
function createTrigger({ stableFrames, lostFrames }) {
  let last = "";
  let stable = 0;
  let lost = 0;
  let triggered = "";

  return (value) => {
    if (!value) {
      stable = 0;
      last = "";
      if (++lost >= lostFrames) triggered = "";
      return null;
    }
    lost = 0;
    if (value === last) stable++;
    else {
      last = value;
      stable = 1;
    }
    if (stable >= stableFrames && value !== triggered) {
      triggered = value;
      return value;
    }
    return null;
  };
}

/* ---------- aruco-sequence: order of markers left -> right ---------- */
function sequence(cfg) {
  const trigger = createTrigger(cfg);

  return (markers) => {
    const found = collect(markers, cfg.markerIds);

    // average direction of the markers' top edge = "left -> right" of the card
    let ax = 0;
    let ay = 0;
    for (const { c } of found.values()) {
      const dx = c[1].x - c[0].x;
      const dy = c[1].y - c[0].y;
      const len = Math.hypot(dx, dy) || 1;
      ax += dx / len;
      ay += dy / len;
    }

    const seq =
      found.size === cfg.markerIds.length
        ? [...found.entries()]
            .sort((a, b) => a[1].x * ax + a[1].y * ay - (b[1].x * ax + b[1].y * ay))
            .map(([id]) => id)
            .join("")
        : "";

    return { fire: trigger(seq) };
  };
}

/* ---------- aruco-missing: all but one marker visible ---------- */
function missing(cfg) {
  const trigger = createTrigger(cfg);
  const required = cfg.markerIds.length - 1;

  return (markers) => {
    const found = collect(markers, cfg.markerIds);

    if (found.size !== required) return { fire: trigger("") };

    const missingId = cfg.markerIds.find((id) => !found.has(id));
    const seq = cfg.sequenceByMissing?.[missingId];
    if (missingId === undefined || !seq) return { skip: true };

    return { fire: trigger(seq) };
  };
}

/* ---------- aruco-rotation: angle marker[0] -> marker[1] ---------- */
function rotation(cfg) {
  const trigger = createTrigger(cfg);
  const [id1, id2] = cfg.markerIds;

  return (markers) => {
    const found = collect(markers, cfg.markerIds);
    let state = "";

    if (found.size === cfg.markerIds.length) {
      const p1 = found.get(id1);
      const p2 = found.get(id2);
      if (p1 && p2) {
        const rawDeg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
        const rot = (((rawDeg - cfg.referenceAngle) % 360) + 360) % 360;
        const bucket = (Math.round(rot / cfg.bucketSize) * cfg.bucketSize) % 360;
        state = String(bucket);
      }
    }
    return { fire: trigger(state) };
  };
}

/* ---------- aruco-position: above / below a horizontal line ---------- */
function position(cfg) {
  let lastPos = null;
  let lost = 0;

  return (markers, { h }) => {
    const found = collect(markers, cfg.markerIds);

    if (found.size !== cfg.markerIds.length) {
      if (++lost >= cfg.lostFrames) lastPos = null;
      return {};
    }
    lost = 0;

    const ys = [...found.values()].map((p) => p.y);
    const norm = ys.reduce((a, b) => a + b, 0) / ys.length / h; // 0 = top
    const pos = norm < cfg.lineY ? 1 : -1;

    if (pos === lastPos) return {};
    lastPos = pos;
    return { fire: pos === 1 ? cfg.aboveValue : cfg.belowValue };
  };
}

/* ---------- aruco-layout: top / bottom-left / bottom-right ---------- */
function layout(cfg) {
  const { topId, bottomLeftId, bottomRightId } = cfg;
  const ids = [topId, bottomLeftId, bottomRightId];
  let stable = 0;
  let sentOnce = false;

  const check = (f) => {
    const top = f.get(topId);
    const bl = f.get(bottomLeftId);
    const br = f.get(bottomRightId);

    const miss = ids.filter((id) => !f.has(id));
    if (miss.length)
      return { status: "waiting", text: `Show all 3 pieces (missing: ${miss.join(", ")})` };

    if (top.y > bl.y && top.y > br.y)
      return { status: "error", text: `Wrong: piece ${topId} is at the bottom - it must be on top` };
    if (!(top.y < bl.y && top.y < br.y))
      return {
        status: "error",
        text: `Wrong: piece ${topId} must be above both piece ${bottomLeftId} and piece ${bottomRightId}`,
      };
    if (!(bl.x < br.x))
      return {
        status: "error",
        text: `Wrong order: piece ${bottomLeftId} must be left, piece ${bottomRightId} right`,
      };
    return { status: "ok", text: "Joined correctly" };
  };

  return (markers) => {
    const status = check(collect(markers, ids));
    let fire = null;

    if (status.status === "ok") {
      stable++;
      if (stable >= cfg.stableFrames && !sentOnce) {
        sentOnce = true;
        fire = cfg.successValue;
      }
    } else {
      stable = 0;
      sentOnce = false;
    }
    return { fire, status: { ...status, sent: sentOnce } };
  };
}

export const PROCESSORS = {
  "aruco-sequence": sequence,
  "aruco-missing": missing,
  "aruco-rotation": rotation,
  "aruco-position": position,
  "aruco-layout": layout,
};
