import "server-only";

import nodemailer from "nodemailer";

/**
 * Outgoing email from SalesRescue itself (password reset codes). Uses an SMTP mailbox,
 * for example a Hostinger one: SMTP_HOST=smtp.hostinger.com, SMTP_PORT=465,
 * SMTP_USER=no-reply@salesrescue.com, SMTP_PASS=…, MAIL_FROM="SalesRescue <no-reply@salesrescue.com>".
 */
/** Where owners' replies go. */
export const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || "support@salesrescue.com";

export function mailConfigured(): boolean {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

export async function sendMail(input: { to: string; subject: string; text: string; html?: string }): Promise<void> {
  if (!mailConfigured()) throw new Error("MAIL_NOT_CONFIGURED");
  const port = Number(process.env.SMTP_PORT || 465);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.hostinger.com",
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
  });
  await transport.sendMail({
    from: process.env.MAIL_FROM || `SalesRescue <${process.env.SMTP_USER}>`,
    to: input.to,
    replyTo: SUPPORT_EMAIL,
    subject: input.subject,
    text: input.text,
    html: input.html,
  });
}
