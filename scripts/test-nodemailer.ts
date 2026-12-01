import nodemailer from "nodemailer";
import { env } from "../src/config/env.js";
import { logger } from "../src/utils/logger.js";

const DEFAULT_TEST_EMAIL = "kkaifshaikh.27@gmail.com";

async function runNodemailerTest(): Promise<void> {
  const toEmail = process.argv[2] || DEFAULT_TEST_EMAIL;
  const isImplicitTls = env.SMTP_PORT === 465 ? true : env.SMTP_SECURE;

  logger.info(
    {
      to: toEmail,
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: isImplicitTls,
      user: env.SMTP_USER,
      from: env.SMTP_FROM,
    },
    "[EMAIL TEST] Initializing Nodemailer SMTP transport..."
  );

  if (!env.SMTP_USER || !env.SMTP_PASS) {
    throw new Error("SMTP_USER and SMTP_PASS must be set in .env to run the live Nodemailer test.");
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: isImplicitTls,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });

  logger.info("[EMAIL TEST] Verifying SMTP connection and credentials...");
  await transporter.verify();
  logger.info("[EMAIL TEST] SMTP connection verified successfully.");

  const info = await transporter.sendMail({
    from: env.SMTP_FROM,
    to: toEmail,
    subject: "Glamup With Rumsha — Nodemailer Test Email",
    text: `Hello,\n\nThis is a live Nodemailer SMTP test email sent from the Glamup With Rumsha backend at ${new Date().toISOString()}.\n\nRecipient: ${toEmail}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #eae0d5; border-radius: 12px; background-color: #fcfbf9; color: #4a0e17;">
        <h2 style="margin-top: 0; font-family: serif;">Glamup With Rumsha</h2>
        <p style="font-size: 14px; color: #333;">This is a live <strong>Nodemailer SMTP</strong> test email sent from the backend server.</p>
        <p style="font-size: 13px; color: #666;">Recipient: <strong>${toEmail}</strong></p>
        <p style="font-size: 12px; color: #888;">Timestamp: ${new Date().toISOString()}</p>
      </div>
    `,
  });

  logger.info(
    {
      messageId: info.messageId,
      accepted: info.accepted,
      rejected: info.rejected,
      response: info.response,
    },
    `[EMAIL TEST] Test email dispatched successfully to ${toEmail}`
  );
}

runNodemailerTest().catch((err) => {
  logger.error(
    { err },
    "[EMAIL TEST] Failed to send test email via Nodemailer"
  );
  process.exit(1);
});
