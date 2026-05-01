/**
 * Anchor v0.29 → v0.30 Cargo.toml migration.
 *
 *   1. Bump `anchor-lang`, `anchor-spl`, `anchor-client` from 0.29.x → 0.30.0
 *      (handles both string and inline-table dependency forms)
 *
 * Note: jssg-types does not ship a TOML language module yet, so this script
 * is written without explicit `Codemod<TOML>` typing. The runtime is
 * configured via `language: "toml"` in `workflow.yaml`, and the JSSG runtime
 * provides the same ast-grep API surface used here for all languages.
 */
const ANCHOR_CRATES = ["anchor-lang", "anchor-spl", "anchor-client", "anchor-attribute-account"];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const codemod = async (root: any): Promise<string | null> => {
  const filename = root.filename?.() ?? "";
  if (filename && !filename.endsWith("Cargo.toml")) return null;

  const rootNode = root.root();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const edits: any[] = [];

  // -----------------------------------------------------------------
  // Find every `pair` whose key is an anchor-* crate, then update its
  // version string from 0.29.* → 0.30.0.
  // -----------------------------------------------------------------
  const pairs = rootNode.findAll({ rule: { kind: "pair" } });

  for (const pair of pairs) {
    const keyNode = pair.field("key");
    if (!keyNode) continue;

    const key = keyNode.text().replace(/['"]/g, "").trim();
    if (!ANCHOR_CRATES.includes(key)) continue;

    const original = pair.text();
    // Replace the first 0.29.x version literal with "0.30.0"
    const updated = original.replace(/"0\.29(?:\.[0-9A-Za-z.+-]+)?"/g, '"0.30.0"');
    if (updated !== original) {
      edits.push(pair.replace(updated));
    }
  }

  if (edits.length === 0) return null;
  return rootNode.commitEdits(edits);
};

export default codemod;
