import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

/** The latest prize email sent to each recipient, who may have won several prizes. */
export const emailDelivery = pgTable("email_delivery", {
  // Lowercase, matching `winner.email`.
  email: text("email").primaryKey(),
  lastSentAt: timestamp("last_sent_at"),
  // Set when the latest attempt failed, and cleared after a successful one.
  lastError: text("last_error"),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});
