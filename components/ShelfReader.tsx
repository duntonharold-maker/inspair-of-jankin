"use client";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** The reading page's moving parts: a progress line along the top, the contents following the reader, and pictures opened at full size. */
export default function ShelfReader() {
  const bar = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    const article = bar.current?.closest<HTMLElement>(".read");
    const paper = article?.querySelector<HTMLElement>(".paper");
    if (!article || !paper) return;
    const toc = [...article.querySelectorAll<HTMLAnchorElement>(".read-toc a")];
    const secs = [...paper.querySelectorAll<HTMLElement>(".art-prose > section[id]")];
    let frame = 0;
    const draw = () => {
      frame = 0;
      const r = paper.getBoundingClientRect();
      const done = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
      if (bar.current) bar.current.style.transform = `scaleX(${done})`;
      // the section being read: the last one whose start has passed the top third
      let on = "";
      for (const s of secs) if (s.getBoundingClientRect().top < innerHeight * 0.3) on = s.id;
      for (const a of toc) a.setAttribute("aria-current", String(a.dataset.sec === on));
    };
    const onScroll = () => (frame ||= requestAnimationFrame(draw));
    draw();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    // a picture's button opens it whole
    const onClick = (e: MouseEvent) => {
      const zoom = (e.target as HTMLElement).closest<HTMLElement>("[data-zoom]");
      if (!zoom || !article.contains(zoom)) return;
      opener.current = zoom;
      setOpen({ src: zoom.dataset.zoom!, alt: zoom.querySelector("img")?.alt ?? "" });
    };
    article.addEventListener("click", onClick);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      article.removeEventListener("click", onClick);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const d = box.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <>
      <div ref={bar} className="art-progress" aria-hidden="true" />
      <dialog
        ref={box}
        className="art-lightbox"
        aria-label={open?.alt || "图片"}
        onClose={() => {
          setOpen(null);
          opener.current?.focus();
        }}
        onClick={() => setOpen(null)}
      >
        {open && <img src={open.src} alt={open.alt} />}
        <button className="icon-btn art-lightbox-close" type="button" aria-label="关闭" onClick={() => setOpen(null)}>
          <X />
        </button>
      </dialog>
    </>
  );
}
