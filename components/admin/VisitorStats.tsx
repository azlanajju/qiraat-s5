"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import SourceStats from "@/components/admin/SourceStats";
import { ClipboardList, Eye, Globe, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

interface PageStats {
  views: number;
  visitors: number;
  viewsToday: number;
  visitorsToday: number;
  visitors7d: number;
}

interface VisitorData {
  home: PageStats;
  register: PageStats;
  registrations: number;
  conversion: number | null;
  series: Array<{ date: string; home: number; register: number }>;
}

const fmt = (n: number) => n.toLocaleString("en-IN");
const shortDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

function PageCard({ title, icon, stats, accent }: { title: string; icon: React.ReactNode; stats: PageStats; accent: string }) {
  return (
    <Card className="border-0 shadow-md bg-white/80 backdrop-blur-sm">
      <CardContent className="p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg" style={{ backgroundColor: `${accent}1A`, color: accent }}>
            {icon}
          </div>
          <p className="font-semibold text-gray-900">{title}</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-3xl font-bold text-gray-900 tabular-nums">{fmt(stats.visitors)}</p>
            <p className="text-xs text-gray-500">Unique visitors</p>
          </div>
          <div>
            <p className="text-3xl font-bold text-gray-900 tabular-nums">{fmt(stats.views)}</p>
            <p className="text-xs text-gray-500">Page views</p>
          </div>
        </div>
        <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-600">
          <span>
            Today: <b className="text-gray-900 tabular-nums">{fmt(stats.visitorsToday)}</b> visitors · <b className="text-gray-900 tabular-nums">{fmt(stats.viewsToday)}</b> views
          </span>
          <span>
            Last 7 days: <b className="text-gray-900 tabular-nums">{fmt(stats.visitors7d)}</b> visitors
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

export default function VisitorStats() {
  const [data, setData] = useState<VisitorData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/visitors");
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Failed to load visitor counts");
      setData(json);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load visitor counts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section className="mb-10">
      <div className="flex items-end justify-between mb-4">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Website Visitors</h2>
          <p className="text-sm text-gray-500">Landing page and registration page visits. Unique visitors are counted per browser.</p>
        </div>
        <button onClick={() => { load(); setRefreshKey((k) => k + 1); }} className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-[#7A1020]" disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{error}</div>}

      {data && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
            <PageCard title="Landing page" icon={<Globe className="h-5 w-5" />} stats={data.home} accent="#7A1020" />
            <PageCard title="Registration page" icon={<ClipboardList className="h-5 w-5" />} stats={data.register} accent="#B7791F" />
            <Card className="border-0 shadow-md bg-white/80 backdrop-blur-sm">
              <CardContent className="p-5">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 rounded-lg bg-emerald-50 text-emerald-700">
                    <Eye className="h-5 w-5" />
                  </div>
                  <p className="font-semibold text-gray-900">Visit → registration</p>
                </div>
                <p className="text-3xl font-bold text-gray-900 tabular-nums">{data.conversion === null ? "—" : `${data.conversion}%`}</p>
                <p className="text-xs text-gray-500">
                  {fmt(data.registrations)} registrations from {fmt(data.register.visitors)} registration-page visitors (since visit counting started)
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm">
            <CardHeader className="border-b border-gray-100 pb-4">
              <CardTitle className="text-lg font-semibold text-gray-900">Daily unique visitors</CardTitle>
              <CardDescription className="text-gray-500">Last 30 days (India time)</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={data.series} margin={{ top: 5, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 11, fill: "#6b7280" }} interval="preserveStartEnd" minTickGap={24} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6b7280" }} />
                  <Tooltip labelFormatter={(d) => shortDate(String(d))} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="home" name="Landing page" stroke="#7A1020" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="register" name="Registration page" stroke="#B7791F" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <SourceStats refreshKey={refreshKey} />
        </>
      )}
    </section>
  );
}
