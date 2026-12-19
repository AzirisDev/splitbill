import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../env.ts";

/**
 * Requests that change something must come from our own pages. Stops another website
 * from using your Access cookie to act as you (CSRF), e.g. creating bills.
 */
export const sameOrigin: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.req.method === "GET" || c.req.method === "HEAD") return next();
  if (c.req.header("origin") !== new URL(c.req.url).origin) return c.json({ error: "Bad origin" }, 403);
  return next();
};
