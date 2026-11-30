import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";

export interface SendOtpEmailResult {
  messageId: string;
  previewUrl?: string | false;
}

export interface AdminBookingNotificationInput {
  bookingId: string;
  bookingReference: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  serviceName: string;
  eventStartsAt: Date;
  eventAddress: string;
  peopleCount: number;
  customerNotes?: string | null;
  adminEmail?: string;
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
      logger.info({ to: toEmail, messageId: info.messageId }, "[EMAIL] OTP email dispatched successfully via Nodemailer");

      const previewUrl = nodemailer.getTestMessageUrl(info);
      return {
        messageId: info.messageId,
        previewUrl,
      };
    } catch (error) {
      logger.error({ err: error, to: toEmail }, "[EMAIL] Failed to send OTP email via Nodemailer");
      throw error;
    }
  }

  async sendAdminNewBookingNotification(details: AdminBookingNotificationInput): Promise<SendOtpEmailResult> {
    if (!this.transporter) {
      this.initTransporter();
    }

    const recipient = details.adminEmail || "rumsha@glamup.com";
    const formattedDate = details.eventStartsAt.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "full",
      timeStyle: "short",
    });

    const dashboardUrl = `${env.FRONTEND_ORIGIN}/dashboard/bookings/${details.bookingId}`;

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 32px; border: 1px solid #eae0d5; border-radius: 16px; background-color: #fcfbf9; color: #4a0e17;">
        <div style="text-align: center; margin-bottom: 24px;">
          <span style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.25em; color: #8c3a45; font-weight: 600;">Booking Concierge Alert</span>
          <h1 style="font-size: 24px; margin: 8px 0; color: #4a0e17; font-family: serif;">New Client Booking Request</h1>
          <div style="display: inline-block; padding: 6px 14px; background-color: #eae0d5; border-radius: 20px; font-size: 12px; font-weight: bold; letter-spacing: 1px; color: #4a0e17;">
            ${details.bookingReference}
          </div>
        </div>

        <p style="font-size: 14px; line-height: 1.6; color: #555;">
          A new booking inquiry has been placed on your website. Here are the appointment parameters:
        </p>

        <table style="width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 13px; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #f0e6dc;">
          <tbody>
            <tr style="border-bottom: 1px solid #f5efe6;">
              <td style="padding: 12px 16px; font-weight: 600; color: #8c3a45; width: 35%;">Client Name:</td>
              <td style="padding: 12px 16px; color: #222;"><strong>${details.customerName}</strong></td>
            </tr>
            <tr style="border-bottom: 1px solid #f5efe6;">
              <td style="padding: 12px 16px; font-weight: 600; color: #8c3a45;">Phone / WhatsApp:</td>
              <td style="padding: 12px 16px; color: #222;"><a href="tel:${details.customerPhone}" style="color: #4a0e17; text-decoration: none; font-weight: 600;">${details.customerPhone}</a></td>
            </tr>
            <tr style="border-bottom: 1px solid #f5efe6;">
              <td style="padding: 12px 16px; font-weight: 600; color: #8c3a45;">Client Email:</td>
              <td style="padding: 12px 16px; color: #222;">${details.customerEmail || "Not provided"}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f5efe6;">
              <td style="padding: 12px 16px; font-weight: 600; color: #8c3a45;">Service Requested:</td>
              <td style="padding: 12px 16px; color: #222;"><strong>${details.serviceName}</strong></td>
            </tr>
            <tr style="border-bottom: 1px solid #f5efe6;">
              <td style="padding: 12px 16px; font-weight: 600; color: #8c3a45;">Event Date & Time:</td>
              <td style="padding: 12px 16px; color: #222;">${formattedDate}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f5efe6;">
              <td style="padding: 12px 16px; font-weight: 600; color: #8c3a45;">Venue Location:</td>
              <td style="padding: 12px 16px; color: #222;">${details.eventAddress}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f5efe6;">
              <td style="padding: 12px 16px; font-weight: 600; color: #8c3a45;">Guest / Look Count:</td>
              <td style="padding: 12px 16px; color: #222;">${details.peopleCount} Person(s)</td>
            </tr>
            <tr>
              <td style="padding: 12px 16px; font-weight: 600; color: #8c3a45;">Client Notes:</td>
              <td style="padding: 12px 16px; color: #222; font-style: italic;">${details.customerNotes || "None provided"}</td>
            </tr>
          </tbody>
        </table>

        <div style="text-align: center; margin: 28px 0 16px 0;">
          <a href="${dashboardUrl}" style="display: inline-block; padding: 14px 28px; background-color: #4a0e17; color: #ffffff; text-decoration: none; border-radius: 30px; font-size: 13px; font-weight: bold; letter-spacing: 0.1em; text-transform: uppercase;">
            Open Booking & Send Quote →
          </a>
        </div>

        <p style="font-size: 11px; text-align: center; color: #888; margin-top: 24px;">
          Glamup With Rumsha · Automated Administrative Notification System
        </p>
      </div>
    `;

    const mailOptions = {
      from: env.SMTP_FROM,
      to: recipient,
      subject: `✨ New Booking Request: ${details.bookingReference} — ${details.customerName} (${details.serviceName})`,
      text: `New Booking Request Received!\n\nReference: ${details.bookingReference}\nClient: ${details.customerName} (${details.customerPhone})\nService: ${details.serviceName}\nDate: ${formattedDate}\nVenue: ${details.eventAddress}\n\nView in dashboard: ${dashboardUrl}`,
      html: htmlContent,
    };

    try {
      const info = await this.transporter!.sendMail(mailOptions);
      logger.info(
        {
          to: recipient,
          bookingReference: details.bookingReference,
          bookingId: details.bookingId,
          messageId: info.messageId,
        },
        "[EMAIL] Admin new booking notification email dispatched successfully"
      );

      const previewUrl = nodemailer.getTestMessageUrl(info);
      return {
        messageId: info.messageId,
        previewUrl,
      };
    } catch (error) {
      logger.error(
        { err: error, to: recipient, bookingReference: details.bookingReference },
        "[EMAIL] Failed to dispatch admin new booking notification email"
      );
      // Non-fatal: do not block booking transaction
      return {
        messageId: "failed",
        previewUrl: false,
      };
    }
  }
}

export const nodemailerAdapter = new NodemailerAdapter();
