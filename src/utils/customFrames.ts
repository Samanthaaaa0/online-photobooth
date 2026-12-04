// customFrames.ts
// "My frames": designs made on the Design a Frame page. Only the small spec is stored (in this
// browser's localStorage); the PNG for 4 or 6 cuts is drawn from it when it is needed.

import type { FrameSpec } from "./frameGen";

const KEY = "photobooth-frames-v1";
const MAX = 12;

export function loadCustomFrames(): FrameSpec[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? (list as FrameSpec[]) : [];
  } catch {
    return [];
  }
}

function store(list: FrameSpec[]): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
    return true;
  } catch {
    return false;
  }
}

/** adds or replaces (by id), newest first. Returns false if the browser would not store it. */
export function saveCustomFrame(spec: FrameSpec): boolean {
  const rest = loadCustomFrames().filter((f) => f.id !== spec.id);
  return store([spec, ...rest]);
}

export function deleteCustomFrame(id: string) {
  store(loadCustomFrames().filter((f) => f.id !== id));
}
