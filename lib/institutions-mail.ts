// Sends the invitation from the Trust's own mailbox (SMTP_ settings in the env file), one email at a time in the background.
import { logActivity } from "@/lib/activity-log";
import { getPool } from "@/lib/db";
import nodemailer from "nodemailer";

const PAUSE_MS = 5000; // slow on purpose: mail hosts limit bursts
const MAX_FAILURES_IN_A_ROW = 3;
const SENDER_NAME = "Dr. Abdul Shakeel Charitable Trust";

export interface MailJob {
  total: number;
  sent: number;
  failed: number;
  running: boolean;
  stopRequested: boolean;
  message: string | null; // why it stopped early
}
// On globalThis so that all API routes see the same job.
const store = globalThis as unknown as { institutionMailJob?: MailJob };
export const getMailJob = () => store.institutionMailJob ?? null;

export const mailSender = () => (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD ? process.env.SMTP_USER : null);

function transport() {
  const host = process.env.SMTP_HOST!;
  const port = Number(process.env.SMTP_PORT || 465);
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465 && host !== "127.0.0.1", // never send the password unencrypted, except to a test server on this machine
    auth: { user: process.env.SMTP_USER!, pass: process.env.SMTP_PASSWORD! },
    connectionTimeout: 20_000,
    greetingTimeout: 20_000,
    socketTimeout: 60_000,
  });
}

type Outcome = { ok: true } | { ok: false; error: string; sure: boolean; stop: boolean };

async function sendOne(mailer: ReturnType<typeof transport>, to: string, subject: string, text: string): Promise<Outcome> {
  const from = process.env.SMTP_USER!;
  try {
    await mailer.sendMail({ from: { name: SENDER_NAME, address: from }, to: { name: "", address: to }, subject, text, headers: { "List-Unsubscribe": `<mailto:${from}?subject=Unsubscribe>` } });
    return { ok: true };
  } catch (e) {
    const err = e as Error & { code?: string; responseCode?: number; syscall?: string };
    if (err.code === "EAUTH") return { ok: false, sure: true, stop: true, error: "The mailbox login was refused. Check SMTP_USER and SMTP_PASSWORD." };
    // The server said no, or we never got through to it. A connection lost while handing the email over could mean either.
    const sure = !!err.responseCode || err.code === "EDNS" || ["connect", "getaddrinfo"].includes(err.syscall ?? "") || /^(Connection timeout|Greeting never received)/.test(err.message);
    return { ok: false, sure, stop: false, error: err.message.slice(0, 300) };
  }
}

/** One copy to check how it looks. Changes nothing in the list. */
export async function sendTest(to: string, subject: string, text: string): Promise<void> {
  const result = await sendOne(transport(), to, `[Test] ${subject}`, text);
  if (!result.ok) throw new Error(result.error);
}

/** Starts in the background. Throws (and sends nothing) if a send is already running. */
export function startMailJob(ids: number[], subject: string, text: string, admin: { id: number; name: string }): void {
  if (store.institutionMailJob?.running) throw new Error("Emails are already being sent. Wait for that to finish or stop it first.");
  const job: MailJob = { total: ids.length, sent: 0, failed: 0, running: true, stopRequested: false, message: null };
  store.institutionMailJob = job;

  const run = async () => {
    const pool = getPool();
    const mailer = transport();
    let inARow = 0;
    for (const id of ids) {
      if (job.stopRequested || job.message) break;
      // Marked as emailed before sending, and only if still "new": a crash or a second click can never send it twice.
      const [claim] = (await pool.query(`UPDATE institutions SET status = 'emailed', email_error = NULL, updated_by = ?, updated_at = NOW() WHERE id = ? AND status = 'new'`, [admin.name, id])) as any[];
      if (claim.affectedRows !== 1) {
        job.total--;
        continue;
      }
      const [rows] = (await pool.query(`SELECT email FROM institutions WHERE id = ?`, [id])) as any[];
      const result = await sendOne(mailer, rows[0].email, subject, text);
      if (result.ok) {
        job.sent++;
        inARow = 0;
      } else {
        job.failed++;
        inARow++;
        if (result.sure) await pool.query(`UPDATE institutions SET status = 'new', email_error = ? WHERE id = ? AND status = 'emailed'`, [result.error, id]);
        else await pool.query(`UPDATE institutions SET email_error = ? WHERE id = ?`, [`Not sure if this was sent: ${result.error}`.slice(0, 500), id]);
        if (result.stop) job.message = result.error;
        else if (inARow >= MAX_FAILURES_IN_A_ROW) job.message = `Stopped after ${MAX_FAILURES_IN_A_ROW} failures in a row. Last one: ${result.error}`;
      }
      if (job.sent + job.failed < job.total) await new Promise((r) => setTimeout(r, PAUSE_MS));
    }
  };
  void run()
    .catch((e) => {
      console.error("Institution mail error:", e);
      job.message ||= "Stopped because of a server error. Check the list before continuing.";
    })
    .finally(async () => {
      if (job.stopRequested) job.message ||= `Stopped by an admin with ${job.total - job.sent - job.failed} left.`;
      job.running = false;
      await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, action: "institution.email_finished", details: { sent: job.sent, failed: job.failed, note: job.message } });
    });
}
