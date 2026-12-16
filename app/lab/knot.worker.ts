import { createKnotRenderer } from "./knot-gl";

export type KnotView = {
  width: number; height: number;
  w: number; h: number;
  time: number; angle: number; tilt: number;
};

// This worker never starts a clock of its own. One request produces one frame.
const surface = new OffscreenCanvas(1, 1);
const renderer = createKnotRenderer(surface);
const send = (frame: ImageBitmap | null) => self.postMessage(frame, { transfer: frame ? [frame] : [] });
if (!renderer) {
  send(null);
} else {
  surface.addEventListener("webglcontextlost", () => send(null));
  self.onmessage = ({ data }: MessageEvent<KnotView>) => {
    const { width, height, w, h, time, angle, tilt } = data;
    if (surface.width !== width) surface.width = width;
    if (surface.height !== height) surface.height = height;
    renderer.draw(w, h, time, angle, tilt);
    send(surface.transferToImageBitmap());
  };
}
