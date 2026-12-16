import { prize, winner } from "@chihuahua/db/schema";
import { asc, eq, inArray } from "drizzle-orm";

import { env } from "../env.ts";
import { db } from "../lib/db.ts";
import {
  parseAmountCents,
  parsePrize,
  parsePrizeCsv,
  type PrizeRowError,
} from "../lib/prizeCsv.ts";
import { HttpError } from "../middlewares/errorHandler.ts";
import { type Winner, winnerColumns } from "./winnerService.ts";

export interface Prize {
  id: number;
  name: string;
  /** Value in US cents. */
  amountCents: number;
}

export interface PrizeWithWinners extends Prize {
  winners: Winner[];
}

export interface EventPrizes {
  eventName: string;
  prizes: PrizeWithWinners[];
}

export interface PrizeImportResult {
  /** Number of prizes added. */
  added: number;
  /** Names that were already in use. Those prizes were left unchanged. */
  existing: string[];
  errors: PrizeRowError[];
}

const prizeColumns = { id: prize.id, name: prize.name, amountCents: prize.amountCents };

export const prizeService = {
  /**
   * List every prize and its winners for the current event (admin only).
   */
  listPrizes: async (): Promise<EventPrizes> => {
    const prizes = await db.select(prizeColumns).from(prize).orderBy(asc(prize.id));
    const rows = await db
      .select({ prizeId: winner.prizeId, ...winnerColumns })
      .from(winner)
      .orderBy(asc(winner.id));

    const winnersByPrize = new Map<number, Winner[]>();
    for (const { prizeId, ...row } of rows) {
      const winners = winnersByPrize.get(prizeId) ?? [];
      winners.push(row);
      winnersByPrize.set(prizeId, winners);
    }

    return {
      eventName: env.EVENT_NAME,
      prizes: prizes.map((row) => ({ ...row, winners: winnersByPrize.get(row.id) ?? [] })),
    };
  },

  /**
   * Get one prize and its winners (admin only).
   */
  getPrize: async (id: number): Promise<PrizeWithWinners> => {
    const [found] = await db.select(prizeColumns).from(prize).where(eq(prize.id, id));
    if (!found) {
      throw new HttpError(404, "This prize no longer exists.");
    }

    const winners = await db
      .select(winnerColumns)
      .from(winner)
      .where(eq(winner.prizeId, id))
      .orderBy(asc(winner.id));
    return { ...found, winners };
  },

  /**
   * Change the value of a prize (admin only).
   */
  updateAmount: async (id: number, amount: string): Promise<Prize> => {
    const amountCents = parseAmountCents(amount);
    if (typeof amountCents === "string") {
      throw new HttpError(422, amountCents);
    }

    const [updated] = await db
      .update(prize)
      .set({ amountCents })
      .where(eq(prize.id, id))
      .returning(prizeColumns);
    if (!updated) {
      throw new HttpError(404, "This prize no longer exists.");
    }
    return updated;
  },

  /**
   * Delete a prize and its winners (admin only).
   */
  deletePrize: async (id: number): Promise<void> => {
    const deleted = await db.delete(prize).where(eq(prize.id, id)).returning({ id: prize.id });
    if (deleted.length === 0) {
      throw new HttpError(404, "This prize was already deleted.");
    }
  },

  /**
   * Add one prize (admin only).
   */
  addPrize: async (name: string, amount: string): Promise<Prize> => {
    const newPrize = parsePrize(name, amount);
    if (typeof newPrize === "string") {
      throw new HttpError(422, newPrize);
    }

    const [added] = await db
      .insert(prize)
      .values(newPrize)
      .onConflictDoNothing({ target: prize.name })
      .returning(prizeColumns);
    if (!added) {
      throw new HttpError(409, `There is already a prize named "${newPrize.name}".`);
    }
    return added;
  },

  /**
   * Add prizes from a CSV file (admin only). Never changes existing prizes.
   */
  importPrizes: async (csv: string): Promise<PrizeImportResult> => {
    const { prizes, errors } = parsePrizeCsv(csv);
    const names = prizes.map(({ name }) => name);
    const matches = await db
      .select({ name: prize.name })
      .from(prize)
      .where(inArray(prize.name, names));
    const taken = new Set(matches.map(({ name }) => name));
    const newPrizes = prizes.filter(({ name }) => !taken.has(name));
    if (newPrizes.length === 0) {
      return { added: 0, existing: names, errors };
    }

    // Another organizer may add the same name in the meantime, so conflicts are still possible.
    const added = await db
      .insert(prize)
      .values(newPrizes)
      .onConflictDoNothing({ target: prize.name })
      .returning({ name: prize.name });
    const addedNames = new Set(added.map(({ name }) => name));

    return {
      added: added.length,
      existing: names.filter((name) => !addedNames.has(name)),
      errors,
    };
  },
};
