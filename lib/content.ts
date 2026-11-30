/** Build-time content for the pages. JSON is bundled at build time, so nothing reads the disk at runtime. */
import itemsJson from "@/content/items.json";
import linksJson from "@/content/links.json";
import shelfJson from "@/content/shelf.json";
import siteJson from "@/content/site.json";
import { ItemSchema, LinkSchema, PostSchema, SHELF_KINDS, SiteSchema, type Item, type Link, type Post, type Site } from "./types";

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

// the shelf's posts in the order the page lists them: my articles, methods, tutorials, newest first in each
const posts = PostSchema.array()
  .parse(shelfJson)
  .sort((a, b) => SHELF_KINDS.indexOf(a.kind) - SHELF_KINDS.indexOf(b.kind) || (b.date ?? b.createdAt).localeCompare(a.date ?? a.createdAt));

export function getPosts(): Post[] {
  return posts;
}
