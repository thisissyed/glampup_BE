import dns from "dns";
import { logger } from "../utils/logger.js";

const publicResolver = new dns.promises.Resolver();
publicResolver.setServers(["8.8.8.8", "1.1.1.1"]);

const originalLookup = dns.lookup;

// Fallback resolver for environments where local ISP / router DNS rejects neon.tech domains
// @ts-ignore
dns.lookup = (hostname: string, options: any, callback?: any) => {
  const cb = typeof options === "function" ? options : callback;
  const opts = typeof options === "object" ? options : {};

  if (typeof hostname === "string" && hostname.includes("neon.tech")) {
    publicResolver
      .resolve4(hostname)
      .then((addresses) => {
        if (addresses && addresses.length > 0) {
          if (opts.all) {
            cb(null, addresses.map((a) => ({ address: a, family: 4 })));
          } else {
            cb(null, addresses[0], 4);
          }
        } else {
          originalLookup(hostname, options, callback);
        }
      })
      .catch((err) => {
        logger.debug({ hostname, err: err.message }, "Public DNS fallback failed, trying default OS lookup");
        originalLookup(hostname, options, callback);
      });
  } else {
    originalLookup(hostname, options, callback);
  }
};
