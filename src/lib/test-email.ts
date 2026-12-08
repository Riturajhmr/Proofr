import type { SendMailOptions } from "nodemailer";

export type TestSmtpConfig = { host: string; port: number; user: string; password: string; from: string; recipient: string; secure: boolean };
export type TestEnvironment = Record<string, string | undefined>;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const allowedPorts: Record<string, number[]> = { "sandbox.smtp.mailtrap.io": [2525, 587], "smtp.ethereal.email": [465, 587] };

export function validEmail(value: string): boolean {
  return value.length <= 254 && emailPattern.test(value);
}

export function getTestSmtpConfig(env: TestEnvironment): TestSmtpConfig | null {
  const host = env.SMTP_HOST?.trim().toLowerCase() ?? "";
  const port = Number(env.SMTP_PORT);
  const user = env.SMTP_USER?.trim() ?? "";
  const password = env.SMTP_PASSWORD ?? "";
  const from = env.SMTP_FROM?.trim() ?? "";
  const recipient = env.TEST_EMAIL_TO?.trim() ?? "";
  if (!allowedPorts[host]?.includes(port) || !user || !password || !validEmail(from) || !validEmail(recipient)) return null;
  return { host, port, user, password, from, recipient, secure: port === 465 };
}

export function safeTestRecipient(config: TestSmtpConfig, supplied: unknown): string {
  if (supplied !== undefined && supplied !== null && supplied !== "" &&
      (typeof supplied !== "string" || supplied.trim().toLowerCase() !== config.recipient.toLowerCase())) {
    throw new Error("The recipient must be the server-configured test inbox.");
  }
  return config.recipient;
}

export function buildTestMessage(config: TestSmtpConfig, subject: string, body: string, suppliedRecipient?: unknown): SendMailOptions {
  return {
    from: config.from,
    to: safeTestRecipient(config, suppliedRecipient),
    subject: `TEST ONLY: ${subject}`,
    text: body,
  };
}

export async function deliverTestMessage(
  config: TestSmtpConfig,
  subject: string,
  body: string,
  suppliedRecipient: unknown,
  deliver: (message: SendMailOptions) => Promise<unknown>,
): Promise<void> {
  await deliver(buildTestMessage(config, subject, body, suppliedRecipient));
}
