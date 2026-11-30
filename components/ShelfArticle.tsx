import { ArrowLeft, ArrowRight, ArrowUpRight, Ban } from "lucide-react";
import CopyButton from "./CopyButton";
import ShelfReader from "./ShelfReader";
import { parseBlocks, parseInline, readMinutes, sectionsOf, type Block } from "@/lib/markdown";
import { SHELF_LABEL, type Post, type PostImage } from "@/lib/types";

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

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
  const cap = block.small ? "min(56vh, 30rem)" : "min(84vh, 60rem)";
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
                <Inline text={t} />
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

/** One article of the shelf, set for reading: one column at a reading measure on a white page. */
export default function ShelfArticle({ post, next }: { post: Post; next?: Post }) {
  const parts = sectionsOf(parseBlocks(post.body ?? ""));
  const date = (post.date ?? post.createdAt.slice(0, 10)).replaceAll("-", ".");
  const kicker = [SHELF_LABEL[post.kind], post.format].filter(Boolean).join(" · ");
  const sources = [
    ...(post.url ? [{ role: "出处", name: post.author || hostOf(post.url), note: [hostOf(post.url), post.format].filter(Boolean).join(" · "), url: post.url }] : []),
    ...post.refs.map((r) => ({ role: "引用原文", name: r.name, note: r.note ?? hostOf(r.url), url: r.url })),
  ];
  return (
    <article className="art">
      <ShelfReader />
      <header className="art-head">
        <a className="back art-back" href="/shelf">
          <ArrowLeft className="ic-back" />
          Shelf
        </a>
        <div className="art-meta">
          <span>{kicker}</span>
          <time dateTime={post.date}>{date}</time>
          <span>阅读约 {readMinutes(post.body ?? "")} 分钟</span>
          {post.copy && <CopyButton className="copy-btn--prompt art-copy" text={post.copy.text} label={post.copy.label} what={post.copy.label.replace(/^复制(为)?\s*/, "") || "内容"} />}
        </div>
        <h1 className="art-title">{post.title}</h1>
        {post.dek && <p className="art-dek">{post.dek}</p>}
        {post.author && <p className="art-credit">{post.kind === "writing" ? post.author : `整理自 ${post.author}`}</p>}
      </header>

      <div className="art-prose">
        {parts.map((part, n) => (
          <section key={n} id={part.title ? `s${n}` : undefined}>
            {part.title && <h2>{part.title}</h2>}
            <Blocks blocks={part.blocks} images={post.images} />
          </section>
        ))}

        {sources.length > 0 && (
          <section className="art-end">
            <h2>出处</h2>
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

        <nav className="art-nav" aria-label="文章导航">
          <a className="back art-back art-back--end" href="/shelf">
            <ArrowLeft className="ic-back" />
            返回 Shelf
          </a>
          {next && (
            <a className="art-next" href={`/shelf/${next.id}`}>
              <span className="art-next-label">下一篇</span>
              <span className="art-next-title">{next.title}</span>
              <ArrowRight className="ic-go" />
            </a>
          )}
        </nav>
      </div>
    </article>
  );
}
