"use client";

import AdminHeader from "@/components/admin/AdminHeader";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatStudentId } from "@/lib/utils";
import { RefreshCw, ScrollText } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

interface LogRow {
  id: number;
  actor_type: "admin" | "judge" | "student" | "system";
  actor_id: number | null;
  actor_name: string | null;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  details: unknown;
  ip_address: string | null;
  created_at: string;
}

const ACTION_LABELS: Record<string, string> = {
  "admin.login": "Admin logged in",
  "admin.login_failed": "Admin login failed",
  "admin.logout": "Admin logged out",
  "judge.login": "Judge logged in",
  "judge.login_failed": "Judge login failed",
  "judge.logout": "Judge logged out",
  "judge.create": "Judge created",
  "judge.update": "Judge updated",
  "judge.delete": "Judge deleted",
  "student.register": "Student registered",
  "student.status_change": "Student status changed",
  "student.delete": "Registration deleted",
  "video.delete": "Video deleted",
  "delete.pin_failed": "Delete blocked: wrong PIN",
  "whatsapp.send": "WhatsApp send started",
  "whatsapp.finished": "WhatsApp send ended",
  "whatsapp.pin_failed": "WhatsApp send blocked: wrong PIN",
  "whatsapp.contacts_import": "WhatsApp contacts added",
  "whatsapp.video": "WhatsApp video or poster changed",
  "whatsapp.delivery": "WhatsApp delivery updates turned on",
  "institution.import": "Institutions added",
  "previous.import": "Last year's list loaded",
  "backup.download": "Database backup downloaded",
  "backup.pin_failed": "Wrong PIN for database backup",
  "institution.email_send": "Institution emails started",
  "institution.email_finished": "Institution emails ended",
  "institution.email_test": "Institution test email sent",
  "institution.pin_failed": "Institution email blocked: wrong PIN",
  "institution.status": "Institution status changed",
  "video.upload": "Video uploaded by student",
  "video.upload_by_admin": "Video uploaded by admin",
  "score.submit": "Score submitted",
  "score.update": "Score changed",
};

const ACTION_FILTERS = [
  { value: "", label: "All actions" },
  { value: "admin.login", label: "Logins & failed logins (admin)" },
  { value: "judge.login", label: "Logins & failed logins (judge)" },
  { value: "student.register", label: "Registrations" },
  { value: "video", label: "Videos (uploads and deletes)" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "institution", label: "Institutions" },
  { value: "score", label: "Scores" },
  { value: "judge.", label: "Judge accounts" },
  { value: "student.status", label: "Student status changes" },
  { value: "student.delete", label: "Deleted registrations" },
];

const ACTOR_STYLES: Record<string, string> = {
  admin: "bg-[#7A1020]/10 text-[#7A1020] border-[#7A1020]/30",
  judge: "bg-amber-50 text-amber-800 border-amber-300",
  student: "bg-emerald-50 text-emerald-800 border-emerald-300",
  system: "bg-gray-100 text-gray-700 border-gray-300",
};

function isFailure(action: string) {
  return action.endsWith("_failed");
}

function entityLabel(row: LogRow) {
  if (!row.entity_type || row.entity_id == null) return "—";
  if (row.entity_type === "student") return formatStudentId(row.entity_id);
  if (row.entity_type === "submission") return `Submission #${row.entity_id}`;
  if (row.entity_type === "judge") return `Judge #${row.entity_id}`;
  return `${row.entity_type} #${row.entity_id}`;
}

