import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  API_BASE_URL: z.string().url().default("http://localhost:4000"),
  FRONTEND_ORIGIN: z.string().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
  OWNER_LOGIN_SECRET: z.string().min(8, "OWNER_LOGIN_SECRET must be at least 8 characters").default("rumsha_owner_secure_secret_2026"),

  // Storage integrations (Cloudinary active, S3 standby)
  STORAGE_PROVIDER: z.enum(["cloudinary", "s3"]).default("cloudinary"),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),
  CLOUDINARY_API_KEY_SECRET: z.string().optional().default(""),
  CLOUDINARY_FOLDER: z.string().optional().default("glamup-portfolio"),
  STORAGE_BUCKET: z.string().optional().default("glamup-portfolio"),
  STORAGE_ENDPOINT: z.string().optional().default(""),
  STORAGE_ACCESS_KEY_ID: z.string().optional().default(""),
  STORAGE_SECRET_ACCESS_KEY: z.string().optional().default(""),
  STORAGE_PUBLIC_BASE_URL: z.string().optional().default("https://cdn.glamup.example.com"),

  // OTP & Communication integrations (Nodemailer email active, SMS standby)
  OTP_PROVIDER: z.enum(["email", "mock", "sms"]).default("email"),
  OTP_API_KEY: z.string().optional().default(""),
  SMTP_HOST: z.string().optional().default("smtp.ethereal.email"),
  SMTP_PORT: z.coerce.number().optional().default(587),
  SMTP_SECURE: z.coerce.boolean().optional().default(false),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  SMTP_FROM: z.string().optional().default('"Glamup With Rumsha" <no-reply@glamup.example.com>'),
});

export type Env = z.infer<typeof envSchema>;

function validateEnv(): Env {
  // In test mode, provide dummy fallbacks if not set
  const isTest = process.env.NODE_ENV === "test";
  const rawEnv = {
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL || (isTest ? "postgresql://postgres:postgres@localhost:5432/glamup_test" : process.env.DATABASE_URL),
    SESSION_SECRET: process.env.SESSION_SECRET || (isTest ? "test_session_secret_at_least_32_characters_long" : process.env.SESSION_SECRET),
  };

  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const errorDetails = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    console.error("Environment configuration error:\n" + errorDetails);
    throw new Error("Invalid environment configuration. Check required variables.");
  }

  return parsed.data;
}

export const env = validateEnv();
