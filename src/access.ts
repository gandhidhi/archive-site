import type { MiddlewareHandler } from "hono";
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { AppEnv } from "./types";

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

/**
 * 管理画面の入口。
 * Cloudflare Access がログインを済ませ、`Cf-Access-Jwt-Assertion` に署名つきの JWT を付けて送ってくる。
 * Access の設定漏れに備えて、Worker 側でもその JWT を検証する。
 */
export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const { ACCESS_TEAM_DOMAIN: team, ACCESS_AUD: aud, DEV_ADMIN } = c.env;

  if (!team || !aud) {
    if (DEV_ADMIN === "1") {
      c.set("adminEmail", "dev@localhost");
      return next();
    }
    return c.text("管理画面の設定（ACCESS_TEAM_DOMAIN / ACCESS_AUD）がありません。", 500);
  }

  const token = c.req.header("Cf-Access-Jwt-Assertion");
  if (!token) return c.text("ログインが必要です。", 401);

  const issuer = `https://${team}`;
  let jwks = jwksCache.get(issuer);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
    jwksCache.set(issuer, jwks);
  }
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer, audience: aud });
    c.set("adminEmail", typeof payload.email === "string" ? payload.email : "");
  } catch {
    return c.text("ログインを確認できませんでした。", 403);
  }
  return next();
};
