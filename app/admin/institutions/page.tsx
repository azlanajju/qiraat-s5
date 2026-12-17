"use client";

import AdminHeader from "@/components/admin/AdminHeader";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatIstDateTime } from "@/lib/date-utils";
import type { MailJob } from "@/lib/institutions-mail";
import { STATUSES, type Institution, type InstitutionStatus } from "@/lib/institutions";
import { Copy, Download, ExternalLink, Landmark, Mail, Send, Square } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

const SUBJECT = "Invitation: Qira'at Season 5 national Qur'an recitation competition (ages 10-16)";
const BODY = `Assalamu Alaikum,

Dr. Abdul Shakeel Charitable Trust is pleased to invite the students of your institution to Qira'at Season 5, a national level Qur'an recitation competition.

Who can take part: boys and girls aged 10 to 16
Registration: 10 to 26 December 2026
Event: Saturday, 16 January 2027, Town Hall, Mangalore
Prizes: 1st Rs 1,11,111, 2nd Rs 55,555, 3rd Rs 33,333

Students can register online here:
https://qs5.drabdulshakeel.in/student/register

We would be grateful if you could share this with your students and their parents. For any questions, please contact us at +91 7338 405 777.

If you would prefer not to hear from us again, please reply and let us know.

Jazakumullahu khairan,
Qira'at Season 5 Organising Team
Dr. Abdul Shakeel Charitable Trust`;

const STATUS_STYLES: Record<InstitutionStatus, string> = {
  new: "border-gray-300 bg-white text-gray-800",
  emailed: "border-sky-300 bg-sky-50 text-sky-900",
  replied: "border-emerald-300 bg-emerald-50 text-emerald-900",
  do_not_contact: "border-red-300 bg-red-50 text-red-900",
};
const inputCls = "w-full px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent";
const primaryCls = "gap-2 bg-[#7A1020] text-white hover:bg-[#3A0710]";
const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong");

async function readJson(res: Response) {
  const data = await res.json().catch(() => null);
  if (!data?.success) throw new Error(data?.error || `Something went wrong (${res.status})`);
  return data;
}

function csvCell(v: string | null): string {
  let s = v ?? "";
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop Excel from running text as formulas
  return `"${s.replaceAll('"', '""')}"`;
}

type SendRequest = { test: true } | { test: false; ids: number[]; label: string };

