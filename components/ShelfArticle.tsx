import { ArrowLeft, ArrowUpRight, Ban } from "lucide-react";
import BookCover from "./BookCover";
import CopyButton from "./CopyButton";
import ShelfReader from "./ShelfReader";
import type { ShelfPost } from "@/lib/content";
import { parseBlocks, parseInline, readMinutes, sectionsOf, type Block } from "@/lib/markdown";
import type { PostImage } from "@/lib/types";

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
const pad = (n: number) => String(n).padStart(2, "0");

function Inline({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((s, n) =>
        s.t === "b" ? (
          <b key={n}>{s.text}</b>
        ) : s.t === "code" ? (
          <code key={n}>{s.text}</code>
        ) : s.t === "a" ? (
          <a key={n} className="link" href={s.href} {...(s.href.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
            {s.text}
          </a>
        ) : (
          s.text
        ),
      )}
    </>
  );
}

/**
 * A picture fits one screen: dense pictures may take most of its height, ones with big type and little on
 * them ("small") are kept smaller. Its size is set before it loads, so the page doesn't jump.
 */
function Figure({ block, image }: { block: Extract<Block, { t: "img" }>; image?: PostImage }) {
  const w = image?.width ?? 4;
  const h = image?.height ?? 3;
  const cap = block.small ? "min(52vh, 26rem)" : "min(80vh, 46rem)";
  return (
    <figure className="art-figure">
      <button className="art-zoom" type="button" data-zoom={block.src} style={{ width: `min(100%, calc(${cap} * ${w} / ${h}))` }} aria-label={`放大看：${block.alt || "图片"}`}>
        <img
          src={block.src}
          srcSet={image?.thumb && image.width ? `${image.thumb} 800w, ${block.src} ${image.width}w` : undefined}
          sizes={`min(100vw, calc(${cap} * ${w} / ${h}))`}
          alt={block.alt}
          loading="lazy"
          decoding="async"
          style={{ aspectRatio: `${w} / ${h}` }}
        />
      </button>
      {block.alt && <figcaption>{block.alt}</figcaption>}
    </figure>
  );
}

function Blocks({ blocks, images }: { blocks: Block[]; images: PostImage[] }) {
  return blocks.map((b, n) => {
    switch (b.t) {
      case "p":
        return (
          <p key={n}>
            <Inline text={b.text} />
          </p>
        );
      case "h3":
        return (
          <h3 key={n}>
            <Inline text={b.text} />
          </h3>
        );
      case "ul":
        return (
          <ul key={n} className="art-list">
            {b.items.map((t, k) => (
              <li key={k}>
                <Inline text={t} />
              </li>
            ))}
          </ul>
        );
      case "ol":
        return (
          <ol key={n} className="art-steps">
            {b.items.map((t, k) => (
              <li key={k}>
                <span className="art-step-n">{k + 1}</span>
                <span>
                  <Inline text={t} />
                </span>
              </li>
            ))}
          </ol>
        );
      case "ban":
        return (
          <ul key={n} className="art-bans" aria-label="不要">
            {b.items.map((t, k) => (
              <li key={k}>
                <Ban />
                <span>
                  <Inline text={t} />
                </span>
              </li>
            ))}
          </ul>
        );
      case "spec":
        return (
          <dl key={n} className="art-spec">
            {b.rows.map(([k, v], i) => (
              <div key={i}>
                <dt>{k}</dt>
                <dd>
                  <Inline text={v ?? ""} />
                </dd>
              </div>
            ))}
          </dl>
        );
      case "quote":
        return (
          <blockquote key={n} className="art-quote">
            <p>
              <Inline text={b.text} />
            </p>
            {b.by && <footer>{b.by}</footer>}
          </blockquote>
        );
      case "code":
        return (
          <div key={n} className="art-code">
            <div className="art-code-head">
              <span>{b.label || "文本"}</span>
              <CopyButton className="copy-btn--quiet" text={b.text} what={b.label || "文本"} />
            </div>
            <pre>
              <code>{b.text}</code>
            </pre>
          </div>
        );
      case "img":
        return <Figure key={n} block={b} image={images.find((i) => i.src === b.src)} />;
      default:
        return null;
    }
  });
}

/**
 * One article of the shelf, read on a sheet of paper (after book.oiloil.org's reading pages): the contents
 * in the margin on wide screens, the cover and title at the top of the page, then the article at 16px on
 * 30px lines, its sources, what to read next and the way back.
 */
export default function ShelfArticle({ post, more }: { post: ShelfPost; more: ShelfPost[] }) {
  let n = 0;
  const parts = sectionsOf(parseBlocks(post.body ?? "")).map((part) => ({ ...part, id: part.title ? `s${pad(++n)}` : undefined, n }));
  const date = (post.date ?? post.createdAt.slice(0, 10)).replaceAll("-", ".");
  const sources = [
    ...(post.url ? [{ role: "出处", name: post.author || hostOf(post.url), note: [hostOf(post.url), post.format].filter(Boolean).join(" · "), url: post.url }] : []),
    ...post.refs.map((r) => ({ role: "引用原文", name: r.name, note: r.note ?? hostOf(r.url), url: r.url })),
  ];
  const back = (
    <>
      <ArrowLeft className="ic-back" />
      返回 Shelf
    </>
  );
  return (
    <div className="read">
      <ShelfReader />
      <aside className="read-rail">
        <a className="back read-back" href="/shelf">
          <ArrowLeft className="ic-back" />
          Shelf
        </a>
        {n > 1 && (
          <nav className="read-toc" aria-label="目录">
            {parts
              .filter((p) => p.id)
              .map((p) => (
                <a key={p.id} href={`#${p.id}`} data-sec={p.id}>
                  {p.title}
                </a>
              ))}
          </nav>
        )}
      </aside>

      <article className="paper">
        <header className="paper-head">
          <BookCover post={post} topic={post.topicName} mini />
          <div className="paper-who">
            <h1 className="paper-title">{post.title}</h1>
            <div className="paper-meta">
              <span className="shelf-tag">
                {post.topicName} · 第 {post.ch} 篇
              </span>
              {post.author && <span className="shelf-tag">{post.author}</span>}
              <time className="dim" dateTime={post.date}>
                {date}
              </time>
              <span className="dim">约 {readMinutes(post.body ?? "")} 分钟阅读</span>
            </div>
            {post.copy && <CopyButton className="copy-btn--prompt paper-copy" text={post.copy.text} label={post.copy.label} what={post.copy.label.replace(/^复制(为)?\s*/, "") || "内容"} />}
          </div>
        </header>
        {post.dek && <p className="paper-dek">{post.dek}</p>}

        <div className="art-prose">
          {parts.map((part, i) => (
            <section key={i} id={part.id}>
              {part.title && (
                <h2>
                  <span className="art-sec-n">§ {pad(part.n)}</span>
                  {part.title}
                </h2>
              )}
              <Blocks blocks={part.blocks} images={post.images} />
            </section>
          ))}
        </div>

        {sources.length > 0 && (
          <section className="paper-end" aria-labelledby="sources">
            <h2 id="sources">出处</h2>
            <div className="art-srcs">
              {sources.map((s) => (
                <a key={s.url} className="art-src" href={s.url} target="_blank" rel="noopener noreferrer">
                  <span className="art-src-role">{s.role}</span>
                  <span className="art-src-name">
                    {s.name}
                    {s.note && <small>{s.note}</small>}
                  </span>
                  <ArrowUpRight className="ic-out" />
                </a>
              ))}
            </div>
          </section>
        )}

        {more.length > 0 && (
          <section className="paper-end" aria-labelledby="more">
            <h2 id="more">接着读</h2>
            <div className="paper-more">
              {more.map((p) => (
                <a key={p.id} className="paper-more-card" href={`/shelf/${p.id}`}>
                  <BookCover post={p} topic={p.topicName} mini />
                  <span className="paper-more-text">
                    <span className="paper-more-title">{p.title}</span>
                    {p.summary && <span className="paper-more-why">{p.summary}</span>}
                  </span>
                </a>
              ))}
            </div>
          </section>
        )}

        <a className="back read-back read-back--end" href="/shelf">
          {back}
        </a>
      </article>
    </div>
  );
}
