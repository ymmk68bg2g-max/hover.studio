type Context = CanvasRenderingContext2D;

const tau = 2 * Math.PI;
const ink = "#101010";
const accent = "#ff4a17";
const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));

// The two renderers use exactly the same camera, silhouette and depth order.
export function projectKnot(w: number, h: number, time: number, angle: number, tilt: number) {
  const yaw = .26 + angle + Math.sin(time * .37) * .23;
  const pitch = .57 + tilt + Math.sin(time * .49) * .19;
  const roll = -.74 + Math.cos(time * .28) * .13;
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
  const cosX = Math.cos(pitch), sinX = Math.sin(pitch);
  const cosZ = Math.cos(roll), sinZ = Math.sin(roll);
  const count = w < 460 ? 160 : 224;
  const radius = .81;
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;

  const points = Array.from({ length: count }, (_, i) => {
    const t = tau * i / count + time * .034;
    const a = Math.sin(t) + 2 * Math.sin(2 * t);
    const b = Math.cos(t) - 2 * Math.cos(2 * t);
    const c = -1.15 * Math.sin(3 * t);
    const u = cosY * a - sinY * c, depth = sinY * a + cosY * c;
    const v = cosX * b - sinX * depth;
    const x = (u * cosZ - v * sinZ) * 1.16;
    const y = u * sinZ + v * cosZ;
    const z = depth * cosX + b * sinX;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    return { x, y, z };
  });
  const scale = Math.min(
    w * (w < 460 ? .885 : .913) / (right - left + 2 * radius),
    h * .892 / (bottom - top + 2 * radius),
  );
  const cx = w * .5 - scale * (right + left) / 2;
  const cy = h * .484 - scale * (bottom + top) / 2;

  // Project a circle normal to each tangent, then paint from back to front.
  const rings = points.map(({ x, y, z }, i) => {
    const before = points[(i + count - 1) % count], after = points[(i + 1) % count];
    const dx = after.x - before.x, dy = after.y - before.y, dz = after.z - before.z;
    const ratio = Math.abs(dz) / Math.hypot(dx, dy, dz);
    const rotation = Math.atan2(dy, dx) + Math.PI / 2;
    const r = radius * scale * (1 + z * .038);
    const light = .49 + .51 * clamp((z + 2.35) / 3.6);
    return { x: cx + x * scale, y: cy + y * scale, z, rotation, r, minor: Math.max(.13, r * ratio), light };
  }).sort((a, b) => a.z - b.z);
  return { rings, lineWidth: clamp(scale * .033, 1.05, 4.2) };
}

export function lightKnot(
  ctx: Context | OffscreenCanvasRenderingContext2D, w: number, h: number, time: number, angle: number, tilt: number,
) {
  const { rings, lineWidth } = projectKnot(w, h, time, angle, tilt);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, w, h);
  ctx.lineWidth = lineWidth;
  for (const ring of rings) {
    const { light } = ring;
    ctx.strokeStyle = `rgb(${Math.round(255 * light)},${Math.round(74 * light)},${Math.round(23 * light)})`;
    ctx.beginPath();
    ctx.ellipse(ring.x, ring.y, ring.r, ring.minor, ring.rotation, 0, tau);
    ctx.fill();
    ctx.stroke();
  }
}

