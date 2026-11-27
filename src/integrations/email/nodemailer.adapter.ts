import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";

export interface SendOtpEmailResult {
  messageId: string;
  previewUrl?: string | false;
}

export class NodemailerAdapter {
  private transporter: Transporter | null = null;

  constructor() {
    this.initTransporter();
  }

  private initTransporter(): void {
    const isTest = process.env.NODE_ENV === "test" || env.NODE_ENV === "test";
    if (env.SMTP_USER && env.SMTP_PASS && !isTest) {
      this.transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        },
      });
    } else {
      // In test or when credentials are not configured, use jsonTransport to avoid network timeouts
      this.transporter = nodemailer.createTransport({
        jsonTransport: true,
      });
    }
  }

  async sendOtpEmail(toEmail: string, otpCode: string): Promise<SendOtpEmailResult> {
    if (!this.transporter) {
      this.initTransporter();
    }

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <h2 style="color: #b76e79; margin-top: 0;">Glamup With Rumsha</h2>
        <p style="font-size: 16px; color: #333;">Your verification code is:</p>
        <div style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #111; padding: 12px 0; text-align: center; background-color: #fbfbfb; border-radius: 4px;">
          ${otpCode}
        </div>
        <p style="font-size: 14px; color: #666; margin-top: 16px;">This OTP will expire in 5 minutes. Please do not share this code with anyone.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;" />
        <p style="font-size: 12px; color: #999;">Glamup With Rumsha — Independent Makeup Artist Platform</p>
      </div>
    `;

    const mailOptions = {
      from: env.SMTP_FROM,
      to: toEmail,
      subject: `Your Glamup Verification Code: ${otpCode}`,
      text: `Your Glamup With Rumsha verification code is: ${otpCode}. It expires in 5 minutes.`,
      html: htmlContent,
    };

    try {
      const info = await this.transporter!.sendMail(mailOptions);
      logger.info({ to: toEmail, messageId: info.messageId }, "OTP email dispatched successfully via Nodemailer");

      const previewUrl = nodemailer.getTestMessageUrl(info);
      return {
        messageId: info.messageId,
        previewUrl,
      };
    } catch (error) {
      logger.error({ err: error, to: toEmail }, "Failed to send OTP email via Nodemailer");
      throw error;
    }
  }
}

export const nodemailerAdapter = new NodemailerAdapter();
