"use client";

import AdminHeader from "@/components/admin/AdminHeader";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DatabaseBackup, Download } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function BackupPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    fetch("/api/admin/auth/verify")
      .then((r) => r.json())
      .then((d) => (d.success && d.authenticated ? setReady(true) : router.push("/admin/login")))
      .catch(() => router.push("/admin/login"));
  }, [router]);

  const download = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setDone("");
    try {
      const res = await fetch("/api/admin/backup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin }) });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Could not create the backup");
      }
      const name = res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] || "qiraat-s5-backup.sql.gz";
      const blob = await res.blob().catch(() => {
        throw new Error("The download stopped before it finished. Please try again.");
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setDone(`${name} (${blob.size < 1048576 ? `${Math.max(1, Math.round(blob.size / 1024))} KB` : `${(blob.size / 1048576).toFixed(1)} MB`})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the backup");
    } finally {
      setPin("");
      setBusy(false);
    }
  };

  if (!ready) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <AdminSidebar />
      <div className="lg:ml-64">
        <AdminHeader />
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-2 tracking-tight flex items-center gap-2 sm:gap-3">
            <DatabaseBackup className="h-6 w-6 sm:h-8 sm:w-8 text-[#7A1020]" />
            Database Backup
          </h1>
          <p className="mb-6 text-sm sm:text-base text-gray-600">Download a copy of everything in the database as it is right now.</p>

          <Card className="max-w-xl border-0 shadow-lg">
            <CardContent className="p-5 sm:p-6">
              <p className="text-sm text-gray-700">
                Includes registrations, scores, judges, messages and logs. Videos and ID card images are stored separately and are not included.
              </p>
              <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                The file has children&apos;s names, phone numbers and birth dates. Keep it private and don&apos;t share it on WhatsApp or email.
              </p>
              <form onSubmit={download} className="mt-5">
                <label htmlFor="backup-pin" className="block text-sm font-semibold text-gray-900 mb-1.5">
                  PIN
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    id="backup-pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    aria-describedby={error ? "backup-error" : undefined}
                    className="w-full sm:w-48 rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:border-[#7A1020] focus:outline-none focus:ring-2 focus:ring-[#7A1020]/20"
                  />
                  <Button type="submit" disabled={busy || !pin.trim()} className="gap-2 bg-[#7A1020] text-white hover:bg-[#5E0C18]">
                    <Download className="h-4 w-4" />
                    {busy ? "Preparing..." : "Download backup"}
                  </Button>
                </div>
              </form>
              {error && (
                <p id="backup-error" role="alert" className="mt-3 text-sm text-red-700">
                  {error}
                </p>
              )}
              {done && (
                <p role="status" className="mt-3 text-sm text-emerald-700">
                  Downloaded {done}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
