import type { Express } from "express";
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { storage } from "./storage";
import { insertMigrationSchema } from "@shared/schema";
import { z } from "zod";

// ─── Rust Transforms ────────────────────────────────────────────────────────

function transformRust(code: string): { output: string; changes: string[] } {
  let out = code;
  const changes: string[] = [];

  // 1. Type::discriminator() → Type::DISCRIMINATOR
  const disc = out.replace(/(\w+)::discriminator\(\)/g, (_m, ty) => `${ty}::DISCRIMINATOR`);
  if (disc !== out) { changes.push("discriminator() → DISCRIMINATOR"); out = disc; }

  // 2. Remove EventData from #[derive(...)] lists
  const deriveEvent = out.replace(
    /#\[derive\(([^)]*)\)\]/g,
    (_m, inner: string) => {
      const items = inner.split(",").map((s: string) => s.trim()).filter((s: string) => s !== "EventData");
      return `#[derive(${items.join(", ")})]`;
    }
  );
  if (deriveEvent !== out) { changes.push("Removed EventData from #[derive(...)]"); out = deriveEvent; }

  // 3. Remove standalone #[event_index] attributes
  const eventIdx = out.replace(/\s*#\[event_index\]\s*/g, "\n");
  if (eventIdx !== out) { changes.push("Removed #[event_index] attributes"); out = eventIdx; }

  // 4. ctx.bumps.get("name").unwrap() → ctx.bumps.name
  const bumpsGet = out.replace(/ctx\.bumps\.get\("(\w+)"\)(?:\.copied\(\))?\.unwrap\(\)/g, "ctx.bumps.$1");
  if (bumpsGet !== out) { changes.push("ctx.bumps.get(...).unwrap() → ctx.bumps.name"); out = bumpsGet; }

  // 5. ctx.bumps["name"] → ctx.bumps.name
  const bumpsIdx = out.replace(/ctx\.bumps\["(\w+)"\]/g, "ctx.bumps.$1");
  if (bumpsIdx !== out) { changes.push('ctx.bumps["name"] → ctx.bumps.name'); out = bumpsIdx; }

  // 6. impl EventData for X { ... } → commented TODO block
  const implEvData = out.replace(
    /impl\s+EventData\s+for\s+(\w+)\s*\{[^}]*\}/gs,
    (_m, ty) =>
      `// TODO: EventData impl removed for ${ty} (breaking change in Anchor v0.30)\n// See: https://github.com/coral-xyz/anchor/blob/master/CHANGELOG.md`
  );
  if (implEvData !== out) { changes.push("impl EventData → TODO comment"); out = implEvData; }

  return { output: out, changes };
}

// ─── TypeScript Transforms ──────────────────────────────────────────────────

function transformTypeScript(code: string): { output: string; changes: string[] } {
  let out = code;
  const changes: string[] = [];

  // 1. new Program(IDL, programId, provider) → new Program(IDL, provider)
  const prog = out.replace(
    /new\s+Program\s*\(\s*([^,]+),\s*([^,]+),\s*(provider[^)]*)\)/g,
    (_m, idl, _pid, prov) => `new Program(${idl.trim()}, ${prov.trim()})`
  );
  if (prog !== out) { changes.push("new Program(IDL, programId, provider) → new Program(IDL, provider)"); out = prog; }

  // 2. .accounts({...}) → .accountsPartial({...})
  const accts = out.replace(/\.accounts\s*\(\s*\{/g, ".accountsPartial({");
  if (accts !== out) { changes.push(".accounts({...}) → .accountsPartial({...})"); out = accts; }

  return { output: out, changes };
}

// ─── Routes ────────────────────────────────────────────────────────────────

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // POST /api/migrate — Apply transforms
  app.post("/api/migrate", (req, res) => {
    try {
      const body = z.object({
        code: z.string().min(1, "Code is required"),
        language: z.enum(["rust", "typescript"]),
        save: z.boolean().optional().default(true),
      }).parse(req.body);

      let result: { output: string; changes: string[] };

      if (body.language === "rust") {
        result = transformRust(body.code);
      } else {
        result = transformTypeScript(body.code);
      }

      // Save to history if requested and there are changes
      if (body.save && result.changes.length > 0) {
        const migration = storage.saveMigration({
          inputCode: body.code,
          outputCode: result.output,
          language: body.language,
          changesCount: result.changes.length,
        });
        return res.json({
          output: result.output,
          changes: result.changes,
          changesCount: result.changes.length,
          saved: true,
          id: migration.id,
        });
      }

      return res.json({
        output: result.output,
        changes: result.changes,
        changesCount: result.changes.length,
        saved: false,
      });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.errors[0].message });
      }
      console.error(err);
      return res.status(500).json({ error: "Migration failed" });
    }
  });

  // GET /api/migrations — Recent migration history
  app.get("/api/migrations", (_req, res) => {
    try {
      const recent = storage.getRecentMigrations(20);
      return res.json(recent);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Failed to fetch history" });
    }
  });

  return httpServer;
}
