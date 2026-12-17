"use client";

import AdminHeader from "@/components/admin/AdminHeader";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatIstDateTime } from "@/lib/date-utils";
import { parsePhoneList } from "@/lib/phone";
import type { SendJob } from "@/lib/whatsapp";
import { failureReason, MESSAGES, messageLabel, type MessageKey } from "@/lib/whatsapp-messages";
import { AlertTriangle, Download, Image as ImageIcon, MessageCircle, RefreshCw, Send, Square, Upload, Video } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

interface Status {
  message: MessageKey;
  problem: string | null;
  template: { name: string; status: string; body: string; footer: string; button: { text: string; url?: string } | null } | null;
  counts: { contacts: number; registered: number; messaged: number; failed: number; waiting: number; waitingGotOther: number };
  job: SendJob | null;
  media: { fileName: string; expired: boolean } | null;
  delivery: "on" | "off" | "no-secret" | null;
}

interface LogRow {
  id: number;
  created_at: string;
  template: string;
  kind: "campaign" | "custom";
  name: string | null;
  phone: string;
  status: "sending" | "accepted" | "failed" | "unknown";
  delivery: "sent" | "failed" | "delivered" | "read" | null;
  delivered_at: string | null;
  read_at: string | null;
  error_code: number | null;
  error_message: string | null;
  sent_by: string | null;
}

type SendRequest = { message: MessageKey } & ({ kind: "custom"; numbers: string; people: number } | { kind: "campaign" | "retry"; limit: number | null; people: number });

type Result = "read" | "delivered" | "undelivered" | "waiting" | "failed" | "unknown" | "sending";
const resultOf = (r: LogRow): Result => (r.status !== "accepted" ? r.status : r.delivery === "failed" ? "undelivered" : r.delivery === "delivered" || r.delivery === "read" ? r.delivery : "waiting");

const RESULT_STYLES: Record<Result, string> = {
  read: "bg-sky-50 text-sky-800 border-sky-300",
  delivered: "bg-emerald-50 text-emerald-800 border-emerald-300",
  undelivered: "bg-red-50 text-red-800 border-red-300",
  waiting: "bg-gray-100 text-gray-700 border-gray-300",
  failed: "bg-red-50 text-red-800 border-red-300",
  unknown: "bg-amber-50 text-amber-800 border-amber-300",
  sending: "bg-gray-100 text-gray-700 border-gray-300",
};
const RESULT_LABELS: Record<Result, string> = { read: "Read", delivered: "Delivered", undelivered: "Not delivered", waiting: "Accepted", failed: "Failed", unknown: "Not sure", sending: "Sending" };

const inputCls = "w-full px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A1020] focus:border-transparent";
const primaryCls = "gap-2 bg-[#7A1020] text-white hover:bg-[#3A0710]";
const people = (n: number) => `${n.toLocaleString("en-IN")} ${n === 1 ? "person" : "people"}`;
const errorText = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

async function readJson(res: Response) {
  const data = await res.json().catch(() => null);
  if (!data?.success) throw new Error(data?.error || `Something went wrong (${res.status})`);
  return data;
}

function SendDialog({ request, onClose, onStarted }: { request: SendRequest; onClose: () => void; onStarted: () => void }) {
  const [pin, setPin] = useState("");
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
      const { people: _people, ...body } = request;
      await readJson(await fetch("/api/admin/whatsapp/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, pin }) }));
      onStarted();
    } catch (err) {
      setError(errorText(err, "Could not start sending"));
      setPin("");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="send-title" className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h2 id="send-title" className="text-lg font-semibold text-gray-900">
          Send the {MESSAGES[request.message].label.toLowerCase()} message to {people(request.people)}?
        </h2>
        <p className="mt-2 text-sm text-gray-700">Messages can&apos;t be taken back once sent, and Meta charges for each one.</p>
        <label htmlFor="send-pin" className="mt-4 block text-sm font-medium text-gray-700">
          Enter the PIN to send
        </label>
        <input id="send-pin" type="password" inputMode="numeric" autoComplete="off" autoFocus value={pin} onChange={(e) => setPin(e.target.value)} className={`mt-1 ${inputCls}`} />
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || !pin.trim()} className={primaryCls}>
            {busy ? "Starting…" : "Send"}
          </Button>
        </div>
      </form>
    </div>
  );
}

