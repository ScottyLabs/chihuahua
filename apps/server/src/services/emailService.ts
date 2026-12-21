import { emailDelivery, prize, winner } from "@chihuahua/db/schema";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";

import { env } from "../env.ts";
import { db } from "../lib/db.ts";
import { mailer } from "../lib/mailer.ts";
import { HttpError } from "../middlewares/errorHandler.ts";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export interface SendResult {
  email: string;
  sent: boolean;
  /** Why the email could not be sent. */
  error?: string;
}

export interface SendAllResult {
  sent: number;
  failed: SendResult[];
}

function composeEmail(name: string | null, prizes: { name: string; amountCents: number }[]) {
  // BETTER_AUTH_URL is the address of the web app.
  const formUrl = new URL("/form", env.BETTER_AUTH_URL).href;
  const list = prizes.map((won) => `- ${won.name}: ${usd.format(won.amountCents / 100)}`);
  return {
    subject: `You won a prize at ${env.EVENT_NAME}`,
    text: [
      name ? `Hi ${name},` : "Hi,",
      "",
      `Congratulations! You won the following at ${env.EVENT_NAME}:`,
      "",
      ...list,
      "",
      "To claim your prize, fill out the prize form:",
      formUrl,
      "",
      "Your answers stay on your device and are never sent to our server.",
    ].join("\n"),
  };
}

async function send(
  email: string,
  wins: { name: string | null; prizeName: string; amountCents: number }[],
): Promise<SendResult> {
  const name = wins.find((win) => win.name)?.name ?? null;
  const prizes = wins.map(({ prizeName, amountCents }) => ({ name: prizeName, amountCents }));

  try {
    await mailer.send({ to: email, ...composeEmail(name, prizes) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    await db
      .insert(emailDelivery)
      .values({ email, lastError: message })
      .onConflictDoUpdate({ target: emailDelivery.email, set: { lastError: message } });
    return { email, sent: false, error: message };
  }

  const status = { lastSentAt: new Date(), lastError: null };
  await db
    .insert(emailDelivery)
    .values({ email, ...status })
    .onConflictDoUpdate({ target: emailDelivery.email, set: status });
  return { email, sent: true };
}

/** Every prize won, ordered so that each recipient's prizes are listed in a stable order. */
function selectWins() {
  return db
    .select({
      email: winner.email,
      name: winner.name,
      prizeName: prize.name,
      amountCents: prize.amountCents,
    })
    .from(winner)
    .innerJoin(prize, eq(winner.prizeId, prize.id))
    .orderBy(asc(prize.id));
}

function requireMailer() {
  if (!mailer.isConfigured()) {
    throw new HttpError(503, "Email sending is not set up yet.");
  }
}

export const emailService = {
  /**
   * Email one recipient about every prize they won (admin only).
   */
  sendToRecipient: async (rawEmail: string): Promise<SendResult> => {
    requireMailer();
    const email = z.string().trim().toLowerCase().parse(rawEmail);
    const wins = await selectWins().where(eq(winner.email, email));
    if (wins.length === 0) {
      throw new HttpError(404, `${email} has not won any prizes.`);
    }
    return send(email, wins);
  },

  /**
   * Email every recipient about the prizes they won, one email each (admin only).
   */
  sendToAll: async (): Promise<SendAllResult> => {
    requireMailer();
    const winsByEmail = new Map<string, Awaited<ReturnType<typeof selectWins>>>();
    for (const win of await selectWins()) {
      winsByEmail.set(win.email, [...(winsByEmail.get(win.email) ?? []), win]);
    }

    const failed: SendResult[] = [];
    let sent = 0;
    // One at a time, so that a large event does not overload the email service.
    for (const [email, wins] of winsByEmail) {
      const result = await send(email, wins);
      if (result.sent) sent += 1;
      else failed.push(result);
    }
    return { sent, failed };
  },
};
