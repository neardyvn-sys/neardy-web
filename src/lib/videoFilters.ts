/** Lightweight local video filters: color, beauty blend, optional bg blur (MediaPipe). */

export type VideoFilterId =
  | "none"
  | "beauty"
  | "blur"
  | "warm"
  | "cool"
  | "vivid"
  | "mono";

export type VideoFilterOption = {
  id: VideoFilterId;
  label: string;
  /** Simple CSS path; empty when custom renderer handles it */
  css: string;
};

export const VIDEO_FILTERS: VideoFilterOption[] = [
  { id: "none", label: "Gốc", css: "" },
  { id: "beauty", label: "Beauty", css: "" },
  { id: "blur", label: "Blur nền", css: "" },
  { id: "warm", label: "Ấm", css: "brightness(1.04) sepia(0.22) saturate(1.15)" },
  { id: "cool", label: "Lạnh", css: "brightness(1.02) hue-rotate(12deg) saturate(1.05)" },
  { id: "vivid", label: "Tươi", css: "contrast(1.12) saturate(1.35)" },
  { id: "mono", label: "Đen trắng", css: "grayscale(1) contrast(1.05)" },
];

export function videoFilterCss(id: VideoFilterId): string {
  return VIDEO_FILTERS.find((f) => f.id === id)?.css ?? "";
}

type SegmenterLike = {
  segmentForVideo: (
    video: HTMLVideoElement,
    timestamp: number,
  ) => {
    categoryMask?: {
      width: number;
      height: number;
      getAsUint8Array: () => Uint8Array;
      close?: () => void;
    } | null;
  };
  close?: () => void;
};

let segmenterPromise: Promise<SegmenterLike | null> | null = null;

async function loadSelfieSegmenter(): Promise<SegmenterLike | null> {
  if (typeof window === "undefined") return null;
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      try {
        const mod = await import("@mediapipe/tasks-vision");
        const vision = await mod.FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm",
        );
        const segmenter = await mod.ImageSegmenter.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          outputCategoryMask: true,
          outputConfidenceMasks: false,
        });
        return segmenter as unknown as SegmenterLike;
      } catch {
        try {
          // CPU fallback if GPU delegate fails
          const mod = await import("@mediapipe/tasks-vision");
          const vision = await mod.FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm",
          );
          const segmenter = await mod.ImageSegmenter.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath:
                "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite",
              delegate: "CPU",
            },
            runningMode: "VIDEO",
            outputCategoryMask: true,
            outputConfidenceMasks: false,
          });
          return segmenter as unknown as SegmenterLike;
        } catch {
          return null;
        }
      }
    })();
  }
  return segmenterPromise;
}

/**
 * Draws the camera into a canvas and exposes a MediaStreamTrack.
 * Beauty = soft blur blend (no face mesh). Blur nền = selfie segmentation when available.
 */
export class LightVideoFilterProcessor {
  private readonly video = document.createElement("video");
  private readonly canvas = document.createElement("canvas");
  private readonly ctx: CanvasRenderingContext2D;
  private readonly work = document.createElement("canvas");
  private readonly workCtx: CanvasRenderingContext2D;
  private readonly person = document.createElement("canvas");
  private readonly personCtx: CanvasRenderingContext2D;
  private readonly maskCanvas = document.createElement("canvas");
  private readonly maskCtx: CanvasRenderingContext2D;

  private source: MediaStreamTrack | null = null;
  private sourceStream: MediaStream | null = null;
  private output: MediaStream | null = null;
  private raf = 0;
  private running = false;
  private filterId: VideoFilterId = "none";
  private fps = 24;
  private frame = 0;
  private segmenter: SegmenterLike | null = null;
  private segmenterReady: Promise<void> | null = null;
  private lastMask: ImageData | null = null;

  constructor() {
    const ctx = this.canvas.getContext("2d", { alpha: false });
    const workCtx = this.work.getContext("2d", { alpha: false });
    const personCtx = this.person.getContext("2d", { alpha: true });
    const maskCtx = this.maskCanvas.getContext("2d", { willReadFrequently: true });
    if (!ctx || !workCtx || !personCtx || !maskCtx) throw new Error("canvas_2d_unavailable");
    this.ctx = ctx;
    this.workCtx = workCtx;
    this.personCtx = personCtx;
    this.maskCtx = maskCtx;
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.setAttribute("playsinline", "true");
  }

  getFilterId() {
    return this.filterId;
  }

