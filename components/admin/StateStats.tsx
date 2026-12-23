"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin } from "lucide-react";
import { useEffect, useState } from "react";

interface StateData {
  states: { state: string; count: number }[];
  notGiven: number;
  total: number;
}

const fmt = (n: number) => n.toLocaleString("en-IN");

/** Bar graph of registered students per state, largest first. */
export default function StateStats() {
  const [data, setData] = useState<StateData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/states")
      .then((r) => r.json())
      .then((j) => {
        if (!j.success) throw new Error(j.error || "Failed to load states");
        setData(j);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{error}</div>;
  if (!data) return <Card className="border-0 shadow-lg bg-white/80 min-h-[330px]" aria-busy="true" />; // holds the place while loading

  const rows = [...data.states.map((s) => ({ ...s, given: true })), ...(data.notGiven ? [{ state: "Not given", count: data.notGiven, given: false }] : [])];
  const max = Math.max(1, ...rows.map((r) => r.count));
  const percent = (n: number) => {
    const p = (n / data.total) * 100;
    return p < 1 ? "<1%" : `${Math.round(p)}%`;
  };

  return (
    <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm">
      <CardHeader className="border-b border-gray-100 pb-4">
        <CardTitle className="flex items-center gap-2 text-xl font-semibold text-gray-900">
          <MapPin className="h-5 w-5 text-[#7A1020]" /> Registrations by State
        </CardTitle>
        <CardDescription className="text-gray-500">
          {fmt(data.total)} students from {fmt(data.states.length)} {data.states.length === 1 ? "state or country" : "states and countries"}
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-4">
        {rows.length === 0 ? (
          <p className="text-sm text-gray-500">No registrations yet.</p>
        ) : (
          <ul>
            {rows.map((r) => (
              <li
                key={r.state}
                title={`${r.state}: ${fmt(r.count)} of ${fmt(data.total)} students (${percent(r.count)})`}
                className="grid grid-cols-[6.5rem_1fr_2.5rem_2.75rem] sm:grid-cols-[11rem_1fr_3.5rem_3.5rem] lg:grid-cols-[6.75rem_1fr_2rem_2.25rem] 2xl:grid-cols-[10rem_1fr_3rem_3rem] items-center gap-2 sm:gap-3 lg:gap-2 rounded px-1 py-1.5 text-sm hover:bg-gray-50"
              >
                <span className={r.given ? "text-gray-700" : "text-gray-500"}>{r.state}</span>
                <span className="border-l border-gray-300" aria-hidden="true">
                  <span className={`block h-4 min-w-[3px] rounded-r ${r.given ? "bg-[#7A1020]" : "bg-gray-300"}`} style={{ width: `${(r.count / max) * 100}%` }} />
                </span>
                <span className="text-right tabular-nums font-semibold text-gray-900">{fmt(r.count)}</span>
                <span className="text-right tabular-nums text-gray-500">{percent(r.count)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
