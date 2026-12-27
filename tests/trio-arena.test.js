"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { pitch, spawns, contain } = require("../trio-arena.js");

const { CX, CY, B, G2 } = pitch;
const depth = B - CY;
const mouth = G2 - CY;
const noop = () => {};
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.002, a + " vs " + b);

function launch(angle, distance, offset) {
  const nx = Math.cos(angle), ny = Math.sin(angle);
  return {
    x: CX + distance * nx - offset * ny,
    y: CY + distance * ny + offset * nx,
    vx: 720 * nx, vy: 720 * ny,
  };
}

test("three equidistant, inward-facing starts and unobstructed pads", () => {
  assert.equal(spawns.length, 3);
  assert.equal(pitch.pads.length, 3);
  for (const { x, y, a } of spawns) {
    near(x + 176 * Math.cos(a), CX);
    near(y + 176 * Math.sin(a), CY);
    for (const [px, py] of pitch.pads) assert.ok(Math.hypot(x - px, y - py) > 29);
  }
});

for (const [slot, angle] of [
  ["blue", -5 * Math.PI / 6], ["blue2", -Math.PI / 6], ["orange", Math.PI / 2],
]) {
  test(slot + " goal accepts only balls crossing the opening", () => {
    for (const offset of [-54, 0, 54]) {
      const scores = [];
      const ball = launch(angle, depth - 1, offset);
      contain(ball, 13, true, assert.fail, s => scores.push(s));
      assert.deepEqual(scores, []);
      ball.x += ball.vx / 120;
      ball.y += ball.vy / 120;
      contain(ball, 13, true, assert.fail, s => scores.push(s));
      assert.deepEqual(scores, [slot]);
      const car = launch(angle, depth - 15, offset);
      contain(car, 19, false, noop, assert.fail);
      near(car.vx * Math.cos(angle) + car.vy * Math.sin(angle), -324);
    }
  });

  test(slot + " both posts and adjacent walls rebound at maximum ball speed", () => {
    for (const sign of [-1, 1]) {
      for (const distance of [mouth, mouth + 40]) {
        const ball = launch(angle, depth - 10, sign * distance);
        let post;
        contain(ball, 13, true, (_, speed, hit) => { post = hit; }, assert.fail);
        assert.equal(post, distance === mouth);
        near(Math.hypot(ball.vx, ball.vy), 720 * 0.86);
        assert.ok(ball.vx * Math.cos(angle) + ball.vy * Math.sin(angle) < 0);
      }
    }
  });
}

test("sweeping every degree finds no perimeter gaps", () => {
  for (const radius of [13, 19]) {
    for (let degree = 0; degree < 360; degree++) {
      let struck = false;
      const e = launch(degree * Math.PI / 180, 300, 0);
      for (let i = 0; i < 20 && !struck; i++) {
        e.x += e.vx / 120;
        e.y += e.vy / 120;
        contain(e, radius, radius === 13, () => { struck = true; }, () => { struck = true; });
      }
      assert.ok(struck, "escaped at " + degree);
      assert.ok(Number.isFinite(e.x + e.y + e.vx + e.vy));
      const speed = Math.hypot(e.vx, e.vy);
      assert.ok(speed <= 720.001 && speed > 0);
    }
  }
});

test("the six curved corners reflect a direct hit along its approach", () => {
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    const ball = launch(angle, 380, 0);
    contain(ball, 13, true, noop, assert.fail);
    near(ball.vx, -720 * 0.86 * Math.cos(angle));
    near(ball.vy, -720 * 0.86 * Math.sin(angle));
    const after = { ...ball };
    contain(ball, 13, true, assert.fail, assert.fail);
    assert.deepEqual(ball, after);
  }
});
