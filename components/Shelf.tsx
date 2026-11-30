"use client";
import { ArrowRight, ArrowUpRight, BookOpen, CirclePlay, Clock, FileText, GraduationCap, Images, Search, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import TabPill from "./TabPill";
import { SHELF_KINDS, SHELF_LABEL, type Post, type ShelfKind } from "@/lib/types";

/** What the list needs of a post: the article body stays on its own page. */
export type ShelfEntry = Omit<Post, "body" | "images" | "copy"> & { minutes?: number; hasArticle: boolean };

const hostOf = (url?: string) => {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "") : "";
  } catch {
    return "";
  }
};
const dateOf = (p: ShelfEntry) => (p.date ?? p.createdAt.slice(0, 10)).replaceAll("-", ".");
const hrefOf = (p: ShelfEntry) => (p.hasArticle ? `/shelf/${p.id}` : p.url!);
const outside = (p: ShelfEntry) => (p.hasArticle ? {} : { target: "_blank", rel: "noopener noreferrer" });

const FORMAT_ICON = [
  [/视频/, CirclePlay],
  [/课程/, GraduationCap],
  [/图解|卡片/, Images],
  [/书/, BookOpen],
] as const;
const iconOf = (format?: string) => FORMAT_ICON.find(([re]) => format && re.test(format))?.[1] ?? FileText;

/** Study methods, my own articles and AI tutorials; each title names the problem the post solves. */
export default function Shelf({ posts }: { posts: ShelfEntry[] }) {
  const [kind, setKind] = useState<"all" | ShelfKind>("all");
  const [query, setQuery] = useState("");
  const field = useRef<HTMLInputElement>(null);

  const kinds = SHELF_KINDS.filter((k) => posts.some((p) => p.kind === k));
  const shown = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return posts.filter((p) => {
      if (kind !== "all" && p.kind !== kind) return false;
      const hay = [p.title, p.summary, p.dek, p.author, hostOf(p.url), p.format, p.level, ...p.tags].join(" ").toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [posts, kind, query]);
  const groups = kinds.map((k) => ({ kind: k, list: shown.filter((p) => p.kind === k) })).filter((g) => g.list.length);

  return (
    <section className="gallery shelf">
      <header className="gallery-head">
        <h1 className="h-display">
          Shelf<sup className="gallery-total">{shown.length}</sup>
        </h1>
        {/* searching and filtering only help once there is something to sift */}
        {posts.length >= 8 && (
          <div className="toolbar">
            <label className="search">
              <Search />
              <input ref={field} type="search" placeholder="搜问题、作者、标签…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="搜索" />
              {query && (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="清空搜索"
                  onClick={() => {
                    setQuery("");
                    field.current?.focus();
                  }}
                >
                  <X />
                </button>
              )}
            </label>
          </div>
        )}
        {kinds.length > 1 && (
          <div className="chips tabs-track" role="tablist" aria-label="分类筛选">
            <TabPill watch={kind} />
            <button role="tab" aria-selected={kind === "all"} className="chip-btn" onClick={() => setKind("all")}>
              全部 <span>{posts.length}</span>
            </button>
            {kinds.map((k) => (
              <button key={k} role="tab" aria-selected={kind === k} className="chip-btn" onClick={() => setKind(k)}>
                {SHELF_LABEL[k]} <span>{posts.filter((p) => p.kind === k).length}</span>
              </button>
            ))}
          </div>
        )}
      </header>

      {groups.length ? (
        groups.map(({ kind: k, list }) => (
          <section key={k} className="links-group shelf-group" aria-labelledby={`shelf-${k}`}>
            <h2 id={`shelf-${k}`} className="links-group-title">
              {SHELF_LABEL[k]}
              <span>{list.length}</span>
            </h2>
            {k === "writing" ? (
              <div className="shelf-posts">
                {list.map((p, n) => (
                  <WritingCard key={p.id} post={p} lead={n === 0 && list.length > 1} />
                ))}
              </div>
            ) : k === "method" ? (
              <div className="shelf-methods">
                {list.map((p) => (
                  <MethodCard key={p.id} post={p} />
                ))}
              </div>
            ) : (
              <ul className="shelf-list">
                {list.map((p) => (
                  <li key={p.id}>
                    <Row post={p} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))
      ) : (
        <div className="gallery-empty">
          <p>{posts.length ? "没有符合条件的内容。" : "书架还是空的。"}</p>
        </div>
      )}
    </section>
  );
}

function Go({ post }: { post: ShelfEntry }) {
  return <span className="shelf-go">{post.hasArticle ? <ArrowRight className="ic-go" /> : <ArrowUpRight className="ic-out" />}</span>;
}

function Chips({ post }: { post: ShelfEntry }) {
  if (!post.format && !post.level) return null;
  return (
    <span className="shelf-chips">
      {post.format && <span className="shelf-chip">{post.format}</span>}
      {post.level && <span className={`shelf-chip${post.level === "进阶" ? " is-deep" : ""}`}>{post.level}</span>}
    </span>
  );
}

const sourceLine = (p: ShelfEntry) => [p.author?.replace(/（.*?）|\(.*?\)/g, ""), hostOf(p.url)].filter(Boolean).join(" · ");

function Row({ post }: { post: ShelfEntry }) {
  const Icon = iconOf(post.format);
  return (
    <a className="shelf-row" href={hrefOf(post)} {...outside(post)}>
      <span className="shelf-row-icon">
        <Icon />
      </span>
      <span className="shelf-row-main">
        <span className="shelf-row-title">{post.title}</span>
        {post.summary && <span className="shelf-row-why">{post.summary}</span>}
        <span className="shelf-row-src">{sourceLine(post)}</span>
      </span>
      <Chips post={post} />
      <Go post={post} />
    </a>
  );
}

function MethodCard({ post }: { post: ShelfEntry }) {
  return (
    <a className="shelf-method" href={hrefOf(post)} {...outside(post)}>
      <span className="shelf-method-title">{post.title}</span>
      {post.summary && <span className="shelf-method-why">{post.summary}</span>}
      {post.steps.length > 0 && (
        <ol className="shelf-steps">
          {post.steps.map((s, n) => (
            <li key={n}>
              <span className="shelf-step-n">{n + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      )}
      <span className="shelf-card-foot">
        <span>{sourceLine(post) || dateOf(post)}</span>
        <Go post={post} />
      </span>
    </a>
  );
}

function WritingCard({ post, lead }: { post: ShelfEntry; lead: boolean }) {
  return (
    <a className={`shelf-post${lead ? " is-lead" : ""}`} href={hrefOf(post)} {...outside(post)}>
      <span className="shelf-post-meta">
        <time>{dateOf(post)}</time>
        {post.minutes && (
          <span>
            <Clock />
            {post.minutes} 分钟
          </span>
        )}
      </span>
      <span className="shelf-post-title">{post.title}</span>
      {post.dek && <span className="shelf-post-dek">{post.dek}</span>}
      <span className="shelf-card-foot">
        <span>{post.tags.join(" · ")}</span>
        <Go post={post} />
      </span>
    </a>
  );
}
