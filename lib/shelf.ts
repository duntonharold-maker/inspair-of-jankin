/**
 * The shelf (/shelf): study methods, my own articles and AI tutorials, each written up as one article.
 * Posts are added through MCP when a link is pasted into a chat. One link is one article: a post is made
 * from exactly one link, and a link already on the shelf can't be added again.
 */
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { normalizeUrl } from "./links";
import { imagesOf } from "./markdown";
import { fetchMedia, ingest } from "./media";
import { newId } from "./ops";
import { MEDIA_DIR, getStore, type FileWrite, type Snapshot } from "./store";
import { COVER_ARTS, COVER_TONES, SHELF_KINDS, SHELF_LEVELS, type Post, type PostImage } from "./types";

const text = (max: number) => z.string().trim().max(max);

export const BODY_HELP = `The article, in Chinese, in this small markdown (no HTML):
## 小标题 — starts a section; write the sections around what the reader gets, not the source's layout
### 小标题 — a heading inside a section, e.g. one item of a list of patterns
plain paragraphs, with **加粗**, \`代码\` and [文字](https://…)
- 条目 — a list;  1. 条目 — numbered steps;  !- 条目 — things not to do
名称 :: 说明 — one row of a parameter table per line
> 引文 — a quote (e.g. what the poster said); a last line "> — 某人" names them
\`\`\`标签 … \`\`\` — a block the reader copies (a prompt, a spec), with 标签 as its name
![说明](图片地址) — a picture on its own line: the source's own image address (downloaded and kept on the
site), or a /media/ path already on the site. ![说明](地址 "small") shows a picture with big type and little
on it smaller. Put each picture under the section it explains.`;

export const PostFields = z.object({
  kind: z.enum(SHELF_KINDS).describe("writing (我的文章, the user's own), method (学习方法) or tutorial (AI 教程)"),
  title: text(80)
    .min(1)
    .describe("The problem the post solves, as the reader would say it, in Chinese, e.g. 「跟 AI 说『做简洁一点』，界面还是又乱又花」 — not the source's own title"),
  summary: text(80).optional().describe("One line under the title in the list: what the reader gets, e.g. 「五条前端规范，写进 DESIGN.md」"),
  dek: text(300).optional().describe("Two sentences under the article's title: why the problem happens and what the post does about it"),
  url: z.string().url().optional().describe("The one link this post is made from (required for a tutorial)"),
  author: text(80).optional().describe("Who made it, e.g. 「Leo（@double_burger_2）」"),
  format: text(12).optional().describe("What it is: 图解, 卡片, 文章, 长文, 视频, 课程…"),
  level: z.enum(SHELF_LEVELS).optional(),
  tags: z.array(text(20).min(1)).max(8).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("When the source was published, YYYY-MM-DD"),
  body: text(40000).optional().describe(BODY_HELP),
  copy: z
    .object({ label: text(20).min(1).describe("e.g. 复制提示词, 复制为 DESIGN.md"), text: text(20000).min(1) })
    .optional()
    .describe("The article's main button: the prompt or spec the reader came for, ready to paste"),
  refs: z
    .array(z.object({ name: text(80).min(1), url: z.string().url(), note: text(40).optional().describe("e.g. X 长文, zacharyzhang.com") }))
    .max(6)
    .optional()
    .describe("Originals the post quotes or is built on (listed as 引用原文). Never a reason to put two posts in one."),
  steps: z.array(text(80).min(1)).max(8).optional().describe("For a method: its steps, shown on its card in the list"),
  topic: text(16)
    .min(1)
    .describe("The topic it belongs to, e.g. 「AI 写界面」, 「AI 出图」: reuse a topic already on the shelf (search_posts lists them) when it fits; the shelf groups posts by topic"),
  cover: z
    .object({
      title: text(12).min(1).describe("Two to six characters or one short word set large, e.g. 「干净界面」, 「style.json」"),
      kicker: text(14).optional().describe("A small line above it, e.g. 「让 AI 写出」"),
      sub: text(24).optional().describe("A small line below it, e.g. 「五条规范 · DESIGN.md」"),
      tone: z.enum(COVER_TONES).describe("coral, blue, ink (midnight) or stage (light grey); vary it from the covers next to it in the topic"),
      art: z.enum(COVER_ARTS).describe("The lines on it: grid, rings, rays or plain"),
    })
    .describe("The post's book cover on the shelf"),
});
export type PostFieldsInput = z.infer<typeof PostFields>;

