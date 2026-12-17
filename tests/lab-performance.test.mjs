import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { FrameBudget } from "../app/lab/quality.ts";
import { field } from "../app/lab/draw.ts";

test("LAB adapts to sustained load, ignores single pauses and restores resolution gradually", () => {
  const q = new FrameBudget();
  let t = 1;
  const frames = (n, dt) => {
    for (let i = 0; i < n; i++) q.sample(t += dt);
  };
  frames(6, 17);
  frames(1, 100);
  frames(6, 17);
  assert.equal(q.scale, 1);
  frames(12, 34);
  assert.equal(q.scale, .82);
  frames(30, 40);
  assert.equal(q.scale, .66);
  q.reset();
  frames(1, 4500);
  frames(145, 16.7);
  assert.equal(q.scale, .66);
  frames(40, 16.7);
  assert.equal(q.scale, .82);
  q.restart();
  assert.equal(q.scale, 1);
});

test("LAB posters, hover layers and player thumbnails remain smaller than full scenes", () => {
  const size = file => {
    const data = readFileSync(new URL("../public/lab/" + file + ".webp", import.meta.url));
    assert.equal(data.toString("ascii", 8, 12), "WEBP");
    return data.length;
  };
  const common = size("thumb/control") + size("thumb/wire") + size("thumb/liquid-distortion");
  for (const suffix of ["", "-narrow"]) {
    const bytes = common + size("thumb/scroll-story"+suffix) + size("thumb/depth-motion"+suffix);
    assert.ok(bytes < 260000);
  }
  for (let i=0;i<4;i++) {
    for (const prefix of ["peak-", "optics-"]) {
      assert.ok(size("thumb/"+prefix+i) < size("extra/"+prefix+i));
    }
  }
});

test("gravity field keeps every stroke end outside the visible canvas", () => {
  for (const [w,h] of [[80,72],[354,286],[712,431],[1040,314],[500,800]]) {
    for (const [x,y] of [[0,0],[.5,.5],[1,1],[.2,.92],[.95,.35]]) {
      for (const power of [0,30,72,100]) {
        let last, lines = 0;
        const check = () => {
          if (last && power) assert.ok(last[0]<0 || last[0]>w || last[1]<0 || last[1]>h,
            JSON.stringify({w,h,x,y,power,last}));
        };
        field({
          fillRect(){}, beginPath(){last=undefined;}, arc(){}, fill(){}, stroke(){check();},
          moveTo(a,b){check();last=[a,b];check();},
          lineTo(a,b){lines++;last=[a,b];},
        },w,h,x,y,power);
        assert.ok(lines > 10);
      }
    }
  }
});
