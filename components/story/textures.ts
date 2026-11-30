/**
 * Turns any library item into a 3:4 card picture for the WebGL scene.
 * Images and SVGs are drawn once; so are videos, from their poster or, without one, from a single frame
 * (the scene never plays them). Lottie animations redraw every frame.
 */
import { CanvasTexture, SRGBColorSpace, type WebGLRenderer } from "three";
import type { Item } from "@/lib/types";

export type CardTexture = { texture: CanvasTexture; tick?: () => void; dispose: () => void };

const W = 480;
const H = 640;

function cover(ctx: CanvasRenderingContext2D, src: CanvasImageSource, sw: number, sh: number) {
  const s = Math.max(W / sw, H / sh);
  ctx.drawImage(src, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
}

function contain(ctx: CanvasRenderingContext2D, src: CanvasImageSource, sw: number, sh: number, pad = 0) {
  const s = Math.min((W - pad * 2) / sw, (H - pad * 2) / sh);
  ctx.drawImage(src, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

/** The stage a piece with an outline of its own sits on (--stage), as in the gallery and the detail view. */
const STAGE = "#e4eaee";
/** The room around such a piece, as a share of the card's width (13% each side, as in the gallery). */
const ROOM = Math.round(W * 0.13);

function background(item: Item) {
  // a piece that covers its frame fills the card and shows its main colour only while it loads
  return item.media.cutout ? STAGE : item.color || "#e4eaee";
}

/** A piece that covers its frame fills the card; one with an outline of its own is shown whole, with room. */
function place(item: Item, ctx: CanvasRenderingContext2D, src: CanvasImageSource, sw: number, sh: number) {
  if (item.media.cutout) contain(ctx, src, sw, sh, ROOM);
  else cover(ctx, src, sw, sh);
}

export async function cardTexture(item: Item, renderer: WebGLRenderer): Promise<CardTexture> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const paint = () => {
    ctx.fillStyle = background(item);
    ctx.fillRect(0, 0, W, H);
  };
  paint();

  const { type, src } = item.media;

  // a video shows its poster: the scene never plays videos
  if (type === "image" || type === "svg" || (type === "video" && item.media.thumb)) {
    try {
      // cards are 480×640: the picture's smaller copy is plenty, and far less to fetch and decode
      const img = await loadImage(item.media.thumb ?? src);
      const iw = img.naturalWidth || item.media.width || W;
      const ih = img.naturalHeight || item.media.height || H;
      place(item, ctx, img, iw, ih);
    } catch {
      /* keep the plain colour card */
    }
    texture.needsUpdate = true;
    return { texture, dispose: () => texture.dispose() };
  }

  if (type === "video") {
    // no poster: one frame of the video, drawn once. A frame the browser won't let the page read (a file
    // from another origin without permission) would make the texture unusable, so then the card stays plain.
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const release = () => {
      video.removeAttribute("src");
      video.load();
    };
    await new Promise<void>((resolve) => {
      const done = () => resolve();
      video.addEventListener("loadeddata", () => (video.currentTime = Math.min(0.5, (video.duration || 1) / 2)), { once: true });
      video.addEventListener("seeked", done, { once: true });
      video.addEventListener("error", done, { once: true });
      setTimeout(done, 8000);
      video.src = src;
    });
    try {
      if (video.readyState >= 2) {
        place(item, ctx, video, video.videoWidth, video.videoHeight);
        ctx.getImageData(0, 0, 1, 1); // throws when the frame can't be read
      }
    } catch {
      paint();
    }
    release();
    texture.needsUpdate = true;
    return { texture, dispose: () => texture.dispose() };
  }

  // Lottie: play it into an offscreen canvas and copy each frame onto the card.
  const off = document.createElement("canvas");
  off.width = item.media.width || 512;
  off.height = item.media.height || 512;
  const offCtx = off.getContext("2d")!;
  const { default: lottie } = await import("lottie-web/build/player/lottie_light_canvas");
  const anim = lottie.loadAnimation({
    renderer: "canvas",
    loop: true,
    autoplay: true,
    path: src,
    rendererSettings: { context: offCtx, clearCanvas: true, preserveAspectRatio: "xMidYMid meet" },
  } as Parameters<typeof lottie.loadAnimation>[0]);
  return {
    texture,
    tick: () => {
      paint();
      place(item, ctx, off, off.width, off.height);
      texture.needsUpdate = true;
    },
    dispose: () => {
      anim.destroy();
      texture.dispose();
    },
  };
}
