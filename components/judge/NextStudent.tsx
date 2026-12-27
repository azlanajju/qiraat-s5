"use client";

import { Button } from "@/components/ui/button";
import { formatStudentId } from "@/lib/utils";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

/** Moves the judge on to the next student they still have to score. `done`: they have finished the current one. */
export default function NextStudent({ submissionId, done }: { submissionId: number; done: boolean }) {
  const [data, setData] = useState<{ next: { id: number; student_id: number } | null; remaining: number } | null>(null);

  useEffect(() => {
    let stale = false;
    fetch(`/api/judge/submissions/next?after=${submissionId}`)
      .then((r) => r.json())
      .then((d) => !stale && d.success && setData(d))
      .catch(() => {}); // "Back to Submissions" still works
    return () => {
      stale = true;
    };
  }, [submissionId, done]);

  if (!data) return null;

  if (!data.next) {
    if (!done) return <p className="mt-6 text-center text-sm text-gray-600">This is the last student you have to score.</p>;
    return (
      <div role="status" className="mt-6 rounded-xl border border-green-200 bg-green-50 p-5 text-center">
        <p className="inline-flex items-center gap-2 font-semibold text-green-800">
          <CheckCircle2 className="h-5 w-5" /> All done. You have scored every student in your list.
        </p>
        <p className="mt-3">
          <Link href="/judge/evaluations" className="font-semibold text-[#7A1020] underline underline-offset-4">
            Check my evaluations
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
      <p className="text-sm text-gray-600">
        <b className="text-gray-900 tabular-nums">{data.remaining + (done ? 0 : 1)}</b> still to score
      </p>
      <Button asChild size="lg" variant={done ? "default" : "outline"} className={`w-full sm:w-auto gap-2 ${done ? "bg-[#7A1020] hover:bg-[#3A0710] text-white" : ""}`}>
        <Link href={`/judge/submission/${data.next.id}`}>
          {done ? "Next student" : "Skip to"}: {formatStudentId(data.next.student_id)}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </Button>
    </div>
  );
}
