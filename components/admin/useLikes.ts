"use client";

// The logged-in admin's liked videos and the total likes per video, shared by the header and every like button.
import { useSyncExternalStore } from "react";
import toast from "react-hot-toast";

interface Likes {
  mine: ReadonlySet<number>;
  counts: ReadonlyMap<number, number>; // likes from all admins, without names
}

const NONE: Likes = { mine: new Set(), counts: new Map() };
let likes = NONE;
let version = 0; // goes up on every change, so a slow reply cannot undo a newer one
const listeners = new Set<() => void>();

function set(next: Likes) {
  likes = next;
  version++;
  listeners.forEach((l) => l());
}

function change(id: number, on: boolean, count: number) {
  const mine = new Set(likes.mine);
  if (on) mine.add(id);
  else mine.delete(id);
  set({ mine, counts: new Map(likes.counts).set(id, Math.max(0, count)) });
}

export async function loadLikes() {
  const before = version;
  try {
    const res = await fetch("/api/admin/likes");
    const data = await res.json();
    if (before !== version) return;
    if (data.success) set({ mine: new Set(data.ids), counts: new Map(Object.entries(data.counts).map(([id, n]) => [Number(id), Number(n)])) });
    else if (res.status === 401) set(NONE);
  } catch {
    // Offline: keep what is shown.
  }
}

/** On logout, so the next admin on this computer never sees these likes. */
export const clearLikes = () => set(NONE);

export async function setLike(submissionId: number, on: boolean) {
  const count = likes.counts.get(submissionId) ?? 0;
  change(submissionId, on, count + (on ? 1 : -1)); // show it at once, put it back if saving fails
  try {
    const res = await fetch("/api/admin/likes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ submissionId, liked: on }) });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    change(submissionId, on, data.count);
  } catch (e) {
    change(submissionId, !on, count);
    toast.error((e instanceof Error && e.message) || "Could not save the like");
  }
}

export function useLikes(): Likes {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => likes,
    () => NONE
  );
}
