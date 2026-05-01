import { useState, useCallback, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useTheme } from "@/App";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import type { Migration } from "@shared/schema";
import {
  ArrowRight,
  Copy,
  Check,
  Sun,
  Moon,
  Clock,
  Zap,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Github,
  Code2,
} from "lucide-react";

// ─── Example Code ───────────────────────────────────────────────────────────

const RUST_EXAMPLE = `use anchor_lang::prelude::*;

#[derive(EventData, Clone, AnchorSerialize, AnchorDeserialize)]
pub struct MyEvent {
    #[event_index]
    pub amount: u64,
    pub recipient: Pubkey,
}

#[program]
pub mod my_program {
    use super::*;

    pub fn transfer(ctx: Context<Transfer>, amount: u64) -> Result<()> {
        let bump = ctx.bumps.get("vault").unwrap();
        let vault_bump = ctx.bumps["vault"];
        let order_bump = ctx.bumps.get("order").copied().unwrap();
        
        let disc = MyAccount::discriminator();
        
        emit!(MyEvent { amount, recipient: ctx.accounts.recipient.key() });
        Ok(())
    }
}

impl EventData for MyEvent {
    fn hash() -> [u8; 8] { [0u8; 8] }
}`;

const TS_EXAMPLE = `import { Program } from "@coral-xyz/anchor";

const program = new Program(IDL, programId, provider);

const tx = await program.methods
  .transfer(amount)
  .accounts({
    vault: vaultPda,
    recipient: recipient.publicKey,
    systemProgram: SystemProgram.programId,
  })
  .rpc();`;

// ─── Transform Badge ────────────────────────────────────────────────────────

const RUST_TRANSFORMS = [
  { id: "discriminator", label: "discriminator()", desc: "Type::discriminator() → Type::DISCRIMINATOR" },
  { id: "eventdata-derive", label: "EventData derive", desc: "Removed from #[derive(...)]" },
  { id: "event-index", label: "#[event_index]", desc: "Attribute removed" },
  { id: "bumps-get", label: "ctx.bumps.get()", desc: "→ ctx.bumps.name" },
  { id: "bumps-index", label: 'ctx.bumps["name"]', desc: "→ ctx.bumps.name" },
  { id: "impl-eventdata", label: "impl EventData", desc: "Replaced with TODO comment" },
];

const TS_TRANSFORMS = [
  { id: "program-new", label: "new Program()", desc: "Removed programId arg" },
  { id: "accounts-partial", label: ".accounts()", desc: "→ .accountsPartial()" },
];

// ─── Syntax Highlight (simple) ───────────────────────────────────────────────

function highlightRust(code: string): string {
  return code
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/(\/\/.*$)/gm, '<span class="cm">$1</span>')
    .replace(/\b(pub|fn|use|impl|for|let|mut|struct|enum|match|if|else|return|mod|super|self|Self|Ok|Err|true|false|as|in|where|type)\b/g, '<span class="kw">$1</span>')
    .replace(/\b(u8|u16|u32|u64|u128|i8|i16|i32|i64|i128|f32|f64|bool|String|Vec|Option|Result|Pubkey|AccountInfo|Account|Program|Signer|Context)\b/g, '<span class="ty">$1</span>')
    .replace(/"([^"]*)"/g, '<span class="st">"$1"</span>')
    .replace(/\b(\d+)\b/g, '<span class="nm">$1</span>')
    .replace(/#\[[^\]]+\]/g, (m) => `<span class="at">${m}</span>`);
}

