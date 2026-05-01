import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Migration history — stores past transformations the user has run
export const migrations = sqliteTable("migrations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  inputCode: text("input_code").notNull(),
  outputCode: text("output_code").notNull(),
  language: text("language").notNull(), // "rust" | "typescript"
  changesCount: integer("changes_count").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export const insertMigrationSchema = createInsertSchema(migrations).omit({
  id: true,
  createdAt: true,
});

export type InsertMigration = z.infer<typeof insertMigrationSchema>;
export type Migration = typeof migrations.$inferSelect;
