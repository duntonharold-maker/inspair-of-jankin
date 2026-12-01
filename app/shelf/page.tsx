import type { Metadata } from "next";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import Shelf from "@/components/Shelf";
import { getContent, getShelf } from "@/lib/content";
import { repoUrl } from "@/lib/repo";

export const metadata: Metadata = { title: "书架", description: "学习方法、我写的文章和 AI 教程：每篇先说它解决什么问题。" };

export default function ShelfPage() {
  const { site } = getContent();
  return (
    <>
      <Nav site={site} />
      <Shelf topics={getShelf()} />
      <Footer site={site} repoUrl={repoUrl()} current="shelf" />
    </>
  );
}
