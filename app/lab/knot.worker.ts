import { createKnotRenderer } from "./knot-gl";
import { lightKnot } from "./draw";

export type KnotView = {
  width: number; height: number;
  w: number; h: number;
  time: number; angle: number; tilt: number;
};

function createSurface() {
  if (typeof OffscreenCanvas === "undefined" || !OffscreenCanvas.prototype.transferToImageBitmap) return null;
  try {
    const surface = new OffscreenCanvas(1, 1);
    const renderer = createKnotRenderer(surface);
    if (renderer) return { surface, draw: renderer.draw };
  } catch { /* Some browsers support only the 2D offscreen context. */ }

  // Keep projection and drawing off the scrolling thread even on devices
  // without worker WebGL. Use a new canvas after attempting another context.
  const surface = new OffscreenCanvas(1, 1);
  const ctx = surface.getContext("2d", { alpha: false });
  if (!ctx) return null;
  return {
    surface,
    draw(w: number, h: number, time: number, angle: number, tilt: number) {
      ctx.setTransform(surface.width / w, 0, 0, surface.height / h, 0, 0);
      lightKnot(ctx, w, h, time, angle, tilt);
    },
  };
}

// This worker never starts a clock of its own. One request produces one frame.
const renderer = createSurface();
const send = (frame: ImageBitmap | null) => self.postMessage(frame, { transfer: frame ? [frame] : [] });
if (!renderer) {
  send(null);
} else {
  const { surface } = renderer;
  surface.addEventListener("webglcontextlost", () => send(null));
  surface.addEventListener("contextlost", () => send(null));
  self.onmessage = ({ data }: MessageEvent<KnotView>) => {
    const { width, height, w, h, time, angle, tilt } = data;
    if (surface.width !== width) surface.width = width;
    if (surface.height !== height) surface.height = height;
    renderer.draw(w, h, time, angle, tilt);
    send(surface.transferToImageBitmap());
  };
}
