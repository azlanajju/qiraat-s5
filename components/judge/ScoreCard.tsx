"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SCORE_STYLE, type ScoreType } from "@/lib/scores";
import { useState } from "react";

export interface JudgeScore {
  id: number;
  judge_id: number;
  score: number | string;
  description: string | null;
}

/** One mark for one video: the judge's own score and the form to give or change it. */
export default function ScoreCard({ type, submissionId, judgeId, scores, onSaved }: { type: ScoreType; submissionId: number; judgeId: number; scores: JudgeScore[]; onSaved: () => Promise<void> }) {
  const mine = scores.find((s) => s.judge_id === judgeId);
  const [editing, setEditing] = useState(false);
  const [score, setScore] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const style = SCORE_STYLE[type];
  const showForm = editing || !mine;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseFloat(score);
    if (isNaN(value) || value < 0 || value > 10) {
      setMessage({ ok: false, text: "Please enter a valid score between 0 and 10" });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/judge/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId, judgeId, scoreType: type, score: value, description: description.trim() || null }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      await onSaved();
      setMessage({ ok: true, text: `Score ${type} ${mine ? "updated" : "submitted"} successfully!` });
      setEditing(false);
    } catch (err) {
      setMessage({ ok: false, text: (err instanceof Error && err.message) || "Could not save the score. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-base font-bold ${style.pill}`}>{type}</span>
          Score {type}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {mine && !editing && (
          <div className={`flex items-start justify-between gap-2 rounded-lg border p-3 ${style.box}`}>
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-700">Your score</p>
              <p className="text-2xl font-bold text-[#7A1020] tabular-nums">
                {Number(mine.score)} <span className="text-sm font-normal text-gray-600">/ 10</span>
              </p>
              {mine.description && <p className="mt-1 text-sm text-gray-700 whitespace-pre-wrap break-words">{mine.description}</p>}
            </div>
            <Button
              onClick={() => {
                setScore(String(Number(mine.score)));
                setDescription(mine.description || "");
                setMessage(null);
                setEditing(true);
              }}
              variant="outline"
              size="sm"
              className="text-[#7A1020] border-[#7A1020] hover:bg-[#7A1020] hover:text-white"
            >
              Edit
            </Button>
          </div>
        )}

        {showForm && (
          <form onSubmit={submit} noValidate className="space-y-3">
            <div>
              <label htmlFor={`score-${type}`} className="block text-sm font-medium text-gray-700 mb-1">
                Score {type} (out of 10) *
              </label>
              <input id={`score-${type}`} type="number" inputMode="decimal" step="0.01" min="0" max="10" value={score} onChange={(e) => setScore(e.target.value)} placeholder="0 to 10" className="w-full px-4 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent" />
            </div>
            <div>
              <label htmlFor={`comment-${type}`} className="block text-sm font-medium text-gray-700 mb-1">
                Description (Optional)
              </label>
              <textarea id={`comment-${type}`} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Add description or comments..." rows={3} className="w-full px-4 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent resize-none" />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={!score || saving} className="flex-1 bg-[#7A1020] hover:bg-[#3A0710] text-white">
                {saving ? "Submitting..." : `${mine ? "Update" : "Submit"} Score ${type}`}
              </Button>
              {mine && (
                <Button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setMessage(null);
                  }}
                  variant="outline"
                >
                  Cancel
                </Button>
              )}
            </div>
          </form>
        )}

        {message && (
          <p role="status" className={`rounded-lg border p-3 text-sm ${message.ok ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-800"}`}>
            {message.text}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
