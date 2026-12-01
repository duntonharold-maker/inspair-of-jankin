/**
 * The shelf's article format: a small markdown, read line by line. Nothing in it becomes raw HTML.
 *
 *   ## 小标题                      starts a section
 *   ### 小标题                     a heading inside a section
 *   正文，**加粗**、`代码`、[链接](https://…)
 *   - 条目                         a list
 *   1. 条目                        numbered steps
 *   !- 条目                        a list of things not to do
 *   名称 :: 说明                    a table of parameters, one row per line
 *   > 引文                         a quote; a last line "> — 某人" says whose
 *   ```标签                        a block to copy (a prompt, a spec), closed by ```
 *   ![说明](图片地址)               a picture on its own line; add "small" — ![说明](地址 "small") — for one
 *                                  with big type and little on it, which is shown smaller
 */

export type Block =
  | { t: "h2"; text: string }
  | { t: "h3"; text: string }
  | { t: "p"; text: string }
  | { t: "ul" | "ol" | "ban"; items: string[] }
  | { t: "spec"; rows: [string, string][] }
  | { t: "quote"; text: string; by?: string }
  | { t: "code"; label: string; text: string }
  | { t: "img"; alt: string; src: string; small: boolean };

export type Span = { t: "text" | "b" | "code"; text: string } | { t: "a"; text: string; href: string };

const IMG = /^!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)$/;
const OL = /^\d+[.、]\s+/;
const CJK = /[　-鿿＀-￯]/;

/** Lines of one paragraph join without a space between Chinese characters, with one otherwise. */
const join = (a: string, b: string) => (CJK.test(a.slice(-1)) && CJK.test(b[0] ?? "") ? a + b : `${a} ${b}`);

export function parseBlocks(md: string): Block[] {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out: Block[] = [];
  let i = 0;
  // consecutive lines that match, with their marker taken off
  const run = (test: (l: string) => boolean, strip: (l: string) => string) => {
    const got: string[] = [];
    while (i < lines.length && test(lines[i].trim())) got.push(strip(lines[i++].trim()));
    return got;
  };
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i++;
      continue;
    }
    if (line.startsWith("```")) {
      const label = line.slice(3).trim();
      const body: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== "```") body.push(lines[i++]);
      i++;
      out.push({ t: "code", label, text: body.join("\n").replace(/^\n+|\s+$/g, "") });
      continue;
    }
    if (line.startsWith("## ")) {
      out.push({ t: "h2", text: line.slice(3).trim() });
      i++;
      continue;
    }
    if (line.startsWith("### ")) {
      out.push({ t: "h3", text: line.slice(4).trim() });
      i++;
      continue;
    }
    const img = line.match(IMG);
    if (img) {
      out.push({ t: "img", alt: img[1].trim(), src: img[2], small: img[3]?.trim() === "small" });
      i++;
      continue;
    }
    if (line.startsWith(">")) {
      const said = run((l) => l.startsWith(">"), (l) => l.replace(/^>\s?/, "").trim()).filter(Boolean);
      const by = said.length > 1 && /^(—|--)\s*/.test(said[said.length - 1]) ? said.pop()!.replace(/^(—|--)\s*/, "") : undefined;
      out.push({ t: "quote", text: said.reduce(join), ...(by ? { by } : {}) });
      continue;
    }
    if (line.startsWith("!- ")) {
      out.push({ t: "ban", items: run((l) => l.startsWith("!- "), (l) => l.slice(3).trim()) });
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      out.push({ t: "ul", items: run((l) => /^[-*]\s+/.test(l), (l) => l.replace(/^[-*]\s+/, "")) });
      continue;
    }
    if (OL.test(line)) {
      out.push({ t: "ol", items: run((l) => OL.test(l), (l) => l.replace(OL, "")) });
      continue;
    }
    if (line.includes(" :: ")) {
      const rows = run((l) => l.includes(" :: "), (l) => l);
      out.push({ t: "spec", rows: rows.map((r) => r.split(" :: ").map((s) => s.trim()) as [string, string]) });
      continue;
    }
    // a paragraph runs to the next blank line or the next line that starts something else
    const para: string[] = [line];
    i++;
    while (i < lines.length) {
      const l = lines[i].trim();
      if (!l || l.startsWith("```") || l.startsWith("## ") || l.startsWith("### ") || l.startsWith(">") || l.startsWith("!- ") || /^[-*]\s+/.test(l) || OL.test(l) || IMG.test(l) || l.includes(" :: ")) break;
      para.push(l);
      i++;
    }
    out.push({ t: "p", text: para.reduce(join) });
  }
  return out;
}

const INLINE = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g;

/** Bold, code and links inside a line. Only web addresses and paths on this site become links. */
export function parseInline(s: string): Span[] {
  const out: Span[] = [];
  let at = 0;
  for (const m of s.matchAll(INLINE)) {
    if (m.index > at) out.push({ t: "text", text: s.slice(at, m.index) });
    if (m[1] !== undefined) out.push({ t: "b", text: m[1] });
    else if (m[2] !== undefined) out.push({ t: "code", text: m[2] });
    else out.push({ t: "a", text: m[3], href: m[4] });
    at = m.index + m[0].length;
  }
  if (at < s.length) out.push({ t: "text", text: s.slice(at) });
  return out;
}

/** The body cut at its headings: what comes before the first one, then one part per heading. */
export function sectionsOf(blocks: Block[]) {
  const parts: { title?: string; blocks: Block[] }[] = [{ blocks: [] }];
  for (const b of blocks) {
    if (b.t === "h2") parts.push({ title: b.text, blocks: [] });
    else parts[parts.length - 1].blocks.push(b);
  }
  return parts.filter((p) => p.title || p.blocks.length);
}

/** Every picture the body shows, in order. */
export const imagesOf = (md: string) => parseBlocks(md).flatMap((b) => (b.t === "img" ? [b.src] : []));

/** Reading time in minutes: about 400 Chinese characters or 200 English words a minute, and a while per picture. */
export function readMinutes(md: string) {
  const blocks = parseBlocks(md);
  const text = blocks.map((b) => ("text" in b ? b.text : "items" in b ? b.items.join("") : b.t === "spec" ? b.rows.flat().join("") : "")).join("");
  const cjk = (text.match(new RegExp(CJK.source, "g")) ?? []).length;
  const words = text.replace(new RegExp(CJK.source, "g"), " ").split(/\s+/).filter(Boolean).length;
  const pictures = blocks.filter((b) => b.t === "img").length;
  return Math.max(1, Math.round(cjk / 400 + words / 200 + pictures * 0.25));
}
