"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Megaphone, MessageCircleQuestion } from "lucide-react";
import { useEffect, useState } from "react";

interface SourceData {
  bySrc: { src: string; label: string; visitors: number; views: number; registrations: number; conversion: number | null }[];
  byHeardFrom: { value: string; label: string; count: number }[];
  answered: number;
}

const fmt = (n: number) => n.toLocaleString("en-IN");

/** Visits and registrations per link tag (?src=ad_kl), and answers to "How did you hear about us?". */
export default function SourceStats({ refreshKey = 0 }: { refreshKey?: number }) {
  const [data, setData] = useState<SourceData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/sources")
      .then((r) => r.json())
      .then((j) => {
        if (!j.success) throw new Error(j.error || "Failed to load sources");
        setData(j);
        setError("");
      })
      .catch((e) => setError(e.message));
  }, [refreshKey]);

  if (error) return <div className="mt-6 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{error}</div>;
  if (!data) return null;
  const maxHeard = Math.max(1, ...data.byHeardFrom.map((h) => h.count));

  return (
    <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
      <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm">
        <CardHeader className="border-b border-gray-100 pb-4">
          <CardTitle className="flex items-center gap-2 text-lg font-semibold text-gray-900">
            <Megaphone className="h-5 w-5 text-[#7A1020]" /> Ads and tagged links
          </CardTitle>
          <CardDescription className="text-gray-500">Registration-page links with a tag, like ?src=ad_kl for the Kerala ad</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          {data.bySrc.length === 0 ? (
            <p className="text-sm text-gray-500">No visits from tagged links yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-gray-500">
                    <th className="py-2 pr-2 sm:pr-3 font-semibold">Source</th>
                    <th className="py-2 px-2 sm:px-3 font-semibold text-right">Visitors</th>
                    <th className="py-2 px-2 sm:px-3 font-semibold text-right">Registered</th>
                    <th className="py-2 pl-2 sm:pl-3 font-semibold text-right">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.bySrc.map((r) => (
                    <tr key={r.src}>
                      <td className="py-2.5 pr-2 sm:pr-3">
                        <div className="font-semibold text-gray-900 whitespace-nowrap">{r.label}</div>
                        <div className="text-xs text-gray-500 font-mono">src={r.src}</div>
                      </td>
                      <td className="py-2.5 px-2 sm:px-3 text-right tabular-nums">{fmt(r.visitors)}</td>
                      <td className="py-2.5 px-2 sm:px-3 text-right tabular-nums font-semibold text-[#7A1020]">{fmt(r.registrations)}</td>
                      <td className="py-2.5 pl-2 sm:pl-3 text-right tabular-nums text-gray-600">{r.conversion === null ? "—" : `${r.conversion}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-xs text-gray-500">Visitors are unique browsers. A visitor keeps their tag for 30 days, so registering later still counts.</p>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm">
        <CardHeader className="border-b border-gray-100 pb-4">
          <CardTitle className="flex items-center gap-2 text-lg font-semibold text-gray-900">
            <MessageCircleQuestion className="h-5 w-5 text-[#B7791F]" /> How did you hear about us?
          </CardTitle>
          <CardDescription className="text-gray-500">{fmt(data.answered)} registrations answered</CardDescription>
        </CardHeader>
        <CardContent className="pt-4 space-y-2">
          {data.byHeardFrom.map((h) => (
            <div key={h.value} className="grid grid-cols-[minmax(0,11rem)_1fr_3rem] items-center gap-3 text-sm">
              <span className={h.value === "none" ? "text-gray-400" : "text-gray-700"}>{h.label}</span>
              <span className="h-2.5 rounded-full bg-gray-100 overflow-hidden">
                <span className={`block h-full rounded-full ${h.value === "none" ? "bg-gray-300" : "bg-gradient-to-r from-[#B7791F] to-[#7A1020]"}`} style={{ width: `${(h.count / maxHeard) * 100}%` }} />
              </span>
              <span className="text-right tabular-nums font-semibold text-gray-900">{fmt(h.count)}</span>
            </div>
          ))}
          <p className="pt-1 text-xs text-gray-500">&quot;Not answered&quot; includes registrations made before this question was added.</p>
        </CardContent>
      </Card>
    </div>
  );
}
