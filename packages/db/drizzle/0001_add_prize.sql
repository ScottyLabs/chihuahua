CREATE TABLE "prize" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "prize_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "prize_name_unique" UNIQUE("name"),
	CONSTRAINT "prize_amount_cents_not_negative" CHECK ("prize"."amount_cents" >= 0)
);