export function letters(ctx: Context, w: number, h: number, x: number, y: number, word: string) {
  const chars = Array.from((word.trim() || "HOVER").normalize().toUpperCase()).slice(0, 12);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ink;
  ctx.strokeStyle = "#12110f";
  ctx.lineJoin = "round";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = '600 184px "Inter Tight", "Arial Narrow", Arial, sans-serif';
  const cap = ctx.measureText("H").actualBoundingBoxAscent || 134;

  // The cap line drives the wave. The actual ink bounds, including dots and
  // accents, determine safe distances between the three copies of each glyph.
  let width = 0, above = 0, below = 0;
  const glyphs = chars.map((char, i) => {
    const distance = (i + .5) / chars.length - x;
    const proximity = Math.exp(-13 * distance * distance);
    const stretch = .79 + .46 * proximity;
    const height = .62 + .39 * proximity;
    const baseline = cap * (height * .5 + Math.sin(distance * 4.7 + y * 2.3) * .094);
    const m = ctx.measureText(char);
    const ascent = m.actualBoundingBoxAscent || cap;
    const descent = Math.max(0, m.actualBoundingBoxDescent);
    const advance = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width || 20) * stretch;
    width += advance;
    above = Math.max(above, ascent * height - baseline);
    below = Math.max(below, descent * height + baseline);
    return {
      char, height, stretch, baseline, advance,
      left: m.actualBoundingBoxLeft * stretch,
      extent: (ascent + descent) * height,
    };
  });
  const fit = Math.min(w * .84 / (width + chars.length * 7.5), h * .0066);
  const gap = Math.min(w * .025, Math.max(1.6, fit * 7.5));
  const sx = Math.min(fit, (w * .84 - chars.length * gap) / width);
  const sy = Math.min(h * .52 / cap, sx * 2.35, h * .48 / above, h * .42 / below);
  const spacing = Math.max(2, sy * cap * .085);
  let start = (w - (width * sx + gap * (chars.length - 1))) / 2;
  for (const glyph of glyphs) {
    const baseline = h * .53 + sy * glyph.baseline;
    const step = sy * glyph.extent + spacing;
    for (const row of [-1, 1, 0]) {
      ctx.save();
      ctx.translate(start + sx * glyph.left, baseline + row * step);
      ctx.scale(sx * glyph.stretch, sy * glyph.height);
      if (row !== 0) {
        // Inter Tight has overlapping paths in glyphs such as R. Paint over
        // their internal seams, leaving only the outer half of the stroke.
        ctx.lineWidth = 2 * Math.max(.56, 1.05 / sx);
        ctx.strokeText(glyph.char, 0, 0);
        ctx.fillStyle = accent;
      }
      ctx.fillText(glyph.char, 0, 0);
      ctx.restore();
    }
    start += sx * glyph.advance + gap;
  }
}

export function field(ctx: Context, w: number, h: number, x: number, y: number, strength: number) {
  const size = Math.min(w, h);
  const unit = Math.max(size / 21, w / 43, h / 52, 5);
  const pad = Math.ceil(size * .56 / unit) + 1;
  const k = clamp(strength / 100);
  const radiusSquared = (size * .43) ** 2;
  const lift = size * k * .077;
  const cx = w * x, cy = h * y + lift;
  const samples = size < 125 ? 2 : size < 550 ? 3 : 4;
  const step = unit / samples;
  ctx.lineJoin = "bevel";
  ctx.fillStyle = "#1b1b1b";
  ctx.fillRect(0, 0, w, h);
  ctx.lineWidth = clamp(size / 485, .66, 1.5);

  // Overscan both axes so lines pulled in by the field never end on screen.
  for (const horizontal of [false, true]) {
    const length = horizontal ? w : h, breadth = horizontal ? h : w;
    ctx.strokeStyle = horizontal ? "rgba(239,239,231,.71)" : "rgba(215,215,211,.56)";
    for (let i = -pad; i <= breadth / unit + pad; i++) {
      const line = i * unit;
      const margin = pad * unit;
      const offset = line - (horizontal ? cy : cx);
      const axis = horizontal ? cx : cy;
      // Skip overscan lines only when even their maximum deflection cannot
      // reach the viewport. Beyond the field, one sample per grid unit suffices.
      const outside = Math.max(-line, line - breadth);
      if (outside > 2 && (!k || Math.abs(offset) > size * 1.25)) continue;
      ctx.beginPath();
      if (!k) {
        ctx.moveTo(horizontal ? 0 : line, horizontal ? line : 0);
        ctx.lineTo(horizontal ? length : line, horizontal ? line : length);
        ctx.stroke();
        continue;
      }
      let previousOutside = true;
      let px = 0, py = 0;
      for (let t = -margin; t <= length + margin;) {
        const dx = (horizontal ? t : line) - cx, dy = (horizontal ? line : t) - cy;
        const distance = ((t - axis) ** 2 + offset * offset) / radiusSquared;
        const falloff = distance > 13 ? 0 : Math.exp(-distance);
        const force = k * falloff;
        const scale = 1 / (1 + 2.9 * force);
        const angle = force * 1.18;
        const cos = Math.cos(angle) * scale, sin = Math.sin(angle) * scale;
        const u = cx + dx * cos - dy * sin;
        const v = cy + dy * cos + dx * sin - falloff * lift;
        const clipped = u < -unit || u > w + unit || v < -unit || v > h + unit;
        if (previousOutside && !clipped) ctx.moveTo(px, py);
        if (!previousOutside || !clipped) ctx.lineTo(u, v);
        px = u; py = v;
        previousOutside = clipped;
        t += distance > 5 ? unit : step;
      }
      ctx.stroke();
    }
  }
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(w * x, h * y, size * (.035 + .038 * k), 0, tau);
  ctx.fill();
}
