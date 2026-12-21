import { emailDelivery, prize, winner } from "@chihuahua/db/schema";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "../lib/db.ts";
import { HttpError } from "../middlewares/errorHandler.ts";

const MAX_NAME_LENGTH = 200;
const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

export interface Winner {
  id: number;
  prizeId: number;
  email: string;
  name: string | null;
  /** When this recipient was last emailed successfully. */
  lastEmailedAt: Date | null;
  /** Why the latest email to this recipient failed, if it did. */
  emailError: string | null;
}

export const winnerColumns = {
  id: winner.id,
  prizeId: winner.prizeId,
  email: winner.email,
  name: winner.name,
  lastEmailedAt: emailDelivery.lastSentAt,
  emailError: emailDelivery.lastError,
};

/** Winners with the status of the latest email to each of them. */
export function selectWinners() {
  return db
    .select(winnerColumns)
    .from(winner)
    .leftJoin(emailDelivery, eq(emailDelivery.email, winner.email));
}

export const winnerService = {
  /**
   * Add a winner to a prize (admin only).
   */
  addWinner: async (prizeId: number, rawEmail: string, rawName = ""): Promise<Winner> => {
    const email = emailSchema.safeParse(rawEmail);
    if (!email.success) {
      throw new HttpError(422, "Enter a valid email address.");
    }
    const name = rawName.trim();
    if (name.length > MAX_NAME_LENGTH) {
      throw new HttpError(422, `Winner names can have at most ${MAX_NAME_LENGTH} characters.`);
    }

    const [existingPrize] = await db
      .select({ id: prize.id })
      .from(prize)
      .where(eq(prize.id, prizeId));
    if (!existingPrize) {
      throw new HttpError(404, "This prize no longer exists.");
    }

    const [added] = await db
      .insert(winner)
      .values({ prizeId, email: email.data, name: name || null })
      .onConflictDoNothing({ target: [winner.prizeId, winner.email] })
      .returning({
        id: winner.id,
        prizeId: winner.prizeId,
        email: winner.email,
        name: winner.name,
      });
    if (!added) {
      throw new HttpError(409, `${email.data} is already a winner of this prize.`);
    }
    const [withStatus] = await selectWinners().where(eq(winner.id, added.id));
    return withStatus ?? { ...added, lastEmailedAt: null, emailError: null };
  },

  /**
   * Remove a winner from a prize (admin only).
   */
  removeWinner: async (prizeId: number, winnerId: number): Promise<void> => {
    const removed = await db
      .delete(winner)
      .where(and(eq(winner.id, winnerId), eq(winner.prizeId, prizeId)))
      .returning({ id: winner.id });
    if (removed.length === 0) {
      throw new HttpError(404, "This winner was already removed.");
    }
  },
};