  async start(sourceTrack: MediaStreamTrack, filterId: VideoFilterId = "beauty"): Promise<MediaStreamTrack> {
    this.stop();
    this.filterId = filterId;
    this.source = sourceTrack;

    const settings = sourceTrack.getSettings?.() || {};
    // Cap resolution for filter path to keep mobile FPS stable.
    const w = Math.min(960, settings.width || 640);
    const h = Math.min(540, settings.height || 480);
    this.canvas.width = w;
    this.canvas.height = h;
    this.work.width = w;
    this.work.height = h;
    this.person.width = w;
    this.person.height = h;

    this.sourceStream = new MediaStream([sourceTrack]);
    this.video.srcObject = this.sourceStream;
    await this.video.play().catch(() => undefined);

    if (filterId === "blur") {
      this.segmenterReady = this.ensureSegmenter();
      void this.segmenterReady;
    }

    this.output = this.canvas.captureStream(this.fps);
    const outTrack = this.output.getVideoTracks()[0];
    if (!outTrack) throw new Error("filter_track_missing");

    this.running = true;
    this.loop();
    return outTrack;
  }

  setFilter(filterId: VideoFilterId) {
    this.filterId = filterId;
    if (filterId === "blur" && !this.segmenter) {
      this.segmenterReady = this.ensureSegmenter();
      void this.segmenterReady;
    }
  }

  getOutputTrack(): MediaStreamTrack | null {
    return this.output?.getVideoTracks()[0] ?? null;
  }

  stop() {
    this.running = false;
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    this.video.pause();
    this.video.srcObject = null;
    if (this.output) {
      for (const t of this.output.getTracks()) t.stop();
      this.output = null;
    }
    this.sourceStream = null;
    this.source = null;
    this.lastMask = null;
    // Keep shared segmenter warm across filter toggles in the same page session.
  }

  private async ensureSegmenter() {
    this.segmenter = await loadSelfieSegmenter();
  }

  private loop = () => {
    if (!this.running) return;
    const { video, canvas, ctx } = this;
    if (video.readyState >= 2) {
      this.frame += 1;
      switch (this.filterId) {
        case "beauty":
          this.drawBeauty();
          break;
        case "blur":
          this.drawBackgroundBlur();
          break;
        default: {
          const css = videoFilterCss(this.filterId);
          ctx.filter = css || "none";
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          ctx.filter = "none";
          break;
        }
      }
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  /** Soft-skin look: blurred glow blended under a sharp, slightly brightened frame. */
  private drawBeauty() {
    const { video, canvas, ctx, work, workCtx } = this;
    const w = canvas.width;
    const h = canvas.height;

    workCtx.filter = "none";
    workCtx.drawImage(video, 0, 0, w, h);

    ctx.filter = "blur(3.5px) brightness(1.08) contrast(0.94) saturate(1.06)";
    ctx.drawImage(work, 0, 0, w, h);
    ctx.filter = "none";

    ctx.globalAlpha = 0.55;
    ctx.filter = "brightness(1.04) contrast(0.98) saturate(1.05)";
    ctx.drawImage(work, 0, 0, w, h);
    ctx.filter = "none";
    ctx.globalAlpha = 1;
  }

  /** Person sharp + background blurred. Falls back to soft full blur if ML unavailable. */
  private drawBackgroundBlur() {
    const { video, canvas, ctx, work, workCtx, person, personCtx } = this;
    const w = canvas.width;
    const h = canvas.height;

    workCtx.filter = "none";
    workCtx.drawImage(video, 0, 0, w, h);

    // Blurred background layer
    ctx.filter = "blur(14px) brightness(1.02)";
    ctx.drawImage(work, 0, 0, w, h);
    ctx.filter = "none";

    if (!this.segmenter) {
      ctx.globalAlpha = 0.35;
      ctx.drawImage(work, 0, 0, w, h);
      ctx.globalAlpha = 1;
      return;
    }

    // Update mask every other frame to save CPU.
    if (this.frame % 2 === 0 || !this.lastMask) {
      try {
        const result = this.segmenter.segmentForVideo(video, performance.now());
        const mask = result.categoryMask;
        if (mask) {
          const mw = mask.width;
          const mh = mask.height;
          const data = mask.getAsUint8Array();
          this.maskCanvas.width = mw;
          this.maskCanvas.height = mh;
          const img = this.maskCtx.createImageData(mw, mh);
          // Selfie model: 0 = background, non-zero = person.
          for (let i = 0; i < data.length; i++) {
            const alpha = data[i] > 0 ? 255 : 0;
            const o = i * 4;
            img.data[o] = 255;
            img.data[o + 1] = 255;
            img.data[o + 2] = 255;
            img.data[o + 3] = alpha;
          }
          this.maskCtx.putImageData(img, 0, 0);
          this.lastMask = img;
          mask.close?.();
        }
      } catch {
        // Keep previous mask / fallback
      }
    }

    if (!this.lastMask) {
      ctx.globalAlpha = 0.4;
      ctx.drawImage(work, 0, 0, w, h);
      ctx.globalAlpha = 1;
      return;
    }

    personCtx.clearRect(0, 0, w, h);
    personCtx.drawImage(work, 0, 0, w, h);
    personCtx.globalCompositeOperation = "destination-in";
    personCtx.drawImage(this.maskCanvas, 0, 0, w, h);
    personCtx.globalCompositeOperation = "source-over";

    ctx.drawImage(person, 0, 0, w, h);
  }
}
