CREATE TABLE "portfolio" (
	"id" integer PRIMARY KEY,
	"document" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
