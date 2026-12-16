import { sql } from "drizzle-orm";
import { check, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const prize = pgTable(
  "prize",
  {
    // Organizers can type this ID in spreadsheets in place of the prize name.
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    name: text("name").notNull().unique(),
    // US cents, so that amounts stay exact.
    amountCents: integer("amount_cents").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [check("prize_amount_cents_not_negative", sql`${table.amountCents} >= 0`)],
);