function highlightTS(code: string): string {
  return code
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/(\/\/.*$)/gm, '<span class="cm">$1</span>')
    .replace(/\b(import|from|const|let|var|async|await|new|return|export|default|function|class|extends|implements|if|else|for|of|in)\b/g, '<span class="kw">$1</span>')
    .replace(/\b(Program|IDL|provider|PublicKey|SystemProgram|Connection|Keypair|BN)\b/g, '<span class="ty">$1</span>')
    .replace(/"([^"]*)"/g, '<span class="st">"$1"</span>')
    .replace(/`([^`]*)`/g, '<span class="st">`$1`</span>')
    .replace(/\b(\d+)\b/g, '<span class="nm">$1</span>');
}

function applyHighlight(code: string, lang: "rust" | "typescript"): string {
  return lang === "rust" ? highlightRust(code) : highlightTS(code);
}

// ─── Diff View ───────────────────────────────────────────────────────────────

function computeDiff(before: string, after: string): { type: "added" | "removed" | "context"; text: string }[] {
  const a = before.split("\n");
  const b = after.split("\n");
  const result: { type: "added" | "removed" | "context"; text: string }[] = [];

  const maxLen = Math.max(a.length, b.length);
  for (let i = 0; i < maxLen; i++) {
    const lineA = a[i];
    const lineB = b[i];
    if (lineA === lineB) {
      if (lineA !== undefined) result.push({ type: "context", text: lineA });
    } else {
      if (lineA !== undefined) result.push({ type: "removed", text: lineA });
      if (lineB !== undefined) result.push({ type: "added", text: lineB });
    }
  }
  return result;
}

// ─── Copy Button ─────────────────────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <button
      onClick={copy}
      data-testid="button-copy"
      className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md bg-secondary hover:bg-secondary/80 text-secondary-foreground transition-colors"
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

// ─── History Panel ───────────────────────────────────────────────────────────

function HistoryPanel({
  onSelect,
}: {
  onSelect: (m: Migration) => void;
}) {
  const { data: history, isLoading } = useQuery<Migration[]>({
    queryKey: ["/api/migrations"],
    queryFn: () => apiRequest("GET", "/api/migrations").then((r) => r.json()),
  });

  if (isLoading) {
    return (
      <div className="space-y-2 p-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-14 rounded-lg bg-muted animate-pulse" />
        ))}
      </div>
    );
  }

  if (!history || history.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 p-8 text-muted-foreground">
        <Clock size={28} className="opacity-40" />
        <p className="text-sm">No migrations yet</p>
        <p className="text-xs text-center opacity-60">Run your first migration and it will appear here</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-border">
      {history.map((m) => (
        <button
          key={m.id}
          data-testid={`row-history-${m.id}`}
          onClick={() => onSelect(m)}
          className="w-full text-left px-4 py-3 hover:bg-muted/50 transition-colors group"
        >
          <div className="flex items-center justify-between mb-1">
            <Badge
              variant="outline"
              className={`text-xs font-mono ${m.language === "rust" ? "border-orange-500/40 text-orange-400" : "border-blue-500/40 text-blue-400"}`}
            >
              {m.language}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {m.changesCount} change{m.changesCount !== 1 ? "s" : ""}
            </span>
          </div>
          <p className="text-xs text-muted-foreground truncate font-mono opacity-70 group-hover:opacity-100">
            {m.inputCode.split("\n")[0].slice(0, 60)}…
          </p>
        </button>
      ))}
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

type Language = "rust" | "typescript";
type ViewMode = "output" | "diff";

export default function Home() {
  const { theme, toggle } = useTheme();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [lang, setLang] = useState<Language>("rust");
  const [input, setInput] = useState(RUST_EXAMPLE);
  const [output, setOutput] = useState<string | null>(null);
  const [changes, setChanges] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>("output");
  const [showHistory, setShowHistory] = useState(false);
  const [showTransforms, setShowTransforms] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const transforms = lang === "rust" ? RUST_TRANSFORMS : TS_TRANSFORMS;

  const migrateMutation = useMutation({
    mutationFn: async (payload: { code: string; language: Language }) => {
      const r = await apiRequest("POST", "/api/migrate", { ...payload, save: true });
      if (!r.ok) {
        const err = await r.json();
        throw new Error(err.error || "Migration failed");
      }
      return r.json();
    },
    onSuccess: (data) => {
      setOutput(data.output);
      setChanges(data.changes);
      queryClient.invalidateQueries({ queryKey: ["/api/migrations"] });
      if (data.changes.length === 0) {
        toast({ title: "No changes needed", description: "Your code is already compatible with Anchor v0.30." });
      } else {
        toast({
          title: `${data.changes.length} change${data.changes.length !== 1 ? "s" : ""} applied`,
          description: "Your code has been migrated to Anchor v0.30.",
        });
      }
    },
    onError: (err: Error) => {
      toast({ title: "Migration failed", description: err.message, variant: "destructive" });
    },
  });

  const handleLangSwitch = (l: Language) => {
    setLang(l);
    setInput(l === "rust" ? RUST_EXAMPLE : TS_EXAMPLE);
    setOutput(null);
    setChanges([]);
  };

  const handleMigrate = () => {
    if (!input.trim()) return;
    migrateMutation.mutate({ code: input, language: lang });
  };

  const handleReset = () => {
    setInput(lang === "rust" ? RUST_EXAMPLE : TS_EXAMPLE);
    setOutput(null);
    setChanges([]);
  };

  const handleHistorySelect = (m: Migration) => {
    setLang(m.language as Language);
    setInput(m.inputCode);
    setOutput(m.outputCode);
    setChanges([]);
    setShowHistory(false);
  };

  const diff = output ? computeDiff(input, output) : [];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* ── Nav ── */}
      <header className="border-b border-border bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-screen-xl mx-auto px-4 h-14 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <svg
              aria-label="AnchorMigrate logo"
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              className="shrink-0"
            >
              <circle cx="14" cy="14" r="13" stroke="currentColor" strokeWidth="1.5" className="text-primary" />
              <path d="M14 6v16M8 10l6-4 6 4M8 18l6 4 6-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-primary" />
              <circle cx="14" cy="14" r="2.5" fill="currentColor" className="text-primary" />
            </svg>
            <div>
              <span className="font-semibold text-sm tracking-tight">AnchorMigrate</span>
              <span className="ml-1.5 text-xs text-muted-foreground font-mono">v0.29 → v0.30</span>
            </div>
          </div>

          {/* Right */}
          <div className="flex items-center gap-2">
            <a
              href="https://github.com/tansri011-max/anchor-0.29-to-0.30"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="link-github"
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              <Github size={14} />
              <span className="hidden sm:inline">View on GitHub</span>
            </a>
            <button
              onClick={toggle}
              data-testid="button-theme-toggle"
              aria-label="Toggle theme"
              className="p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </header>

      {/* ── Hero strip ── */}
      <div className="border-b border-border bg-card/40">
        <div className="max-w-screen-xl mx-auto px-4 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              Anchor v0.29 → v0.30 Migration Playground
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Paste your Anchor code and get it migrated to Anchor v0.30. Select Rust (6 transforms) or TypeScript (2 transforms) — all breaking changes applied instantly.
            </p>
          </div>

          {/* Transform badges */}
          <div className="flex flex-col gap-1.5">
            <button
              onClick={() => setShowTransforms((v) => !v)}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors self-end"
            >
              <Code2 size={12} />
              {transforms.length} transforms
              {showTransforms ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
            {showTransforms && (
              <div className="flex flex-wrap gap-1.5 max-w-sm justify-end">
                {transforms.map((t) => (
                  <Badge
                    key={t.id}
                    variant="outline"
                    className="text-xs font-mono cursor-default"
                    title={t.desc}
                  >
                    {t.label}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Main editor ── */}
      <main className="flex-1 max-w-screen-xl mx-auto w-full px-4 py-6 flex flex-col gap-4">
        {/* Controls row */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Language tabs */}
          <div
            className="flex rounded-lg border border-border overflow-hidden shrink-0"
            role="tablist"
            aria-label="Select language"
          >
            {(["rust", "typescript"] as Language[]).map((l) => (
              <button
                key={l}
                role="tab"
                aria-selected={lang === l}
                data-testid={`tab-${l}`}
                onClick={() => handleLangSwitch(l)}
                className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                  lang === l
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                {l === "rust" ? "Rust" : "TypeScript"}
              </button>
            ))}
          </div>

          {/* Migrate button */}
          <Button
            onClick={handleMigrate}
            disabled={migrateMutation.isPending || !input.trim()}
            data-testid="button-migrate"
            className="gap-2 font-semibold"
          >
            {migrateMutation.isPending ? (
              <>
                <span className="pulse-glow">⚡</span>
                Migrating…
              </>
            ) : (
              <>
                <Zap size={15} />
                Migrate to v0.30
              </>
            )}
          </Button>

          {/* Reset */}
          <button
            onClick={handleReset}
            data-testid="button-reset"
            className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <RotateCcw size={12} />
            Reset
          </button>

          {/* Spacer */}
          <div className="flex-1" />

          {/* History toggle */}
          <button
            onClick={() => setShowHistory((v) => !v)}
            data-testid="button-history"
            className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md transition-colors ${
              showHistory ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <Clock size={13} />
            History
          </button>
        </div>

        {/* Change badges (after migration) */}
        {changes.length > 0 && (
          <div className="flex flex-wrap gap-1.5 slide-in">
            <span className="text-xs text-muted-foreground self-center">Applied:</span>
            {changes.map((c, i) => (
              <Badge key={i} variant="secondary" className="text-xs font-mono bg-accent text-accent-foreground">
                ✓ {c}
              </Badge>
            ))}
          </div>
        )}
        {output !== null && changes.length === 0 && (
          <div className="text-xs text-muted-foreground slide-in">
            ✓ No changes needed — code is already Anchor v0.30 compatible.
          </div>
        )}

        {/* Editor split pane */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1">
          {/* ── Left: Input ── */}
          <div className="flex flex-col rounded-xl border border-border overflow-hidden bg-card min-h-[400px]">
            {/* Pane header */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-card/60 shrink-0">
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/60" />
                  <span className="w-2.5 h-2.5 rounded-full bg-green-500/60" />
                </div>
                <span className="text-xs text-muted-foreground font-mono ml-1">
                  input.{lang === "rust" ? "rs" : "ts"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Anchor v0.29</span>
                <Badge variant="outline" className="text-xs border-orange-500/40 text-orange-400">old</Badge>
              </div>
            </div>

            {/* Textarea */}
            <div className="relative flex-1">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                data-testid="input-code"
                spellCheck={false}
                className="absolute inset-0 w-full h-full resize-none bg-transparent p-4 font-mono text-sm text-foreground focus:outline-none leading-6"
                placeholder={`Paste your ${lang === "rust" ? "Rust" : "TypeScript"} Anchor v0.29 code here…`}
              />
            </div>

            {/* Footer */}
            <div className="px-4 py-2 border-t border-border shrink-0 flex items-center justify-between">
              <span className="text-xs text-muted-foreground font-mono">
                {input.split("\n").length} lines
              </span>
              <CopyButton text={input} />
            </div>
          </div>

          {/* ── Right: Output ── */}
          <div className="flex flex-col rounded-xl border border-border overflow-hidden bg-card min-h-[400px]">
            {/* Pane header */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-card/60 shrink-0">
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/60" />
                  <span className="w-2.5 h-2.5 rounded-full bg-green-500/60" />
                </div>
                <span className="text-xs text-muted-foreground font-mono ml-1">
                  output.{lang === "rust" ? "rs" : "ts"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {output !== null && (
                  <>
                    {/* View mode toggle */}
                    <div className="flex rounded-md border border-border overflow-hidden text-xs">
                      <button
                        onClick={() => setViewMode("output")}
                        data-testid="tab-output"
                        className={`px-2 py-0.5 transition-colors ${viewMode === "output" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                      >
                        Output
                      </button>
                      <button
                        onClick={() => setViewMode("diff")}
                        data-testid="tab-diff"
                        className={`px-2 py-0.5 transition-colors ${viewMode === "diff" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                      >
                        Diff
                      </button>
                    </div>
                    <CopyButton text={output} />
                  </>
                )}
                <span className="text-xs text-muted-foreground">Anchor v0.30</span>
                <Badge variant="outline" className="text-xs border-green-500/40 text-green-400">new</Badge>
              </div>
            </div>

            {/* Output content */}
            <div className="flex-1 overflow-auto p-4">
              {migrateMutation.isPending && (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground">
                  <Zap size={28} className="pulse-glow text-primary" />
                  <p className="text-sm">Migrating your code…</p>
                </div>
              )}
              {!migrateMutation.isPending && output === null && (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground">
                  <ArrowRight size={28} className="opacity-30" />
                  <p className="text-sm">Migrated code will appear here</p>
                  <p className="text-xs opacity-60 text-center max-w-xs">
                    Click <strong>Migrate to v0.30</strong> to apply all Anchor breaking changes automatically.
                  </p>
                </div>
              )}
              {!migrateMutation.isPending && output !== null && viewMode === "output" && (
                <pre
                  className="font-mono text-sm leading-6 whitespace-pre-wrap break-words slide-in"
                  dangerouslySetInnerHTML={{ __html: applyHighlight(output, lang) }}
                  data-testid="text-output"
                />
              )}
              {!migrateMutation.isPending && output !== null && viewMode === "diff" && (
                <div className="font-mono text-sm leading-6 slide-in" data-testid="text-diff">
                  {diff.map((line, i) => (
                    <span
                      key={i}
                      className={`diff-${line.type}`}
                    >
                      {line.type === "added" ? "+ " : line.type === "removed" ? "- " : "  "}
                      {line.text}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── History panel ── */}
        {showHistory && (
          <div className="rounded-xl border border-border bg-card overflow-hidden slide-in">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Clock size={14} />
                Migration History
              </h2>
              <button
                onClick={() => setShowHistory(false)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Close
              </button>
            </div>
            <HistoryPanel onSelect={handleHistorySelect} />
          </div>
        )}
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-border mt-4">
        <div className="max-w-screen-xl mx-auto px-4 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span>AnchorMigrate</span>
            <span className="text-border">·</span>
            <span>Automates Anchor v0.29 → v0.30 breaking changes</span>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="https://github.com/coral-xyz/anchor/blob/master/CHANGELOG.md"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
            >
              Anchor Changelog
            </a>
            <span className="text-border">·</span>
            <a
              href="https://github.com/tansri011-max/anchor-0.29-to-0.30"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
            >
              GitHub
            </a>
            <span className="text-border">·</span>
            <a
              href="https://codemod.com/registry"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
            >
              Codemod Registry
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
