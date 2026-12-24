import test from 'node:test';
import assert from 'node:assert/strict';

// world.js only needs `window` at load time; THREE is used lazily inside init().
globalThis.window = globalThis;
await import('../js/world.js');
const W = globalThis.RWWorld;

const diffs = {
  easy: { stepMin: 12.0, stepMax: 16.5 },
  normal: { stepMin: 9.5, stepMax: 13.5 },
  hard: { stepMin: 7.2, stepMax: 10.6 }
};

function lateralOf(x, z) {
  const len = Math.hypot(1, W.getRoadSlope(x));
  return (z - W.getRoadZ(x)) / len;
}

test('road helpers place and read lateral offsets consistently', () => {
  for (let x = 0; x <= 350; x += 7.5) {
    for (const lat of [-3, -1.75, 0, 1.75, 3]) {
      const z = W.roadOffsetZ(x, lat);
      assert.ok(Math.abs(lateralOf(x, z) - lat) < 1e-9, `x=${x} lat=${lat}`);
    }
  }
});

test('track layout exists for every difficulty and stays inside the road', () => {
  for (const key of Object.keys(diffs)) {
    const layout = W.buildTrackLayout({ difficulty: key, ...diffs[key] });
    assert.ok(layout.obstacles.length >= 10, `${key} should have obstacles`);
    assert.ok(layout.citizens.length >= 20, `${key} should have citizens`);
    assert.ok(layout.quizBoxes.length >= 4, `${key} should have quiz boxes`);
    for (const o of layout.obstacles) {
      const lat = lateralOf(o.x, o.z);
      assert.ok(Math.abs(lat - o.lane) < 1e-9, `${key} ${o.type} lane mismatch`);
      assert.ok(Math.abs(lat) + o.radius <= W.WALK_HALF - 0.25, `${key} ${o.type} too close to edge: lane=${lat}`);
      assert.ok(o.x > 0 && o.x < 340);
    }
  }
});

test('obstacles never overlap citizens or quiz boxes', () => {
  for (const key of Object.keys(diffs)) {
    const layout = W.buildTrackLayout({ difficulty: key, ...diffs[key] });
    for (const o of layout.obstacles) {
      for (const c of layout.citizens) {
        const d = Math.hypot(o.x - c.x, o.z - c.z);
        assert.ok(d >= o.radius + 2.2, `${key} ${o.type}@${o.x.toFixed(1)} too close to citizen@${c.x}: ${d.toFixed(2)}m`);
      }
      for (const q of layout.quizBoxes) {
        const d = Math.hypot(o.x - q.x, o.z - q.z);
        assert.ok(d >= o.radius + 2.6, `${key} ${o.type}@${o.x.toFixed(1)} too close to quiz@${q.x}: ${d.toFixed(2)}m`);
      }
    }
  }
});

test('obstacles have enough gap between rows for reaction and landing', () => {
  for (const key of Object.keys(diffs)) {
    const obs = W.buildTrackLayout({ difficulty: key, ...diffs[key] }).obstacles;
    for (let i = 1; i < obs.length; i++) {
      assert.ok(obs[i].x - obs[i - 1].x >= 6.5, `${key} gap ${obs[i].x - obs[i - 1].x}`);
    }
  }
});

test('scenery and landmarks are grounded, not floating above the ocean', () => {
  for (const x of [10, 36, 90, 175, 260, 320]) {
    const groundLeft = W.getGroundY(x, W.getRoadZ(x) - 8.5);
    assert.ok(Number.isFinite(groundLeft));
  }
  assert.ok(W.getGroundY(36, W.getRoadZ(36) + 22) < -2, 'terrain right of coastal road drops under the sea');
});
