import type { Codemod, Edit } from "codemod:ast-grep";
import type Rust from "codemod:ast-grep/langs/rust";

/**
 * Anchor v0.29 → v0.30 Rust migration codemod.
 *
 * Handles 7 deterministic Rust transforms:
 *   1. `Type::discriminator()`     → `Type::DISCRIMINATOR`
 *   2. `#[derive(..., EventData, ...)]` strip
 *   3. `#[derive(EventData)]`      → empty derive (or removed)
 *   4. `#[event_index]`            → removed
 *   5. `ctx.bumps.get("name")*`    → `ctx.bumps.name`
 *   6. `ctx.bumps["name"]`         → `ctx.bumps.name`
 *   7. `impl EventData for X`      → commented-out block + TODO
 *   8. `CLOSED_ACCOUNT_DISCRIMINATOR` → flagged with a TODO comment
 */
const codemod: Codemod<Rust> = async (root) => {
  const rootNode = root.root();
  const edits: Edit[] = [];

  // -----------------------------------------------------------------
  // Transform 1: `Type::discriminator()` → `Type::DISCRIMINATOR`
  // -----------------------------------------------------------------
  // Use a high-precision pattern instead of relying on tree-sitter
  // field traversal that varies between grammar versions.
  const discriminatorCalls = rootNode.findAll({
    rule: {
      pattern: "$TYPE::discriminator()",
    },
  });

  for (const callNode of discriminatorCalls) {
    const match = callNode.getMatch("TYPE");
    if (!match) continue;
    edits.push(callNode.replace(`${match.text()}::DISCRIMINATOR`));
  }

  // -----------------------------------------------------------------
  // Transform 2 & 3: Remove `EventData` from `#[derive(...)]` lists
  // -----------------------------------------------------------------
  const attrItems = rootNode.findAll({
    rule: { kind: "attribute_item" },
  });

  for (const attr of attrItems) {
    const text = attr.text();
    if (!text.includes("EventData")) continue;
    // Only act on derive attributes
    if (!/#\s*\[\s*derive\s*\(/.test(text)) continue;

    // Strip EventData entries from the comma list, preserving spacing
    let stripped = text
      .replace(/,\s*EventData\s*(?=[,)])/g, "")     // ", EventData,"  or  ", EventData)"
      .replace(/\bEventData\s*,\s*/g, "")            // "EventData, "
      .replace(/\bEventData\b/g, "")                 // last lone occurrence
      .replace(/\(\s*,/g, "(")                       // "(, ..." cleanup
      .replace(/,\s*\)/g, ")");                      // "..., )" cleanup

    // If the derive list is now empty, drop the attribute entirely
    if (/#\s*\[\s*derive\s*\(\s*\)\s*\]/.test(stripped)) {
      edits.push(attr.replace(""));
    } else if (stripped !== text) {
      edits.push(attr.replace(stripped));
    }
  }

  // -----------------------------------------------------------------
  // Transform 4: Remove `#[event_index]` attributes
  // -----------------------------------------------------------------
  const eventIndexAttrs = rootNode.findAll({
    rule: {
      kind: "attribute_item",
      regex: "event_index",
    },
  });

  for (const attr of eventIndexAttrs) {
    const text = attr.text();
    // Be strict: only the bare `#[event_index]` form
    if (/^#\s*\[\s*event_index\s*\]\s*$/.test(text.trim())) {
      edits.push(attr.replace(""));
    }
  }

  // -----------------------------------------------------------------
  // Transform 5: `ctx.bumps.get("name")` → `ctx.bumps.name`
  // (also handles `.copied()`, `.unwrap()`, deref `*`, and combinations)
  // -----------------------------------------------------------------
  const bumpsGetPatterns: Array<{ pattern: string; replace: (recv: string, name: string) => string }> = [
    { pattern: '*$RECV.bumps.get($NAME).unwrap()', replace: (r, n) => `${r}.bumps.${n}` },
    { pattern: '$RECV.bumps.get($NAME).copied().unwrap()', replace: (r, n) => `${r}.bumps.${n}` },
    { pattern: '$RECV.bumps.get($NAME).unwrap()', replace: (r, n) => `${r}.bumps.${n}` },
    { pattern: '$RECV.bumps.get($NAME).copied()', replace: (r, n) => `${r}.bumps.${n}` },
    { pattern: '$RECV.bumps.get($NAME)', replace: (r, n) => `${r}.bumps.${n}` },
  ];

  // Track byte ranges already edited to avoid double-edits on nested matches
  const editedRanges: Array<[number, number]> = [];
  const overlaps = (s: number, e: number) =>
    editedRanges.some(([rs, re]) => !(e <= rs || s >= re));

  for (const { pattern, replace } of bumpsGetPatterns) {
    const matches = rootNode.findAll({ rule: { pattern } });
    for (const m of matches) {
      const range = m.range();
      const start = range.start.index;
      const end = range.end.index;
      if (overlaps(start, end)) continue;

      const recv = m.getMatch("RECV");
      const nameNode = m.getMatch("NAME");
      if (!recv || !nameNode) continue;

      const nameText = nameNode.text().trim();
      // Must be a string literal arg
      const strMatch = nameText.match(/^"([A-Za-z_][A-Za-z0-9_]*)"$/);
      if (!strMatch) continue;

      edits.push(m.replace(replace(recv.text(), strMatch[1])));
      editedRanges.push([start, end]);
    }
  }

  // -----------------------------------------------------------------
  // Transform 6: `ctx.bumps["name"]` → `ctx.bumps.name`
  // -----------------------------------------------------------------
  const indexExprs = rootNode.findAll({
    rule: {
      pattern: '$RECV.bumps[$IDX]',
    },
  });

  for (const m of indexExprs) {
    const range = m.range();
    if (overlaps(range.start.index, range.end.index)) continue;

    const recv = m.getMatch("RECV");
    const idx = m.getMatch("IDX");
    if (!recv || !idx) continue;

    const idxText = idx.text().trim();
    const strMatch = idxText.match(/^"([A-Za-z_][A-Za-z0-9_]*)"$/);
    if (!strMatch) continue;

    edits.push(m.replace(`${recv.text()}.bumps.${strMatch[1]}`));
    editedRanges.push([range.start.index, range.end.index]);
  }

  // -----------------------------------------------------------------
  // Transform 7: Comment out `impl EventData for X { ... }` blocks
  // -----------------------------------------------------------------
  const implBlocks = rootNode.findAll({
    rule: { kind: "impl_item", regex: "EventData" },
  });

  for (const impl_ of implBlocks) {
    const text = impl_.text();
    // Only target blocks that actually implement the EventData trait
    if (!/^\s*impl(\s*<[^>]*>)?\s+EventData\b/.test(text)) continue;

    const commented = text
      .split("\n")
      .map((l) => `// ${l}`)
      .join("\n");
    edits.push(
      impl_.replace(
        `// TODO(anchor-0.30): EventData trait was removed. Delete this impl block once verified.\n${commented}`,
      ),
    );
  }

  // -----------------------------------------------------------------
  // Transform 8: Flag `CLOSED_ACCOUNT_DISCRIMINATOR` usage with a TODO
  // (we don't auto-rewrite because the right replacement depends on context)
  // -----------------------------------------------------------------
  const closedConsts = rootNode.findAll({
    rule: {
      kind: "identifier",
      regex: "^CLOSED_ACCOUNT_DISCRIMINATOR$",
    },
  });

  // Only annotate the *first* usage per file to avoid noisy duplicates
  const seenLines = new Set<number>();
  for (const ident of closedConsts) {
    const line = ident.range().start.line;
    if (seenLines.has(line)) continue;
    seenLines.add(line);
    // Replace the identifier with itself + an inline TODO comment
    edits.push(
      ident.replace(
        `CLOSED_ACCOUNT_DISCRIMINATOR /* TODO(anchor-0.30): CLOSED_ACCOUNT_DISCRIMINATOR was removed; use anchor_lang::__private::CLOSED_ACCOUNT_DISCRIMINATOR or remove. */`,
      ),
    );
  }

  if (edits.length === 0) return null;
  return rootNode.commitEdits(edits);
};

export default codemod;
