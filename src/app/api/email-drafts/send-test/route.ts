import nodemailer from "nodemailer";
import { DEMO_PROFILE_ID } from "@/lib/profile";
import { profileDatabaseConfig } from "@/lib/profile-store";
import { deliverTestMessage, getTestSmtpConfig } from "@/lib/test-email";
import { sendTestAndTrack, updateOutreachStatus } from "@/lib/outreach";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Cross-origin test sends are not allowed." }, { status: 403 });
  const config = getTestSmtpConfig(process.env);
  if (!config) return Response.json({ error: "Test sending is disabled. Configure a Mailtrap Sandbox or Ethereal SMTP account and TEST_EMAIL_TO." }, { status: 503 });
  const db = profileDatabaseConfig();
  if (!db) return Response.json({ error: "Test sends require a saved Supabase draft. Configure Supabase first." }, { status: 503 });
  let input: { draft_id?: unknown; recipient?: unknown };
  try { input = await request.json() as typeof input; }
  catch { return Response.json({ error: "Choose a saved draft to test." }, { status: 400 }); }
  if (typeof input.draft_id !== "string" || !/^[0-9a-f-]{36}$/i.test(input.draft_id)) return Response.json({ error: "Choose a valid saved draft." }, { status: 400 });
  try {
    const response = await fetch(`${db.url}/rest/v1/email_drafts?id=eq.${input.draft_id}&profile_id=eq.${DEMO_PROFILE_ID}&select=subject,body`, {
      headers: { apikey: db.key, Authorization: `Bearer ${db.key}` }, cache: "no-store",
    });
    if (!response.ok) throw new Error("Draft lookup failed.");
    const drafts = await response.json() as { subject: string; body: string }[];
    if (!drafts[0]) return Response.json({ error: "Saved draft not found for the demo profile." }, { status: 404 });
    const { subject, body } = drafts[0];
    const transport = nodemailer.createTransport({ host: config.host, port: config.port, secure: config.secure, requireTLS: !config.secure, auth: { user: config.user, pass: config.password } });
    const { tracked } = await sendTestAndTrack(input.draft_id,
      () => deliverTestMessage(config, subject, body, input.recipient, message => transport.sendMail(message)),
      (draftId, status) => updateOutreachStatus(db, draftId, status));
    return Response.json({ sent: true, tracked, recipient: config.recipient, message: tracked
      ? `Test email sent to ${config.recipient}; the tracker now says Test sent.`
      : `The sandbox accepted a test email to ${config.recipient}, but the tracker could not update. Refresh the tracker and check the Phase 6 migration.` });
  } catch (error) {
    if (error instanceof Error && error.message.includes("server-configured test inbox")) return Response.json({ error: error.message }, { status: 400 });
    return Response.json({ error: "The sandbox test email could not be sent. Check the sandbox SMTP settings." }, { status: 502 });
  }
}
