CREATE TABLE "winner" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "winner_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"prize_id" integer NOT NULL,
	"email" text NOT NULL,
	"name" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "winner_prize_id_email_unique" UNIQUE("prize_id","email")
);
--> statement-breakpoint
ALTER TABLE "winner" ADD CONSTRAINT "winner_prize_id_prize_id_fk" FOREIGN KEY ("prize_id") REFERENCES "public"."prize"("id") ON DELETE cascade ON UPDATE no action;