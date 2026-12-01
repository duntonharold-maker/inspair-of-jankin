/** Build-time content for the pages. JSON is bundled at build time, so nothing reads the disk at runtime. */
import itemsJson from "@/content/items.json";
import linksJson from "@/content/links.json";
import shelfJson from "@/content/shelf.json";
import siteJson from "@/content/site.json";
import { ItemSchema, LinkSchema, PostSchema, SHELF_LABEL, SiteSchema, type Item, type Link, type Post, type Site } from "./types";

// pictures still in the inbox (collected, not filed yet) stay off the site
const items = ItemSchema.array()
  .parse(itemsJson)
  .filter((i) => !i.inbox)
  .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
const site = SiteSchema.parse(siteJson);

export function getContent(): { items: Item[]; site: Site } {
  return { items, site };
}

// saved websites, newest first; ones still in the inbox stay off /links
const links = LinkSchema.array()
  .parse(linksJson)
  .filter((l) => !l.inbox)
  .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export function getLinks(): Link[] {
  return links;
}

// the shelf: posts grouped by topic, topics in the order they started, each topic's posts oldest first
// (第 01 篇 is where to begin); a post without a topic sits under its kind
export type ShelfPost = Post & { topicName: string; topicN: string; ch: string };
export type ShelfTopic = { n: string; name: string; posts: ShelfPost[] };

const when = (p: Post) => p.date ?? p.createdAt.slice(0, 10);
const pad = (n: number) => String(n).padStart(2, "0");
const shelf: ShelfTopic[] = (() => {
  const all = PostSchema.array().parse(shelfJson);
  const byTopic = new Map<string, Post[]>();
  for (const p of [...all].sort((a, b) => when(a).localeCompare(when(b)) || a.createdAt.localeCompare(b.createdAt))) {
    const name = p.topic || SHELF_LABEL[p.kind];
    byTopic.set(name, [...(byTopic.get(name) ?? []), p]);
  }
  return [...byTopic].map(([name, list], t) => ({
    n: pad(t + 1),
    name,
    posts: list.map((p, i) => ({ ...p, topicName: name, topicN: pad(t + 1), ch: pad(i + 1) })),
  }));
})();

export function getShelf(): ShelfTopic[] {
  return shelf;
}

/** Every post, in the shelf's order. */
export function getPosts(): ShelfPost[] {
  return shelf.flatMap((t) => t.posts);
}
