import pino from "pino";
import { env } from "../config/env.js";

export const logger = pino({
  level: env.NODE_ENV === "production" ? "info" : "debug",
  redact: {
    paths: [
      "req.headers.cookie",
      "req.headers.authorization",
      "password",
      "secret",
      "token",
      "otp",
      "accessToken",
      "internalNotes",
      "internal_notes"
    ],
    remove: true
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});