const taken = (snap: Snapshot) => new Set([...snap.items.map((i) => i.id), ...snap.links.map((l) => l.id), ...snap.posts.map((p) => p.id)]);
const repoPathOf = (src: string) => `public${src}`;
const filesOf = (img: PostImage) => [img.src, img.thumb].filter((s): s is string => Boolean(s)).map(repoPathOf);

function sameLink(snap: Snapshot, url: string, except?: string) {
  const key = normalizeUrl(url);
  return snap.posts.find((p) => p.id !== except && p.url && normalizeUrl(p.url) === key);
}

/**
 * Downloads the pictures the body points at on other sites and puts them on this one: the body then points
 * at /media/…, and `images` lists every picture it shows with its size.
 */
async function bringImages(id: string, body: string, known: PostImage[]) {
  const images: PostImage[] = [];
  const files: FileWrite[] = [];
  const moved = new Map<string, string>();
  for (const src of imagesOf(body)) {
    if (moved.has(src) || images.some((i) => i.src === src)) continue;
    if (src.startsWith("/media/")) {
      images.push(known.find((i) => i.src === src) ?? { src });
      continue;
    }
    if (!/^https?:\/\//i.test(src)) throw new Error(`Picture "${src}" must be a web address or a /media/ path.`);
    const got = await fetchMedia(src).catch((e) => Promise.reject(new Error(`Picture ${src}: ${e instanceof Error ? e.message : e}`)));
    const m = await ingest(got.buffer, { filename: got.filename });
    if (m.media.type !== "image" && m.media.type !== "svg") throw new Error(`Picture ${src} is a ${m.media.type}, not a picture.`);
    const name = `${id}-s${randomBytes(2).toString("hex")}`;
    const img: PostImage = { src: `/media/${name}.${m.ext}`, width: m.media.width, height: m.media.height };
    files.push({ path: `${MEDIA_DIR}/${name}.${m.ext}`, content: m.buffer });
    if (m.thumb) {
      img.thumb = `/media/${name}.thumb.webp`;
      files.push({ path: `${MEDIA_DIR}/${name}.thumb.webp`, content: m.thumb });
    }
    moved.set(src, img.src);
    images.push(img);
  }
  let out = body;
  // the address as a whole: followed by ")" or by the picture's "small"
  for (const [from, to] of moved) out = out.split(`](${from})`).join(`](${to})`).split(`](${from} `).join(`](${to} `);
  return { body: out, images, files };
}

function clean(f: Partial<PostFieldsInput>): Partial<Post> {
  const out: Partial<Post> = {};
  for (const k of ["title", "summary", "dek", "author", "format", "date", "body"] as const) if (f[k]) out[k] = f[k];
  if (f.url) out.url = normalizeUrl(f.url);
  if (f.level) out.level = f.level;
  if (f.kind) out.kind = f.kind;
  if (f.tags) out.tags = [...new Set(f.tags)];
  if (f.copy) out.copy = f.copy;
  if (f.refs) out.refs = f.refs.map((r) => ({ ...r, url: normalizeUrl(r.url) }));
  if (f.steps) out.steps = f.steps;
  if (f.topic) out.topic = f.topic;
  if (f.cover) out.cover = f.cover;
  return out;
}

/** Puts a new article on the shelf. */
export async function addPost(fields: PostFieldsInput) {
  if (fields.kind === "tutorial" && !fields.url) throw new Error("A tutorial needs the link it is made from (url).");
  const store = getStore();
  const now = new Date();
  const before = await store.read();
  if (fields.url) {
    const same = sameLink(before, fields.url);
    if (same) throw new Error(`This link is already on the shelf as 「${same.title}」 (${same.id}). One link is one article: change that one with update_post.`);
  }
  let id = newId(now);
  while (taken(before).has(id)) id = newId(now);
  const brought = fields.body ? await bringImages(id, fields.body, []) : null;
  return store.mutate((snap) => {
    if (taken(snap).has(id)) throw new Error("Someone else just used this id; try again.");
    if (fields.url && sameLink(snap, fields.url)) throw new Error("This link was just added to the shelf.");
    const post: Post = {
      id,
      kind: fields.kind,
      title: fields.title,
      tags: [],
      images: brought?.images ?? [],
      refs: [],
      steps: [],
      ...clean(fields),
      ...(brought ? { body: brought.body } : {}),
      createdAt: now.toISOString(),
    } as Post;
    return {
      posts: [post, ...snap.posts],
      addFiles: brought?.files ?? [],
      message: `inspair: shelf add "${post.title}" (${id})`,
      result: post,
    };
  });
}

export const PostUpdate = PostFields.partial()
  .extend({
    id: z.string(),
    copy: PostFields.shape.copy.unwrap().nullable().optional().describe("The main button; null removes it"),
  })
  .strict();

/** Changes a post: only the fields given change; an empty string clears a line of text. */
export async function updatePost(spec: z.infer<typeof PostUpdate>) {
  const store = getStore();
  const { id, copy, ...fields } = spec;
  const before = await store.read();
  const old = before.posts.find((p) => p.id === id);
  if (!old) throw new Error(`No post with id "${id}".`);
  if (fields.url) {
    const same = sameLink(before, fields.url, id);
    if (same) throw new Error(`That link is already 「${same.title}」 (${same.id}). One link is one article.`);
  }
  const brought = fields.body ? await bringImages(id, fields.body, old.images) : null;
  return store.mutate((snap) => {
    const cur = snap.posts.find((p) => p.id === id);
    if (!cur) throw new Error(`No post with id "${id}".`);
    const next: Post = { ...cur, ...clean(fields), updatedAt: new Date().toISOString() };
    for (const k of ["summary", "dek", "author", "format", "date", "url", "body"] as const) if (fields[k] === "") delete next[k];
    if (copy === null) delete next.copy;
    else if (copy) next.copy = copy;
    if (next.kind === "tutorial" && !next.url) throw new Error("A tutorial needs the link it is made from (url).");
    let gone: PostImage[] = [];
    if (brought) {
      next.body = brought.body;
      next.images = brought.images;
    } else if (fields.body === "") next.images = [];
    if (brought || fields.body === "") gone = cur.images.filter((i) => !next.images.some((n) => n.src === i.src));
    return {
      posts: snap.posts.map((p) => (p === cur ? next : p)),
      addFiles: brought?.files ?? [],
      deleteFiles: gone.flatMap(filesOf),
      message: `inspair: shelf update "${next.title}" (${id})`,
      result: next,
    };
  });
}

/** Takes posts off the shelf, with their pictures. */
export async function deletePosts(ids: string[]) {
  return getStore().mutate((snap) => {
    const gone = snap.posts.filter((p) => ids.includes(p.id));
    if (!gone.length) throw new Error(`No posts found for: ${ids.join(", ")}`);
    return {
      posts: snap.posts.filter((p) => !gone.includes(p)),
      deleteFiles: gone.flatMap((p) => p.images.flatMap(filesOf)),
      message: `inspair: shelf delete ${gone.length} post(s) (${gone.map((p) => p.id).join(", ")})`,
      result: { deleted: gone.map((p) => p.id) },
    };
  });
}

export function searchPosts(snap: Snapshot, q: { query?: string; kind?: Post["kind"]; limit?: number }) {
  const words = (q.query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const list = snap.posts.filter((p) => {
    if (q.kind && p.kind !== q.kind) return false;
    const hay = [p.title, p.summary, p.dek, p.url, p.author, p.format, ...p.tags, p.body].join(" ").toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  return { total: list.length, posts: list.slice(0, q.limit ?? 50) };
}
