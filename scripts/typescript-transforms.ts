import type { Codemod, Edit } from "codemod:ast-grep";
import type TSX from "codemod:ast-grep/langs/tsx";

/**
 * Anchor v0.29 → v0.30 TypeScript client migration.
 *
 *   1. `new Program(IDL, programId, provider)` → `new Program(IDL, provider)`
 *      (programId is now embedded in the IDL `address` field)
 *   2. `.accounts({ ...resolvable... })` → `.accountsPartial({ ... })`
 *      when resolvable system accounts are present (systemProgram, tokenProgram, rent, etc.)
 */
const RESOLVABLE_ACCOUNTS = [
  "systemProgram",
  "tokenProgram",
  "rent",
  "associatedTokenProgram",
  "clock",
  "splProgram",
  "token2022Program",
];

const codemod: Codemod<TSX> = async (root) => {
  const rootNode = root.root();
  const edits: Edit[] = [];

  // -----------------------------------------------------------------
  // Transform 1: Drop the middle programId argument from `new Program(...)`
  // -----------------------------------------------------------------
  const programCtors = rootNode.findAll({
    rule: {
      kind: "new_expression",
      has: {
        field: "constructor",
        regex: "^Program$",
      },
    },
  });

  for (const newExpr of programCtors) {
    const args = newExpr.field("arguments");
    if (!args) continue;

    // Collect named arg children (skip punctuation/comments)
    const argChildren = args.children().filter((c) => {
      const k = c.kind();
      return c.isNamed() && k !== "comment";
    });

    // Only act on the 3-arg form: (IDL, programId, provider)
    if (argChildren.length !== 3) continue;

    const idlArg = argChildren[0].text();
    const providerArg = argChildren[2].text();
    edits.push(args.replace(`(${idlArg}, ${providerArg})`));
  }

  // -----------------------------------------------------------------
  // Transform 2: `.accounts({...resolvable...})` → `.accountsPartial({...})`
  // -----------------------------------------------------------------
  const accountsCalls = rootNode.findAll({
    rule: {
      kind: "call_expression",
      has: {
        field: "function",
        kind: "member_expression",
      },
    },
  });

  for (const callNode of accountsCalls) {
    const fn_ = callNode.field("function");
    if (!fn_) continue;

    const propNode = fn_.field("property");
    if (!propNode || propNode.text() !== "accounts") continue;

    const args = callNode.field("arguments");
    if (!args) continue;

    const argText = args.text();
    const hasResolvable = RESOLVABLE_ACCOUNTS.some((name) => {
      // Match `name:` as an object key (with optional whitespace)
      const re = new RegExp(`\\b${name}\\s*:`);
      return re.test(argText);
    });
    if (!hasResolvable) continue;

    // Replace just the property name to preserve everything else
    edits.push(propNode.replace("accountsPartial"));
  }

  if (edits.length === 0) return null;
  return rootNode.commitEdits(edits);
};

export default codemod;
