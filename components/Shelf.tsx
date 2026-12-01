import BookCover from "./BookCover";
import type { ShelfTopic } from "@/lib/content";

const shortName = (who = "") => who.replace(/（.*?）|\(.*?\)/g, "").trim();

/** The shelf: one row of books per topic, numbered; each title names the problem the post solves. */
export default function Shelf({ topics }: { topics: ShelfTopic[] }) {
  const total = topics.reduce((n, t) => n + t.posts.length, 0);
  return (
    <section className="gallery shelf">
      <header className="gallery-head">
        <h1 className="h-display">
          Shelf<sup className="gallery-total">{total}</sup>
        </h1>
      </header>
      {topics.length ? (
        topics.map((t) => (
          <section key={t.name} className="shelf-topic" aria-labelledby={`topic-${t.n}`}>
            <h2 id={`topic-${t.n}`} className="shelf-topic-title">
              <span className="shelf-n">{t.n}</span>
              {t.name}
            </h2>
            <div className="shelf-books">
              {t.posts.map((p) => {
                const own = Boolean(p.body?.trim());
                return (
                  <a key={p.id} className="shelf-book" href={own ? `/shelf/${p.id}` : p.url} {...(own ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
                    <BookCover post={p} topic={t.name} />
                    <span className="shelf-book-meta">
                      <span className="shelf-ch">第 {p.ch} 篇</span>
                      {p.format && <span className="shelf-tag">{p.format}</span>}
                    </span>
                    <span className="shelf-book-title">{p.title}</span>
                    {p.author && <span className="shelf-tag shelf-who">{shortName(p.author)}</span>}
                  </a>
                );
              })}
            </div>
          </section>
        ))
      ) : (
        <div className="gallery-empty">
          <p>书架还是空的。</p>
        </div>
      )}
    </section>
  );
}
