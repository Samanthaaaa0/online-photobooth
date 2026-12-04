// handGestures.ts
// One gesture only: POINT (index finger out, other fingers folded) = draw.
//
// There is deliberately no pinch / palm / peace gesture any more: pinch used to "move the
// drawing" and kept firing by accident while drawing, so it was removed. Fewer gestures =
// nothing to trigger by mistake.

export type Pose = "none" | "point";

export interface LM {
  x: number;
  y: number;
}

export interface HandReading {
  pose: Pose;
  frames: number;  // how many frames in a row this pose has been held
  indexTip: LM;    // normalised 0..1
}

// A finger counts as "out" when its tip is this much farther from the wrist than its middle
// knuckle. The index must be clearly out, the other three only need to be NOT clearly out,
// so a relaxed, slightly curled hand still counts as pointing.
const INDEX_OUT = 1.15;
const OTHERS_FOLDED = 1.22;

export class GestureTracker {
  private lastPose: Pose = "none";
  private frames = 0;

  reset() {
    this.lastPose = "none";
    this.frames = 0;
  }

  read(hand: LM[], vw: number, vh: number): HandReading {
    const dist = (p: LM, q: LM) => Math.hypot((p.x - q.x) * vw, (p.y - q.y) * vh);
    const wrist = hand[0];
    const reach = (tip: number, pip: number) =>
      dist(hand[tip], wrist) / (dist(hand[pip], wrist) || 1);

    const pointing =
      reach(8, 6) > INDEX_OUT &&
      reach(12, 10) < OTHERS_FOLDED &&
      reach(16, 14) < OTHERS_FOLDED &&
      reach(20, 18) < OTHERS_FOLDED;

    const pose: Pose = pointing ? "point" : "none";
    this.frames = pose === this.lastPose ? this.frames + 1 : 1;
    this.lastPose = pose;

    return { pose, frames: this.frames, indexTip: hand[8] };
  }
}

// ---------------------------------------------------------------------------------------
// HAND SHUTTER (camera page): an OPEN PALM held for about a second starts the photo session.
// This is separate from the drawing gesture above: CAM LAB still only knows POINT.
// To avoid accidental starts it needs all five fingers clearly out AND a steady hold, and
// the palm has to leave the picture before it can fire again.
// ---------------------------------------------------------------------------------------

/** all five fingers stretched out (thumb included) */
export function isOpenPalm(hand: LM[], vw: number, vh: number): boolean {
  const dist = (p: LM, q: LM) => Math.hypot((p.x - q.x) * vw, (p.y - q.y) * vh);
  const wrist = hand[0];
  const reach = (tip: number, pip: number) =>
    dist(hand[tip], wrist) / (dist(hand[pip], wrist) || 1);

  const fingersOut =
    reach(8, 6) > 1.25 && reach(12, 10) > 1.25 && reach(16, 14) > 1.2 && reach(20, 18) > 1.15;

  // thumb: its tip is well away from the base of the index finger (relative to palm width)
  const palmWidth = dist(hand[5], hand[17]) || 1;
  const thumbOut = dist(hand[4], hand[5]) > palmWidth * 0.55;

  return fingersOut && thumbOut;
}

export class PalmHold {
  private since: number | null = null;
  private lastSeen = 0;
  private armed = true;

  reset() {
    this.since = null;
    this.armed = true;
  }

  /**
   * call with every detection result. progress runs 0..1 while the palm is held;
   * fired is true exactly once, when the hold completes.
   */
  update(palm: boolean, now: number, holdMs = 1100): { progress: number; fired: boolean } {
    if (palm) this.lastSeen = now;

    // one or two missed frames must not reset the hold
    const present = palm || (this.since !== null && now - this.lastSeen < 280);
    if (!present) {
      this.since = null;
      this.armed = true; // palm left: ready for next time
      return { progress: 0, fired: false };
    }
    if (!this.armed) return { progress: 0, fired: false };

    if (this.since === null) this.since = now;
    const progress = Math.min(1, (now - this.since) / holdMs);
    if (progress >= 1) {
      this.armed = false;
      this.since = null;
      return { progress: 1, fired: true };
    }
    return { progress, fired: false };
  }
}
