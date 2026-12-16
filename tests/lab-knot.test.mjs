import assert from "node:assert/strict";
import test from "node:test";
import { lightKnot, projectKnot } from "../app/lab/draw.ts";

for (const [w, h, count] of [[360, 280, 160], [748, 548, 224], [1144, 810, 224]]) {
  test(`LAB knot at ${w}px preserves the same rings through renderer changes`, () => {
    for (const [time, yaw, tilt] of [[0, 0, 0], [3.6, Math.PI / 2, -1], [91, -4, 3]]) {
      const { rings, lineWidth } = projectKnot(w, h, time, yaw, tilt);
      assert.equal(rings.length, count);
      const paths = [];
      const context = {
        fillRect() {}, beginPath() {}, fill() {}, stroke() {},
        ellipse(x, y, r, minor, rotation) { paths.push([x, y, r, minor, rotation]); },
      };
      lightKnot(context, w, h, time, yaw, tilt);
      assert.equal(context.lineWidth, lineWidth);
      assert.equal(paths.length, count);
      rings.forEach(({ x, y, z, r, minor, rotation, light }, i) => {
        assert.ok(!i || z >= rings[i - 1].z, "back-to-front order");
        assert.ok(minor > 0 && minor <= r, "non-degenerate ellipse");
        assert.ok(light >= 0 && light <= 1);
        assert.deepEqual(paths[i], [x, y, r, minor, rotation]);
      });
    }
  });
}
