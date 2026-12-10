import { integer, jsonb, pgTable, timestamp } from 'drizzle-orm/pg-core';

export const portfolio = pgTable('portfolio', {
  id: integer().primaryKey(),
  document: jsonb().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
