import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import ShelfArticle from "@/components/ShelfArticle";
import { getContent, getPosts } from "@/lib/content";
import { repoUrl } from "@/lib/repo";

export const dynamicParams = false;

// posts written up as articles; the rest open their link straight from the shelf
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
  const post = list.find((p) => p.id === id);
  if (!post) notFound();
  // read next: the rest of its topic in order after it, then the other topics
  const at = list.indexOf(post);
  const after = [...list.slice(at + 1), ...list.slice(0, at)];
  const more = [...after.filter((p) => p.topicName === post.topicName), ...after.filter((p) => p.topicName !== post.topicName)].slice(0, 2);
  const { site } = getContent();
  return (
    <>
      <Nav site={site} />
      <main className="art-page">
        <ShelfArticle post={post} more={more} />
      </main>
      <Footer site={site} repoUrl={repoUrl()} />
    </>
  );
}
