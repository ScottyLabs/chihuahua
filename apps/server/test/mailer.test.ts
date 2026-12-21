import { SMTPServer } from "smtp-server";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { env } from "../src/env.ts";

interface Received {
  from: string;
  to: string[];
  user: string | undefined;
  raw: string;
}

const received: Received[] = [];
let port = 0;

// A local mail server that records what it receives, so that nothing is really sent.
// It encrypts with smtp-server's built-in test certificate.
const server = new SMTPServer({
  secure: false,
  logger: false,
  onAuth: (auth, _session, callback) => {
    if (auth.username === "tester" && auth.password === "secret") {
      callback(null, { user: auth.username });
    } else {
      callback(new Error("Invalid login"));
    }
  },
  onData: (stream, session, callback) => {
    let raw = "";
    stream.on("data", (chunk: Buffer) => {
      raw += chunk.toString();
    });
    stream.on("end", () => {
      received.push({
        from: session.envelope.mailFrom ? session.envelope.mailFrom.address : "",
        to: session.envelope.rcptTo.map(({ address }) => address),
        user: typeof session.user === "string" ? session.user : undefined,
        raw,
      });
      callback();
    });
  },
});

// A server that cannot encrypt, which the mailer must refuse to send a password to.
const unencryptedServer = new SMTPServer({
  secure: false,
  allowInsecureAuth: true,
  disabledCommands: ["STARTTLS"],
  logger: false,
  onAuth: (_auth, _session, callback) => callback(null, { user: "tester" }),
});
let unencryptedPort = 0;

async function listen(smtpServer: SMTPServer) {
  await new Promise<void>((resolve) => smtpServer.listen(0, "127.0.0.1", resolve));
  const address = smtpServer.server.address();
  return typeof address === "object" && address ? address.port : 0;
}

beforeAll(async () => {
  // Trust the test certificate. Each test file runs separately, so this stays in this file.
  process.env["NODE_TLS_REJECT_UNAUTHORIZED"] = "0";
  port = await listen(server);
  unencryptedPort = await listen(unencryptedServer);
});

afterAll(async () => {
  delete process.env["NODE_TLS_REJECT_UNAUTHORIZED"];
  await new Promise<void>((resolve) => server.close(resolve));
  await new Promise<void>((resolve) => unencryptedServer.close(resolve));
});

afterEach(() => {
  received.length = 0;
  vi.resetModules();
});

/** Load the mailer with the given settings, as if the server had started with them. */
async function loadMailer(settings: Partial<typeof env>) {
  vi.doMock("../src/env.ts", () => ({
    env: {
      ...env,
      EMAIL_DELIVERY: "smtp",
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: port,
      SMTP_USER: "tester",
      SMTP_PASSWORD: "secret",
      EMAIL_FROM: "Prizes <prizes@example.org>",
      EMAIL_ONLY_TO: undefined,
      ...settings,
    },
  }));
  const { mailer } = await import("../src/lib/mailer.ts");
  return mailer;
}

const email = { to: "bob@cmu.edu", subject: "You won", text: "Congratulations!" };

// Encrypted connections can be slow to set up while other test files run at the same time.
describe("SMTP sending", { timeout: 20_000 }, () => {
  it("logs in and delivers the email to the mail server", async () => {
    const mailer = await loadMailer({});

    await mailer.send(email);

    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      from: "prizes@example.org",
      to: ["bob@cmu.edu"],
      user: "tester",
    });
    expect(received[0]?.raw).toContain("Subject: You won");
    expect(received[0]?.raw).toContain("Congratulations!");
  });

  it("refuses to log in to a server that cannot encrypt", async () => {
    const mailer = await loadMailer({ SMTP_PORT: unencryptedPort });

    await expect(mailer.send(email)).rejects.toThrow(/STARTTLS/);
  });

  it("reports a wrong password as a failure", async () => {
    const mailer = await loadMailer({ SMTP_PASSWORD: "wrong" });

    await expect(mailer.send(email)).rejects.toThrow();
    expect(received).toEqual([]);
  });

  it("sends only to allowed addresses when EMAIL_ONLY_TO is set", async () => {
    const mailer = await loadMailer({ EMAIL_ONLY_TO: ["me@gmail.com"] });

    await expect(mailer.send(email)).rejects.toThrow("is not listed in EMAIL_ONLY_TO");
    await mailer.send({ ...email, to: "Me@Gmail.com" });

    expect(received.map(({ to }) => to.map((address) => address.toLowerCase()))).toEqual([
      ["me@gmail.com"],
    ]);
  });
});
