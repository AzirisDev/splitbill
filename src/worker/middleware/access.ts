import { createRemoteJWKSet, jwtVerify } from "jose";
import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../env.ts";

/**
 * Host-only routes. Cloudflare Access already blocks strangers at the edge; this
 * verifies the signed JWT Access attaches, so the host API stays locked even if the
 * Access app is misconfigured or someone reaches the Worker another way.
 */
let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
let jwksDomain = "";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export const requireHost: MiddlewareHandler<AppEnv> = async (c, next) => {
  // The dev bypass only ever works on localhost, so setting it in production does nothing.
  if (c.env.DEV_BYPASS_AUTH === "true" && LOCAL_HOSTS.has(new URL(c.req.url).hostname)) return next();

  const team = (c.env.ACCESS_TEAM_DOMAIN ?? "").replace(/\/$/, "");
  if (!team || !c.env.ACCESS_AUD) {
    console.error("ACCESS_TEAM_DOMAIN / ACCESS_AUD secrets are not set");
    return c.json({ error: "Host access is not configured" }, 503); // fail closed
  }

  const token =
    c.req.header("cf-access-jwt-assertion") ?? c.req.header("cookie")?.match(/(?:^|;\s*)CF_Authorization=([^;]+)/)?.[1];
  if (!token) return c.json({ error: "Not authorized" }, 401);

  if (!jwks || jwksDomain !== team) {
    jwks = createRemoteJWKSet(new URL(`${team}/cdn-cgi/access/certs`));
    jwksDomain = team;
  }
  try {
    await jwtVerify(token, jwks, { issuer: team, audience: c.env.ACCESS_AUD });
  } catch {
    return c.json({ error: "Not authorized" }, 401);
  }
  return next();
};