function detailsText(row: LogRow): string {
  const d = row.details;
  if (d == null) return "";
  if (typeof d === "string") return d;
  const o = d as Record<string, unknown>;
  switch (row.action) {
    case "score.submit":
      return `Score ${o.scoreType}: ${o.score}`;
    case "score.update":
      return `Score ${o.scoreType}: ${o.previous ?? "?"} → ${o.score}`;
    case "student.status_change":
      return `${o.from ?? "?"} → ${o.to}`;
    case "judge.create":
      return `${o.fullName} (${o.username}) · type ${o.scoreType} · range ${o.range}`;
    case "judge.update":
      return `Changed: ${Array.isArray(o.changed) ? o.changed.join(", ") : ""}`;
    case "judge.delete":
      return `${o.fullName ?? ""} (${o.username ?? ""})`;
    case "student.delete":
    case "video.delete":
      return `${o.studentName ?? ""} (${formatStudentId(Number(o.studentId))}) · videos: ${o.videoCount} · scores: ${o.scoreCount}`;
    case "video.upload":
    case "video.upload_by_admin":
      return o.submissionId ? `Submission #${o.submissionId}` : "";
    default:
      return Object.entries(o)
        .filter(([, v]) => v !== undefined && v !== null && v !== "")
        .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`)
        .join(" · ");
  }
}

export default function AdminLogs() {
  const router = useRouter();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [actorType, setActorType] = useState("");
  const [action, setAction] = useState("");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ page: String(page), limit: "50" });
      if (actorType) qs.set("actorType", actorType);
      if (action) qs.set("action", action);
      if (search.trim()) qs.set("search", search.trim());
      if (dateFrom) qs.set("dateFrom", dateFrom);
      if (dateTo) qs.set("dateTo", dateTo);
      const res = await fetch(`/api/admin/logs?${qs}`);
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to load logs");
      setLogs(data.logs);
      setTotalPages(data.pagination.totalPages);
      setTotal(data.pagination.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load logs");
    } finally {
      setLoading(false);
    }
  }, [page, actorType, action, search, dateFrom, dateTo, router]);

  useEffect(() => {
    fetch("/api/admin/auth/verify")
      .then((r) => r.json())
      .then((d) => {
        if (!(d.success && d.authenticated)) router.push("/admin/login");
        else setCheckingAuth(false);
      })
      .catch(() => router.push("/admin/login"));
  }, [router]);

  useEffect(() => {
    if (checkingAuth) return;
    const t = setTimeout(fetchLogs, search ? 300 : 0); // small delay while typing in search
    return () => clearTimeout(t);
  }, [checkingAuth, fetchLogs, search]);

  const resetPageAnd = <T,>(setter: (v: T) => void) => (v: T) => {
    setPage(1);
    setter(v);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center">
        <div className="text-gray-900 text-xl">Loading...</div>
      </div>
    );
  }

  const inputCls = "w-full px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent bg-white";

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <AdminSidebar />
      <div className="lg:ml-64">
        <AdminHeader />
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8">
          <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-2 tracking-tight flex items-center gap-2 sm:gap-3">
                <ScrollText className="h-6 w-6 sm:h-8 sm:w-8 text-[#7A1020]" />
                Activity Logs
              </h1>
              <p className="text-sm sm:text-base text-gray-600">Logins, registrations, video uploads, scores and judge changes, newest first.</p>
            </div>
            <Button onClick={fetchLogs} variant="outline" className="gap-2" disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>

          <Card className="mb-6">
            <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Who</label>
                <select className={inputCls} value={actorType} onChange={(e) => resetPageAnd(setActorType)(e.target.value)}>
                  <option value="">Everyone</option>
                  <option value="admin">Admins</option>
                  <option value="judge">Judges</option>
                  <option value="student">Students</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Action</label>
                <select className={inputCls} value={action} onChange={(e) => resetPageAnd(setAction)(e.target.value)}>
                  {ACTION_FILTERS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Search</label>
                <input className={inputCls} placeholder="Name, S-number, IP…" value={search} onChange={(e) => resetPageAnd(setSearch)(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">From</label>
                <input type="date" className={inputCls} value={dateFrom} onChange={(e) => resetPageAnd(setDateFrom)(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">To</label>
                <input type="date" className={inputCls} value={dateTo} onChange={(e) => resetPageAnd(setDateTo)(e.target.value)} />
              </div>
            </CardContent>
          </Card>

          {error && <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{error}</div>}

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-3 whitespace-nowrap">When</th>
                    <th className="px-4 py-3">Who</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3 whitespace-nowrap">On</th>
                    <th className="px-4 py-3">Details</th>
                    <th className="px-4 py-3">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {!loading && logs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                        No activity found.
                      </td>
                    </tr>
                  )}
                  {logs.map((row) => (
                    <tr key={row.id} className={isFailure(row.action) ? "bg-red-50/60" : "hover:bg-gray-50"}>
                      <td className="px-4 py-3 whitespace-nowrap text-gray-600">
                        {new Date(row.created_at).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${ACTOR_STYLES[row.actor_type]}`}>{row.actor_type}</span>
                          <span className="text-gray-900 whitespace-nowrap">
                            {row.actor_name || (row.actor_type === "student" && row.actor_id ? formatStudentId(row.actor_id) : "—")}
                          </span>
                        </div>
                      </td>
                      <td className={`px-4 py-3 whitespace-nowrap font-medium ${isFailure(row.action) ? "text-red-700" : "text-gray-900"}`}>{ACTION_LABELS[row.action] || row.action}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-gray-700">{entityLabel(row)}</td>
                      <td className="px-4 py-3 text-gray-600 min-w-[200px]">{detailsText(row)}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-gray-500 font-mono text-xs">{row.ip_address || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
            <span>
              {total} entr{total === 1 ? "y" : "ies"} · Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
