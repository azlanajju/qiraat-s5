"use client";

import { setLike, useLikes } from "@/components/admin/useLikes";
import { Heart } from "lucide-react";
import { useState } from "react";

/** Heart button with the total likes below it. The red heart is my own like; nobody sees who else liked a video. */
export default function LikeButton({ submissionId, name }: { submissionId: number; name?: string }) {
  const { mine, counts } = useLikes();
  const liked = mine.has(submissionId);
  const count = counts.get(submissionId) ?? 0;
  const [saving, setSaving] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        setSaving(true);
        await setLike(submissionId, !liked);
        setSaving(false);
      }}
      disabled={saving}
      aria-pressed={liked}
      aria-label={`${name ? `Like video of ${name}` : "Like video"}, ${count} ${count === 1 ? "like" : "likes"}`}
      title={liked ? "Remove from my liked videos" : "Add to my liked videos (others see only the total, not your name)"}
      className={`inline-flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg transition-colors hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7A1020] ${liked ? "text-red-600" : "text-gray-500 hover:text-red-600"}`}
    >
      <Heart className="h-5 w-5" fill={liked ? "currentColor" : "none"} />
      <span className="mt-0.5 text-xs leading-none font-semibold tabular-nums text-gray-700">{count}</span>
    </button>
  );
}
