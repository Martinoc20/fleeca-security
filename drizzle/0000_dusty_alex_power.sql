CREATE TABLE "employees" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"username" text NOT NULL,
	"discord_id" text,
	"rank" text DEFAULT 'En Prácticas' NOT NULL,
	"status" text DEFAULT 'Pendiente' NOT NULL,
	"approved" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "employees_username_unique" UNIQUE("username"),
	CONSTRAINT "employees_discord_id_unique" UNIQUE("discord_id")
);