/** Shown every time the page is opened. */
function CautionDialog({ onAccept, onLeave }: { onAccept: () => void; onLeave: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/60 p-4">
      <div role="alertdialog" aria-modal="true" aria-labelledby="caution-title" aria-describedby="caution-text" className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h2 id="caution-title" className="flex items-center gap-2 text-lg font-semibold text-gray-900">
          <AlertTriangle className="h-6 w-6 shrink-0 text-amber-600" /> Caution: sending costs money
        </h2>
        <div id="caution-text" className="mt-3 text-sm text-gray-700">
          <p>This page sends real WhatsApp messages to real people.</p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              <strong>Meta charges the Trust for messages.</strong> Sending to the whole list can mean thousands of charges.
            </li>
            <li>
              <strong>Messages can&apos;t be taken back</strong> once they are sent.
            </li>
            <li>Sending both the video and the poster to the same person counts as two messages.</li>
            <li>If many people block or report the number, WhatsApp can limit or stop it.</li>
            <li>Send to your own phone first, and check the message and the number of people before you enter the PIN.</li>
          </ul>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={onLeave}>
            Go back
          </Button>
          <Button type="button" autoFocus onClick={onAccept} className={primaryCls}>
            I understand, continue
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function AdminWhatsapp() {
  const router = useRouter();
  const [cautionAccepted, setCautionAccepted] = useState(false); // not remembered, so it asks on every visit
  const [message, setMessage] = useState<MessageKey>("video");
  const [loaded, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [request, setRequest] = useState<SendRequest | null>(null);
  const [numbers, setNumbers] = useState("");
  const [limit, setLimit] = useState("50");
  const [contactsText, setContactsText] = useState("");
  const [busy, setBusy] = useState<"import" | "media" | "delivery" | null>(null);
  const mediaInput = useRef<HTMLInputElement>(null);

  const [logs, setLogs] = useState<LogRow[]>([]);
  const [logTotal, setLogTotal] = useState(0);
  const [summary, setSummary] = useState({ delivered: 0, read: 0, undelivered: 0, waiting: 0 });
  const [logPages, setLogPages] = useState(1);
  const [page, setPage] = useState(1);
  const [logStatus, setLogStatus] = useState("");
  const [logKind, setLogKind] = useState("");
  const [logMessage, setLogMessage] = useState("");
  const [search, setSearch] = useState("");

  const filters = new URLSearchParams();
  if (logStatus) filters.set("status", logStatus);
  if (logMessage) filters.set("message", logMessage);
  if (logKind) filters.set("kind", logKind);
  if (search.trim()) filters.set("search", search.trim());
  const filterQuery = filters.toString();

  // Until the chosen message has loaded, show nothing rather than the other message's numbers.
  const status = loaded?.message === message ? loaded : null;
  const { label, media, maxMb, accept } = MESSAGES[message];
  const mediaWord = label.toLowerCase();

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/whatsapp?message=${message}`);
      if (res.status === 401) return router.push("/admin/login");
      setStatus(await readJson(res));
    } catch (e) {
      setError(errorText(e, "Could not load the WhatsApp page"));
    }
  }, [router, message]);

  const loadLogs = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/whatsapp/logs?page=${page}&${filterQuery}`);
      if (res.status === 401) return;
      const data = await readJson(res);
      setLogs(data.logs);
      setLogTotal(data.total);
      setSummary(data.summary);
      setLogPages(data.totalPages);
    } catch (e) {
      setError(errorText(e, "Could not load the log"));
    }
  }, [page, filterQuery]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);
  useEffect(() => {
    const t = setTimeout(loadLogs, 250); // small delay while typing in search
    return () => clearTimeout(t);
  }, [loadLogs]);

  const job = loaded?.job ?? null;
  const running = !!job?.running;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      loadStatus();
      loadLogs();
    }, 3000);
    return () => clearInterval(t);
  }, [running, loadStatus, loadLogs]);

  const closeDialog = useCallback(() => setRequest(null), []);
  const custom = parsePhoneList(numbers);
  const limitNumber = limit.trim() === "" ? null : Number(limit);
  const limitOk = limitNumber === null || (Number.isInteger(limitNumber) && limitNumber > 0);
  const waiting = status?.counts.waiting ?? 0;
  const cannotSend = !status || !!status.problem || running;

  const act = async (kind: "import" | "media" | "delivery", work: () => Promise<string>) => {
    setBusy(kind);
    setError("");
    setNotice("");
    try {
      setNotice(await work());
      await loadStatus();
    } catch (e) {
      setError(errorText(e, "Something went wrong"));
    } finally {
      setBusy(null);
    }
  };

  const importContacts = () =>
    act("import", async () => {
      const data = await readJson(await fetch("/api/admin/whatsapp/contacts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: contactsText }) }));
      setContactsText("");
      const bad = data.invalid as string[];
      return `${data.added} added, ${data.alreadyThere} already in the list.${bad.length ? ` ${bad.length} could not be read: ${bad.slice(0, 20).join(" · ")}${bad.length > 20 ? " …" : ""}` : ""}`;
    });

  const uploadMedia = (file: File) =>
    act("media", async () => {
      const form = new FormData();
      form.set("file", file);
      await readJson(await fetch(`/api/admin/whatsapp/media?message=${message}`, { method: "POST", body: form }));
      return `"${file.name}" will be sent from now on.`;
    });

  const resetMedia = () =>
    act("media", async () => {
      await readJson(await fetch(`/api/admin/whatsapp/media?message=${message}`, { method: "DELETE" }));
      return `The template's own ${mediaWord} will be sent from now on.`;
    });

  const turnOnDelivery = () =>
    act("delivery", async () => {
      await readJson(await fetch("/api/admin/whatsapp/delivery", { method: "POST" }));
      return "Delivery updates are on. They cover messages sent from now on. Send one to your own phone to check.";
    });

  const stop = async () => {
    await fetch("/api/admin/whatsapp/stop", { method: "POST" });
    loadStatus();
  };

  const done = job ? job.accepted + job.failed + job.unknown : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <AdminSidebar />
      <div className="lg:ml-64">
        <AdminHeader />
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8">
          <div className="mb-6">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-2 tracking-tight flex items-center gap-2 sm:gap-3">
              <MessageCircle className="h-6 w-6 sm:h-8 sm:w-8 text-[#7A1020]" />
              WhatsApp Messages
            </h1>
            <p className="text-sm sm:text-base text-gray-600">Send the registration announcement and see who it went to.</p>
          </div>

          {status?.problem && (
            <div role="alert" className="mb-4 p-3 bg-amber-50 border border-amber-300 rounded-lg text-sm text-amber-900">
              {status.problem}
            </div>
          )}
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

          {job && (
            <Card className="mb-6 border-0 shadow-md">
              <CardContent className="p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-semibold text-gray-900">
                    {running ? (job.stopRequested ? "Stopping…" : "Sending…") : "Last send"} ({MESSAGES[job.messageKey].label}): {done} of {job.total}
                  </p>
                  {running && (
                    <Button variant="outline" size="sm" className="gap-2 text-red-700" onClick={stop} disabled={job.stopRequested}>
                      <Square className="h-3.5 w-3.5" /> Stop
                    </Button>
                  )}
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-200">
                  <div className="h-full bg-[#7A1020] transition-all" style={{ width: `${job.total ? (done / job.total) * 100 : 100}%` }} />
                </div>
                <p className="mt-2 text-sm text-gray-600">
                  Accepted {job.accepted} · Failed {job.failed} · Not sure {job.unknown} · Started by {job.startedBy}, {formatIstDateTime(job.startedAt)}
                </p>
                {job.message && <p className="mt-2 text-sm font-medium text-red-700">{job.message}</p>}
                {running && <p className="mt-2 text-xs text-gray-500">You can close this page. Sending continues on the server.</p>}
              </CardContent>
            </Card>
          )}

          <fieldset className="mb-6" disabled={running || busy !== null}>
            <legend className="mb-2 text-sm font-medium text-gray-700">Which message do you want to send?</legend>
            <div className="inline-flex rounded-lg border border-gray-300 bg-white p-1">
              {(Object.keys(MESSAGES) as MessageKey[]).map((key) => {
                const Icon = key === "video" ? Video : ImageIcon;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={message === key}
                    onClick={() => {
                      setMessage(key);
                      setNotice("");
                      setError("");
                    }}
                    className={`flex items-center gap-2 rounded-md px-5 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60 ${message === key ? "bg-[#7A1020] text-white" : "text-gray-700 hover:bg-gray-100"}`}
                  >
                    <Icon className="h-4 w-4" /> {MESSAGES[key].label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="border-0 shadow-md">
              <CardContent className="p-4 sm:p-5">
                <h2 className="text-lg font-semibold text-gray-900">Send to chosen numbers</h2>
                <label htmlFor="numbers" className="mt-1 block text-sm text-gray-600">
                  One per line, or separated by commas. Up to 100.
                </label>
                <textarea id="numbers" rows={5} value={numbers} onChange={(e) => setNumbers(e.target.value)} placeholder="9876543210" className={`mt-3 ${inputCls}`} />
                {custom.invalid.length > 0 && <p className="mt-2 text-sm text-red-700 break-words">Can&apos;t read: {custom.invalid.slice(0, 10).join(", ")}</p>}
                <Button className={`mt-3 ${primaryCls}`} disabled={cannotSend || custom.phones.length === 0 || custom.invalid.length > 0} onClick={() => setRequest({ message, kind: "custom", numbers, people: custom.phones.length })}>
                  <Send className="h-4 w-4" /> Send to {people(custom.phones.length)}
                </Button>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-md">
              <CardContent className="p-4 sm:p-5">
                <h2 className="text-lg font-semibold text-gray-900">Send to old contacts</h2>
                <dl className="mt-3 space-y-1 text-sm text-gray-700">
                  {(
                    [
                      ["In the list", status?.counts.contacts],
                      [`Already sent the ${mediaWord}`, status?.counts.messaged],
                      ["Already registered this season (skipped)", status?.counts.registered],
                      ["Failed", status?.counts.failed],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4">
                      <dt>{label}</dt>
                      <dd className="tabular-nums">{value?.toLocaleString("en-IN") ?? "…"}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between gap-4 border-t border-gray-200 pt-1 font-semibold text-gray-900">
                    <dt>Still to send</dt>
                    <dd className="tabular-nums">{status ? waiting.toLocaleString("en-IN") : "…"}</dd>
                  </div>
                </dl>
                {!!status?.counts.waitingGotOther && (
                  <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">
                    {people(status.counts.waitingGotOther)} of these already got the {message === "video" ? "poster" : "video"}. Sending now gives them a second message.
                  </p>
                )}
                <label htmlFor="limit" className="mt-4 block text-sm font-medium text-gray-700">
                  How many now? Leave empty for everyone.
                </label>
                <input id="limit" inputMode="numeric" value={limit} onChange={(e) => setLimit(e.target.value)} className={`mt-1 max-w-[140px] ${inputCls}`} />
                {!limitOk && <p className="mt-1 text-sm text-red-700">Enter a whole number above 0.</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button className={primaryCls} disabled={cannotSend || waiting === 0 || !limitOk} onClick={() => setRequest({ message, kind: "campaign", limit: limitNumber, people: Math.min(limitNumber ?? waiting, waiting) })}>
                    <Send className="h-4 w-4" /> Send to {people(limitOk ? Math.min(limitNumber ?? waiting, waiting) : 0)}
                  </Button>
                  {!!status?.counts.failed && (
                    <Button variant="outline" disabled={cannotSend} onClick={() => setRequest({ message, kind: "retry", limit: null, people: status.counts.failed })}>
                      Retry {status.counts.failed} failed
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-md">
              <CardContent className="p-4 sm:p-5">
                <h2 className="text-lg font-semibold text-gray-900">Add old contacts</h2>
                <label htmlFor="contacts" className="mt-1 block text-sm text-gray-600">
                  One person per line: name, phone. Or choose a CSV file. This doesn&apos;t send anything.
                </label>
                <textarea id="contacts" rows={5} value={contactsText} onChange={(e) => setContactsText(e.target.value)} placeholder="Name, 9876543210" className={`mt-3 ${inputCls}`} />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="file"
                    accept=".csv,.txt"
                    aria-label="Choose a CSV file of contacts"
                    className="max-w-full text-sm text-gray-700"
                    onChange={async (e) => {
                      const input = e.target;
                      const file = input.files?.[0];
                      if (file) setContactsText(await file.text());
                      input.value = "";
                    }}
                  />
                  <Button variant="outline" disabled={busy !== null || !contactsText.trim()} onClick={importContacts}>
                    {busy === "import" ? "Adding…" : "Add to the list"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-md">
              <CardContent className="p-4 sm:p-5">
                <h2 className="text-lg font-semibold text-gray-900">The message</h2>
                <div className="mt-3 rounded-lg bg-[#E5DDD5] p-3">
                  <div className="max-h-60 overflow-y-auto rounded-lg bg-white p-3 text-sm text-gray-900">
                    <p className="mb-2 rounded bg-gray-100 px-2 py-1 text-xs text-gray-600 break-words">{label}: {status?.media ? status.media.fileName : `the template's own ${mediaWord}`}</p>
                    <p className="whitespace-pre-wrap">{status?.template?.body.replace(/\*(.+?)\*/g, "$1") ?? "…"}</p>
                    {status?.template?.footer && <p className="mt-2 text-xs text-gray-500">{status.template.footer}</p>}
                    {status?.template?.button && (
                      <p className="mt-2 border-t border-gray-200 pt-2 text-center font-medium text-emerald-700 break-words">
                        {status.template.button.text}
                        <span className="block text-xs font-normal text-gray-500">{status.template.button.url}</span>
                      </p>
                    )}
                  </div>
                </div>
                {status?.media?.expired && <p className="mt-2 text-sm text-red-700">This {mediaWord} has expired on WhatsApp. Upload it again.</p>}
                <input
                  ref={mediaInput}
                  type="file"
                  accept={accept}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) uploadMedia(file);
                  }}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="outline" className="gap-2" disabled={busy !== null || cannotSend} onClick={() => mediaInput.current?.click()}>
                    <Upload className="h-4 w-4" /> {busy === "media" ? "Please wait…" : `Use another ${mediaWord} (${media === "video" ? "MP4" : "JPG or PNG"}, up to ${maxMb} MB)`}
                  </Button>
                  {status?.media && (
                    <Button variant="outline" disabled={busy !== null || cannotSend} onClick={resetMedia}>
                      Use the template&apos;s {mediaWord}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="mt-8 mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Message log</h2>
              <p className="text-sm text-gray-600">Accepted means WhatsApp took the message, but has not said that it was delivered.</p>
              {status?.delivery === "on" && (
                <p className="mt-1 text-sm font-medium text-gray-800">
                  Delivered {summary.delivered} (read {summary.read}) · Not delivered {summary.undelivered} · No delivery update {summary.waiting}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="gap-2" onClick={loadLogs}>
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </Button>
              <Button asChild variant="outline" size="sm" className="gap-2">
                <a href={`/api/admin/whatsapp/logs?format=csv&${filterQuery}`}>
                  <Download className="h-3.5 w-3.5" /> Download CSV
                </a>
              </Button>
            </div>
          </div>
          {(status?.delivery === "off" || status?.delivery === "no-secret") && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              {status.delivery === "off" ? (
                <>
                  <span>Delivery updates are off, so this log can&apos;t show who received the message.</span>
                  <Button size="sm" className={primaryCls} disabled={busy !== null} onClick={turnOnDelivery}>
                    {busy === "delivery" ? "Please wait…" : "Turn on delivery updates"}
                  </Button>
                </>
              ) : (
                <span>To see who received the message, add WHATSAPP_APP_SECRET to the server&apos;s env file and restart the site.</span>
              )}
            </div>
          )}
          <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select aria-label="Message" value={logMessage} onChange={(e) => (setPage(1), setLogMessage(e.target.value))} className={inputCls}>
              <option value="">Video and poster</option>
              <option value="video">Video</option>
              <option value="poster">Poster</option>
            </select>
            <input aria-label="Search the log" placeholder="Search name or number" value={search} onChange={(e) => (setPage(1), setSearch(e.target.value))} className={inputCls} />
            <select aria-label="Result" value={logStatus} onChange={(e) => (setPage(1), setLogStatus(e.target.value))} className={inputCls}>
              <option value="">All results</option>
              {(Object.keys(RESULT_LABELS) as Result[]).map((s) => (
                <option key={s} value={s}>
                  {s === "waiting" ? "No delivery update yet" : s === "delivered" ? "Delivered (read or not)" : RESULT_LABELS[s]}
                </option>
              ))}
            </select>
            <select aria-label="Sent to" value={logKind} onChange={(e) => (setPage(1), setLogKind(e.target.value))} className={inputCls}>
              <option value="">Old contacts and chosen numbers</option>
              <option value="campaign">Old contacts</option>
              <option value="custom">Chosen numbers</option>
            </select>
          </div>
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    {["When", "Message", "Name", "Phone", "Result", "Details", "Sent by"].map((h) => (
                      <th key={h} className="px-4 py-3 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {logs.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-gray-500">
                        No messages found.
                      </td>
                    </tr>
                  )}
                  {logs.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 whitespace-nowrap text-gray-600">{formatIstDateTime(r.created_at)}</td>
                      <td className="px-4 py-3 text-gray-700">{messageLabel(r.template)}</td>
                      <td className="px-4 py-3 text-gray-900">{r.name || (r.kind === "custom" ? "Chosen number" : "—")}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-gray-700">+{r.phone}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${RESULT_STYLES[resultOf(r)]}`}>{RESULT_LABELS[resultOf(r)]}</span>
                      </td>
                      <td className="px-4 py-3 min-w-[200px] text-gray-600">{r.read_at ? `Read ${formatIstDateTime(r.read_at)}` : r.delivered_at ? `Delivered ${formatIstDateTime(r.delivered_at)}` : failureReason(r.error_code, r.error_message)}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-gray-600">{r.sent_by}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
          <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
            <span>
              {logTotal} message{logTotal === 1 ? "" : "s"} · Page {page} of {logPages}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button variant="outline" size="sm" disabled={page >= logPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        </div>
      </div>

      {!cautionAccepted && <CautionDialog onAccept={() => setCautionAccepted(true)} onLeave={() => router.push("/admin")} />}
      {request && (
        <SendDialog
          request={request}
          onClose={closeDialog}
          onStarted={() => {
            if (request.kind === "custom") setNumbers("");
            setRequest(null);
            setNotice("");
            setError("");
            loadStatus();
            setTimeout(loadLogs, 1000);
          }}
        />
      )}
    </div>
  );
}
