import type { Metadata } from "next";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import Shelf, { type ShelfEntry } from "@/components/Shelf";
import { getContent, getPosts } from "@/lib/content";
import { readMinutes } from "@/lib/markdown";
import { repoUrl } from "@/lib/repo";

export const metadata: Metadata = { title: "书架", description: "学习方法、我写的文章和 AI 教程：每篇先说它解决什么问题。" };

export default function ShelfPage() {
  const { site } = getContent();
  // the list only needs each post's card; the articles stay on their own pages
  const posts: ShelfEntry[] = getPosts().map(({ body, images: _i, copy: _c, ...p }) => ({
    ...p,
    hasArticle: Boolean(body?.trim()),
    ...(body?.trim() ? { minutes: readMinutes(body) } : {}),
  }));
  return (
    <>
      <Nav site={site} />
      <Shelf posts={posts} />
      <Footer site={site} repoUrl={repoUrl()} current="shelf" />
    </>
  );
}