function SendDialog({ request, sender, subject, text, onClose, onDone }: { request: SendRequest; sender: string; subject: string; text: string; onClose: () => void; onDone: (notice: string) => void }) {
  const [pin, setPin] = useState("");
  const [testTo, setTestTo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
      const target = request.test ? { test: testTo } : { ids: request.ids };
      await readJson(await fetch("/api/admin/institutions/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin, subject, text, ...target }) }));
      onDone(request.test ? `Test sent to ${testTo}. Check the inbox and the spam folder.` : "");
    } catch (err) {
      setError(errorText(err));
      setPin("");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="send-title" className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h2 id="send-title" className="text-lg font-semibold text-gray-900 break-words">
          {request.test ? "Send yourself a test email" : `Send the invitation to ${request.label}?`}
        </h2>
        <p className="mt-2 text-sm text-gray-700 break-words">
          From <strong>{sender}</strong>. Subject: {subject}
        </p>
        {!request.test && <p className="mt-2 text-sm text-gray-700">Emails can&apos;t be taken back once sent. Each institution gets its own email and can&apos;t see the others.</p>}
        {request.test && (
          <>
            <label htmlFor="test-to" className="mt-4 block text-sm font-medium text-gray-700">
              Send the test to
            </label>
            <input id="test-to" type="email" required autoFocus value={testTo} onChange={(e) => setTestTo(e.target.value)} className={`mt-1 ${inputCls}`} />
          </>
        )}
        <label htmlFor="send-pin" className="mt-4 block text-sm font-medium text-gray-700">
          Enter the PIN to send
        </label>
        <input id="send-pin" type="password" inputMode="numeric" autoComplete="off" autoFocus={!request.test} value={pin} onChange={(e) => setPin(e.target.value)} className={`mt-1 ${inputCls}`} />
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-700 break-words">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || !pin.trim()} className={primaryCls}>
            {busy ? "Sending…" : "Send"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default function AdminInstitutions() {
  const router = useRouter();
  const [rows, setRows] = useState<Institution[] | null>(null);
  const [sender, setSender] = useState<string | null>(null);
  const [job, setJob] = useState<MailJob | null>(null);
  const [request, setRequest] = useState<SendRequest | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [state, setState] = useState("");
  const [status, setStatus] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [subject, setSubject] = useState(SUBJECT);
  const [body, setBody] = useState(BODY);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/institutions");
      if (res.status === 401) return router.push("/admin/login");
      const data = await readJson(res);
      setRows(data.institutions);
      setSender(data.sender);
      setJob(data.job);
    } catch (e) {
      setError(errorText(e));
    }
  }, [router]);
  useEffect(() => {
    load();
  }, [load]);

  const running = !!job?.running;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [running, load]);
  const closeDialog = useCallback(() => setRequest(null), []);

  const words = search.trim().toLowerCase();
  const shown = (rows ?? []).filter((r) => (!state || (r.state ?? "Not known") === state) && (!status || r.status === status) && (!words || [r.name, r.email, r.type, r.notes].some((v) => v?.toLowerCase().includes(words))));
  const states = [...new Set((rows ?? []).map((r) => r.state ?? "Not known"))].sort();
  const unsent = shown.filter((r) => r.status === "new");
  const toEmail = shown.filter((r) => r.status !== "do_not_contact");

  const importText = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const data = await readJson(await fetch("/api/admin/institutions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }));
      const bad = data.invalid as string[];
      setText("");
      setNotice(`${data.added} added, ${data.alreadyThere} already in the list.${bad.length ? ` ${bad.length} could not be read: ${bad.slice(0, 10).join(" · ")}` : ""}`);
      await load();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const save = async (id: number, change: { status?: InstitutionStatus; notes?: string }) => {
    setError("");
    try {
      await readJson(await fetch(`/api/admin/institutions/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change) }));
    } catch (e) {
      setError(errorText(e));
    }
    await load();
  };

  const copyEmails = async () => {
    try {
      await navigator.clipboard.writeText(toEmail.map((r) => r.email).join(", "));
      setNotice(`${toEmail.length} email addresses copied. Paste them into BCC, not To, so institutions don't see each other's addresses.`);
    } catch {
      setError("Could not copy. Use Download CSV instead.");
    }
  };

  const download = () => {
    const lines = [["Institution", "Type", "State", "Email", "Status", "Notes", "Found on"], ...shown.map((r) => [r.name, r.type, r.state, r.email, STATUSES[r.status], r.notes, r.source_url])];
    const url = URL.createObjectURL(new Blob(["﻿" + lines.map((l) => l.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: "institutions.csv" }).click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <AdminSidebar />
      <div className="lg:ml-64">
        <AdminHeader />
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8">
          <div className="mb-6">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-2 tracking-tight flex items-center gap-2 sm:gap-3">
              <Landmark className="h-6 w-6 sm:h-8 sm:w-8 text-[#7A1020]" />
              Institutions
            </h1>
            <p className="text-sm sm:text-base text-gray-600">Islamic schools, madrasas and colleges to invite, and who has been contacted.</p>
          </div>

          {error && (
            <div role="alert" className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              {error}
            </div>
          )}
          {notice && (
            <div role="status" className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800 break-words">
              {notice}
            </div>
          )}

          {rows && !sender && <div className="mb-4 p-3 bg-amber-50 border border-amber-300 rounded-lg text-sm text-amber-900">Sending is off: the SMTP_ settings for the mailbox are missing from the server&apos;s env file. You can still use &quot;Write email&quot;.</div>}
          {job && (
            <Card className="mb-6 border-0 shadow-md">
              <CardContent className="p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-semibold text-gray-900">
                    {running ? (job.stopRequested ? "Stopping…" : "Sending emails…") : "Last send"}: {job.sent + job.failed} of {job.total} · Sent {job.sent} · Failed {job.failed}
                  </p>
                  {running && (
                    <Button variant="outline" size="sm" className="gap-2 text-red-700" disabled={job.stopRequested} onClick={() => fetch("/api/admin/institutions/send", { method: "DELETE" }).then(load)}>
                      <Square className="h-3.5 w-3.5" /> Stop
                    </Button>
                  )}
                </div>
                {job.message && <p className="mt-2 text-sm font-medium text-red-700 break-words">{job.message}</p>}
                {running && <p className="mt-2 text-xs text-gray-500">You can close this page. Sending continues on the server.</p>}
              </CardContent>
            </Card>
          )}

          <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="border-0 shadow-md">
              <CardContent className="p-4 sm:p-5">
                <details open={rows?.length === 0}>
                  <summary className="cursor-pointer font-semibold text-gray-900">Add institutions</summary>
                  <p className="mt-2 text-sm text-gray-600">Choose a CSV file, or type one per line: name, email.</p>
                  <textarea aria-label="Institutions to add" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Al Noor School, office@example.org" className={`mt-2 ${inputCls}`} />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      aria-label="Choose a CSV file"
                      className="max-w-full text-sm text-gray-700"
                      onChange={async (e) => {
                        const input = e.target;
                        const file = input.files?.[0];
                        if (file) setText(await file.text());
                        input.value = "";
                      }}
                    />
                    <Button className={primaryCls} disabled={busy || !text.trim()} onClick={importText}>
                      {busy ? "Adding…" : "Add to the list"}
                    </Button>
                  </div>
                </details>
              </CardContent>
            </Card>
            <Card className="border-0 shadow-md">
              <CardContent className="p-4 sm:p-5">
                <details>
                  <summary className="cursor-pointer font-semibold text-gray-900">Invitation email</summary>
                  <p className="mt-2 text-sm text-gray-600">{sender ? `Sent from ${sender}, and replies go there.` : "\"Write email\" opens this in your own email app."} Changes here last until you leave the page.</p>
                  <input aria-label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} className={`mt-2 ${inputCls}`} />
                  <textarea aria-label="Message" rows={12} value={body} onChange={(e) => setBody(e.target.value)} className={`mt-2 ${inputCls}`} />
                </details>
              </CardContent>
            </Card>
          </div>

          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-gray-700">
              {(Object.keys(STATUSES) as InstitutionStatus[]).map((s) => `${STATUSES[s]} ${(rows ?? []).filter((r) => r.status === s).length}`).join(" · ")}
            </p>
            <div className="flex flex-wrap gap-2">
              {sender && (
                <>
                  <Button variant="outline" size="sm" className="gap-2" onClick={() => setRequest({ test: true })}>
                    <Mail className="h-3.5 w-3.5" /> Send a test
                  </Button>
                  <Button size="sm" className={primaryCls} disabled={!unsent.length || running} onClick={() => setRequest({ test: false, ids: unsent.map((r) => r.id), label: unsent.length === 1 ? unsent[0].name : `${unsent.length} institutions` })}>
                    <Send className="h-3.5 w-3.5" /> Send to {unsent.length} not contacted
                  </Button>
                </>
              )}
              <Button variant="outline" size="sm" className="gap-2" disabled={!toEmail.length} onClick={copyEmails}>
                <Copy className="h-3.5 w-3.5" /> Copy {toEmail.length} emails
              </Button>
              <Button variant="outline" size="sm" className="gap-2" disabled={!shown.length} onClick={download}>
                <Download className="h-3.5 w-3.5" /> Download CSV
              </Button>
            </div>
          </div>
          <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input aria-label="Search" placeholder="Search name, email or note" value={search} onChange={(e) => setSearch(e.target.value)} className={inputCls} />
            <select aria-label="State" value={state} onChange={(e) => setState(e.target.value)} className={inputCls}>
              <option value="">All states</option>
              {states.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
              <option value="">All statuses</option>
              {Object.entries(STATUSES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    {["Institution", "State", "Email", "Status", "Note", ""].map((h, i) => (
                      <th key={i} className="px-4 py-3 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {shown.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                        {rows === null ? "Loading…" : rows.length ? "No institutions match." : "No institutions yet. Add your CSV file above."}
                      </td>
                    </tr>
                  )}
                  {shown.map((r) => (
                    <tr key={r.id} className="align-top">
                      <td className="px-4 py-3 min-w-[200px]">
                        <div className="font-medium text-gray-900">{r.name}</div>
                        {r.type && <div className="text-xs text-gray-500">{r.type}</div>}
                      </td>
                      <td className="px-4 py-3 text-gray-700">{r.state ?? "Not known"}</td>
                      <td className="px-4 py-3">
                        <div className="text-gray-900">{r.email}</div>
                        {r.source_url && (
                          <a href={r.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-gray-500 underline">
                            Where it was found <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <select aria-label={`Status of ${r.name}`} value={r.status} onChange={(e) => save(r.id, { status: e.target.value as InstitutionStatus })} className={`rounded-md border px-2 py-1 text-sm ${STATUS_STYLES[r.status]}`}>
                          {Object.entries(STATUSES).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                        {r.updated_at && (
                          <div className="mt-1 text-xs text-gray-500">
                            {r.updated_by}, {formatIstDateTime(r.updated_at)}
                          </div>
                        )}
                        {r.email_error && <div className="mt-1 max-w-[220px] text-xs text-red-700 break-words">{r.email_error}</div>}
                      </td>
                      <td className="px-4 py-3 min-w-[170px]">
                        <input
                          key={r.notes ?? ""}
                          aria-label={`Note for ${r.name}`}
                          defaultValue={r.notes ?? ""}
                          maxLength={2000}
                          placeholder="Add a note"
                          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                          onBlur={(e) => e.target.value.trim() !== (r.notes ?? "") && save(r.id, { notes: e.target.value })}
                          className={inputCls}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {sender && r.status === "new" ? (
                          <Button size="sm" className={primaryCls} disabled={running} onClick={() => setRequest({ test: false, ids: [r.id], label: r.name })}>
                            <Send className="h-3.5 w-3.5" /> Send
                          </Button>
                        ) : r.status !== "do_not_contact" && (
                          <Button asChild size="sm" className={primaryCls}>
                            <a href={`mailto:${encodeURIComponent(r.email).replace("%40", "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))}`}>
                              <Mail className="h-3.5 w-3.5" /> Write email
                            </a>
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      </div>

      {request && sender && (
        <SendDialog
          request={request}
          sender={sender}
          subject={subject}
          text={body}
          onClose={closeDialog}
          onDone={(message) => {
            setRequest(null);
            setError("");
            setNotice(message);
            load();
          }}
        />
      )}
    </div>
  );
}
