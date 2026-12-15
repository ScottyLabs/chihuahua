// Runs the database, API server, and web app locally without OpenBao or Docker.
// Settings come from the root `.env` file, which Bun loads automatically.
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import { startDevLogin } from "./dev-login.ts";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const databaseUrl = process.env["DATABASE_URL"];

if (!existsSync(path.join(root, ".env")) || !databaseUrl) {
  console.error("Missing local settings. Run `cp .env.example .env`, then try again.");
  process.exit(1);
}

const { hostname, port } = new URL(databaseUrl);
if (hostname !== "127.0.0.1" && hostname !== "localhost") {
  console.error("DATABASE_URL must point to this computer when using `bun run dev:local`.");
  process.exit(1);
}

const pglite = new PGlite(path.join(root, ".pglite"));
await migrate(drizzle({ client: pglite }), {
  migrationsFolder: path.join(root, "packages/db/drizzle"),
});

const pgServer = new PGLiteSocketServer({
  db: pglite,
  port: Number(port || 5432),
  host: "127.0.0.1",
  maxConnections: 20,
});
await pgServer.start();
startDevLogin(pglite, 8081);

const children: ChildProcess[] = [];
let stopping = false;

async function shutdown(code: number) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.pid) continue;
    try {
      // A negative ID stops the whole process group. `vp` does not pass the signal on to Vite.
      process.kill(-child.pid, "SIGTERM");
    } catch {
      // The group has already exited.
    }
  }
  await pgServer.stop();
  await pglite.close();
  process.exit(code);
}

function spawnApp(command: string, args: string[], cwd: string) {
  const child = spawn(command, args, {
    cwd: path.join(root, cwd),
    // Give each app its own process group so that shutdown can stop everything it started.
    detached: true,
    stdio: ["ignore", "inherit", "inherit"],
  });
  children.push(child);
  child.on("exit", (code) => void shutdown(code ?? 1));
}

process.on("SIGINT", () => void shutdown(0));
process.on("SIGTERM", () => void shutdown(0));

spawnApp(
  "bun",
  ["run", "--preload", "./src/instrument.ts", "--watch", "src/server.ts"],
  "apps/server",
);
// Regenerate the API routes and types when controllers change.
spawnApp("bun", ["run", "tsoa:watch"], "apps/server");
spawnApp("bun", ["run", "openapi:watch"], "apps/server");
spawnApp("bunx", ["vp", "dev", "--port", "3000", "--strictPort"], "apps/web");
