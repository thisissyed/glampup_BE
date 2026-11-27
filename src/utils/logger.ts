import pino from "pino";
import { env } from "../config/env.js";

const isDev = process.env.NODE_ENV === "development" || env.NODE_ENV === "development";
const isTest = process.env.NODE_ENV === "test" || env.NODE_ENV === "test";

export const logger = pino({
  level: isTest ? "silent" : isDev ? "debug" : "info",
  transport:
    isDev && !isTest
      ? {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:HH:MM:ss",
            ignore: "pid,hostname",
          },
        }
      : undefined,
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
      "internal_notes",
    ],
    remove: true,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});
