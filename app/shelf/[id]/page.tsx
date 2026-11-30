import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import ShelfArticle from "@/components/ShelfArticle";
import { getContent, getPosts } from "@/lib/content";
import { repoUrl } from "@/lib/repo";

export const dynamicParams = false;

// posts written up as articles; the rest open their link straight from the list
const articles = () => getPosts().filter((p) => p.body?.trim());

export function generateStaticParams() {
  return articles().map((p) => ({ id: p.id }));
}

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const post = articles().find((p) => p.id === id);
  if (!post) return {};
  const cover = post.images[0];
  return {
    title: post.title,
    description: (post.dek || post.summary)?.slice(0, 160),
    openGraph: cover ? { images: [cover.thumb ?? cover.src] } : undefined,
  };
}

export default async function ShelfPostPage({ params }: Props) {
  const { id } = await params;
  const list = articles();
  const at = list.findIndex((p) => p.id === id);
  if (at === -1) notFound();
  const next = list.length > 1 ? list[(at + 1) % list.length] : undefined;
  const { site } = getContent();
  return (
    <>
      <Nav site={site} />
      <main className="art-page">
        <ShelfArticle post={list[at]} next={next} />
      </main>
      <Footer site={site} repoUrl={repoUrl()} />
    </>
  );
}
