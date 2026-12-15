// Signs the browser in as a fake admin, for `bun run dev:local` only.
// This lives outside `apps/` so that it is never part of a deployed build.
import { createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:http";

import { account, session, user } from "@chihuahua/db/schema";
import type { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";

const DAY_MS = 24 * 60 * 60 * 1000;
const ADMIN_ID = "dev-admin";

function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing from .env`);
  return value;
}

function encode(value: object) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

async function createAdminSession(pglite: PGlite, adminGroup: string) {
  const db = drizzle({ client: pglite });
  const now = new Date();
  const timestamps = { createdAt: now, updatedAt: now };
  const email = "dev-admin@example.com";

  await db
    .insert(user)
    .values({
      id: ADMIN_ID,
      name: "Dev Admin",
      email,
      full_email: email,
      emailVerified: true,
      ...timestamps,
    })
    .onConflictDoNothing();

  // The server reads the admin group from this stored token, as it does after a real login.
  const payload = { sub: ADMIN_ID, groups: [adminGroup] };
  const token = {
    accessToken: `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}.unsigned`,
    accessTokenExpiresAt: new Date(now.getTime() + 365 * DAY_MS),
  };
  await db
    .insert(account)
    .values({
      id: `${ADMIN_ID}-account`,
      accountId: ADMIN_ID,
      providerId: "keycloak",
      userId: ADMIN_ID,
      ...token,
      ...timestamps,
    })
    .onConflictDoUpdate({ target: account.id, set: token });

  const sessionToken = randomUUID();
  await db.insert(session).values({
    id: randomUUID(),
    token: sessionToken,
    userId: ADMIN_ID,
    expiresAt: new Date(now.getTime() + 7 * DAY_MS),
    ...timestamps,
  });
  return sessionToken;
}

export function startDevLogin(pglite: PGlite, port: number) {
  const secret = requireEnv("BETTER_AUTH_SECRET");
  const adminGroup = requireEnv("ADMIN_GROUP");
  const webUrl = requireEnv("BETTER_AUTH_URL");

  const server = createServer((request, response) => {
    if (request.method !== "GET" || request.url !== "/") {
      response.writeHead(404).end();
      return;
    }
    createAdminSession(pglite, adminGroup)
      .then((token) => {
        const signature = createHmac("sha256", secret).update(token).digest("base64");
        const value = encodeURIComponent(`${token}.${signature}`);
        // Browsers share `localhost` cookies across ports, so the API receives this one too.
        response.writeHead(302, {
          "Set-Cookie": `better-auth.session_token=${value}; Path=/; HttpOnly; SameSite=Lax`,
          Location: new URL("/dashboard", webUrl).href,
        });
        response.end();
      })
      .catch((error: unknown) => {
        console.error("Dev login failed:", error);
        response.writeHead(500).end("Dev login failed. See the terminal for details.");
      });
  });
  // Only this computer can reach the login page.
  server.listen(port, "127.0.0.1", () => {
    console.log(`Sign in as a fake admin at http://localhost:${port}`);
  });
}
