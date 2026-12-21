CREATE TABLE "email_delivery" (
	"email" text PRIMARY KEY NOT NULL,
	"last_sent_at" timestamp,
	"last_error" text,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
