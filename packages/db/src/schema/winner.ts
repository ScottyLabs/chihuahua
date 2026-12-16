import { integer, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";

import { prize } from "./prize.ts";

export const winner = pgTable(
  "winner",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    prizeId: integer("prize_id")
      .notNull()
      .references(() => prize.id, { onDelete: "cascade" }),
    // Stored in lowercase, so that one person cannot be added twice.
    email: text("email").notNull(),
    name: text("name"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  // Also serves as the index for finding the winners of a prize.
  (table) => [unique("winner_prize_id_email_unique").on(table.prizeId, table.email)],
);
