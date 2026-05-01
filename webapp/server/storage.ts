import { db } from "./db";
import { migrations, type Migration, type InsertMigration } from "@shared/schema";
import { desc } from "drizzle-orm";

export interface IStorage {
  saveMigration(data: InsertMigration): Migration;
  getRecentMigrations(limit?: number): Migration[];
}

export class Storage implements IStorage {
  saveMigration(data: InsertMigration): Migration {
    return db.insert(migrations).values(data).returning().get();
  }

  getRecentMigrations(limit = 10): Migration[] {
    return db.select().from(migrations).orderBy(desc(migrations.createdAt)).limit(limit).all();
  }
}

export const storage = new Storage();
