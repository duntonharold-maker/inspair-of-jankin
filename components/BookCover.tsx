import { SHELF_LABEL, type Post } from "@/lib/types";

/**
 * A shelf post as a book: a cover set in type on one of the site's colours, with a spine on the left and
 * the pages showing behind it on the right. Its type scales with its width (container units), so the
 * same cover works on the shelf and as the small one beside an article's title.
 */
export default function BookCover({ post, topic, mini = false }: { post: Post; topic: string; mini?: boolean }) {
  const c = post.cover ?? { title: post.format || SHELF_LABEL[post.kind], tone: "stage" as const, art: "plain" as const };
  return (
    <span className={`book${mini ? " book--mini" : ""}`} aria-hidden="true">
      <span className={`cover cover--${c.tone} art--${c.art}`}>
        <span className="cover-art" />
        <span className="cover-text">
          {c.kicker && <span className="cover-kicker">{c.kicker}</span>}
          <span className="cover-title">{c.title}</span>
          {c.sub && <span className="cover-sub">{c.sub}</span>}
        </span>
        <span className="cover-imprint">inspair · {topic}</span>
      </span>
    </span>
  );
}
