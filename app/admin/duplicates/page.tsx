"use client";

import AdminHeader from "@/components/admin/AdminHeader";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import VideoPlayer from "@/components/VideoPlayer";
import { formatIstDateTime } from "@/lib/date-utils";
import type { DuplicateGroup, DuplicateReason, DuplicateStudent, DuplicateVideo } from "@/lib/duplicates";
import { formatStudentId } from "@/lib/utils";
import { Copy, IdCard, Play, RefreshCw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

const REASONS: Record<DuplicateReason, { label: string; style: string }> = {
  videos: { label: "More than one video", style: "bg-purple-50 text-purple-800 border-purple-300" },
  phone: { label: "Same phone number", style: "bg-red-50 text-red-800 border-red-300" },
  name_dob: { label: "Same name and birth date", style: "bg-amber-50 text-amber-800 border-amber-300" },
  name: { label: "Same name only", style: "bg-gray-100 text-gray-700 border-gray-300" },
};

type DeleteTarget = { type: "student"; student: DuplicateStudent } | { type: "video"; student: DuplicateStudent; video: DuplicateVideo };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const formatDob = (dob: string) => dob.split("-").reverse().join("/");

function DeleteDialog({ target, onClose, onDeleted }: { target: DeleteTarget; onClose: () => void; onDeleted: () => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isStudent = target.type === "student";
  const { student } = target;
  const scoreCount = isStudent ? student.videos.reduce((n, v) => n + v.scoreCount, 0) : target.video.scoreCount;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const url = isStudent ? `/api/admin/students/${student.id}` : `/api/admin/submissions/${target.video.id}`;
      const res = await fetch(url, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin }) });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Could not delete");
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete");
      setPin("");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="delete-title" className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h2 id="delete-title" className="text-lg font-semibold text-gray-900">
          {isStudent ? "Delete this registration?" : `Delete video #${target.video.id}?`}
        </h2>
        <p className="mt-2 text-sm text-gray-700">
          <strong>
            {formatStudentId(student.id)} · {student.fullName}
          </strong>
          <br />
          {isStudent ? `Deletes the registration and its ${plural(student.videos.length, "video")}.` : "Deletes only this video. The registration stays."}
        </p>
        {scoreCount > 0 && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">A judge has already scored this. {plural(scoreCount, "score")} will be deleted too.</p>
        )}
        <label htmlFor="delete-pin" className="mt-4 block text-sm font-medium text-gray-700">
          Enter the PIN to delete
        </label>
        <input
          id="delete-pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020]"
        />
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || !pin.trim()} className="bg-red-700 text-white hover:bg-red-800">
            {busy ? "Deleting…" : "Delete"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default function AdminDuplicates() {
  const router = useRouter();
  const [groups, setGroups] = useState<DuplicateGroup[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState<DuplicateReason | "">("");
  const [target, setTarget] = useState<DeleteTarget | null>(null);
  const [playing, setPlaying] = useState<{ id: number; name: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/duplicates");
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to check for duplicates");
      setGroups(data.groups);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to check for duplicates");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  const closeDialog = useCallback(() => setTarget(null), []);

  const openIdCard = async (studentId: number) => {
    const tab = window.open("", "_blank"); // opened now so the browser does not block it as a popup
    try {
      const data = await (await fetch(`/api/admin/students/${studentId}/id-card`)).json();
      if (!data.success) throw new Error(data.error);
      if (tab) tab.location.href = data.signedUrl;
    } catch (e) {
      tab?.close();
      setError(e instanceof Error && e.message ? e.message : "Could not open the ID card");
    }
  };

  const shown = (groups ?? []).filter((g) => !filter || g.reasons.includes(filter));
  const count = (r: DuplicateReason) => (groups ?? []).filter((g) => g.reasons.includes(r)).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <AdminSidebar />
      <div className="lg:ml-64">
        <AdminHeader />
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8">
          <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-2 tracking-tight flex items-center gap-2 sm:gap-3">
                <Copy className="h-6 w-6 sm:h-8 sm:w-8 text-[#7A1020]" />
                Possible Duplicates
              </h1>
              <p className="text-sm sm:text-base text-gray-600">Two students can share a name or a parent&apos;s phone, so compare the ID cards and videos before deleting.</p>
            </div>
            <Button onClick={load} variant="outline" className="gap-2" disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>

          <div className="mb-6 flex flex-wrap gap-2">
            {(["", "videos", "phone", "name_dob", "name"] as const).map((r) => (
              <button
                key={r || "all"}
                onClick={() => setFilter(r)}
                aria-pressed={filter === r}
                className={`rounded-full border px-3 py-1.5 text-sm font-medium ${filter === r ? "border-[#7A1020] bg-[#7A1020] text-white" : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"}`}
              >
                {r ? REASONS[r].label : "All"} ({r ? count(r) : (groups ?? []).length})
              </button>
            ))}
          </div>

          {error && (
            <div role="alert" className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              {error}
            </div>
          )}
          {notice && (
            <div role="status" className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
              {notice}
            </div>
          )}

          {!groups && loading && <p className="py-10 text-center text-gray-500">Loading...</p>}
          {groups && shown.length === 0 && <p className="py-10 text-center text-gray-500">No duplicates found.</p>}

          <div className="space-y-4">
            {shown.map((group) => (
              <Card key={group.key} className="border-0 shadow-md">
                <CardContent className="p-4 sm:p-5">
                  <div className="mb-3 flex flex-wrap gap-2">
                    {group.reasons.map((r) => (
                      <span key={r} className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${REASONS[r].style}`}>
                        {REASONS[r].label}
                      </span>
                    ))}
                  </div>
                  <div className="divide-y divide-gray-200">
                    {group.students.map((s) => (
                      <div key={s.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 lg:flex-row lg:items-start">
                        <div className="lg:w-72 lg:shrink-0">
                          <p className="font-semibold text-gray-900 break-words">
                            {formatStudentId(s.id)} · {s.fullName}
                          </p>
                          <p className="text-sm text-gray-700">{s.phone}</p>
                          <p className="text-sm text-gray-600">Born {formatDob(s.dateOfBirth)}</p>
                          {(s.city || s.state) && <p className="text-sm text-gray-600">{[s.city, s.state].filter(Boolean).join(", ")}</p>}
                          <p className="text-xs text-gray-500 mt-1">Registered {formatIstDateTime(s.createdAt)}</p>
                        </div>
                        <div className="flex-1 space-y-2">
                          {s.videos.length === 0 && <p className="text-sm text-gray-500">No video</p>}
                          {s.videos.map((v) => (
                            <div key={v.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-gray-50 px-3 py-2">
                              <div className="min-w-[180px] flex-1 text-sm">
                                <p className="font-medium text-gray-900">Video #{v.id}</p>
                                <p className="text-xs text-gray-600">
                                  {formatIstDateTime(v.createdAt)} · {v.scoreCount > 0 ? plural(v.scoreCount, "score") : "Not scored"}
                                  {v.status !== "completed" && ` · ${v.status}`}
                                  {v.uploadedByAdmin && ` · Uploaded by ${v.uploadedByAdmin}`}
                                </p>
                              </div>
                              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setPlaying({ id: v.id, name: s.fullName })}>
                                <Play className="h-3.5 w-3.5" /> Play
                              </Button>
                              <Button variant="outline" size="sm" className="gap-1.5 text-red-700 hover:bg-red-50 hover:text-red-800" onClick={() => setTarget({ type: "video", student: s, video: v })}>
                                <Trash2 className="h-3.5 w-3.5" /> Delete video
                              </Button>
                            </div>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-2 lg:w-44 lg:flex-col">
                          {s.hasIdCard && (
                            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openIdCard(s.id)}>
                              <IdCard className="h-3.5 w-3.5" /> View ID card
                            </Button>
                          )}
                          <Button variant="outline" size="sm" className="gap-1.5 border-red-300 text-red-700 hover:bg-red-50 hover:text-red-800" onClick={() => setTarget({ type: "student", student: s })}>
                            <Trash2 className="h-3.5 w-3.5" /> Delete registration
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {target && (
        <DeleteDialog
          target={target}
          onClose={closeDialog}
          onDeleted={() => {
            setNotice(target.type === "student" ? `${formatStudentId(target.student.id)} (${target.student.fullName}) was deleted.` : `Video #${target.video.id} of ${target.student.fullName} was deleted.`);
            setTarget(null);
            load();
          }}
        />
      )}
      {playing && <VideoPlayer submissionId={playing.id} studentName={playing.name} onClose={() => setPlaying(null)} />}
    </div>
  );
}
