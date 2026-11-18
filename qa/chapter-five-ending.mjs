import assert from 'node:assert/strict';
import {
  ENDING_DURATION, ENDING_SEGMENTS, endingSegment, drawEnding,
} from '../dist/chapter-five-ending.js';

assert.equal(ENDING_SEGMENTS.reduce((total, segment) => total + segment.duration, 0), ENDING_DURATION);
assert.equal(ENDING_DURATION, 75);
let elapsed = 0;
for (const [index, segment] of ENDING_SEGMENTS.entries()) {
  assert.equal(endingSegment(elapsed).id, segment.id);
  assert.equal(endingSegment(elapsed).index, index);
  assert.equal(endingSegment(elapsed).progress, 0);
  elapsed += segment.duration;
  assert.equal(endingSegment(elapsed - .001).id, segment.id);
}
assert.equal(endingSegment(-1).id, 'dust');
assert.equal(endingSegment(NaN).id, 'dust');
assert.equal(endingSegment(Infinity).id, 'dust');
assert.equal(endingSegment(1000).progress, 1);

function drawingContext() {
  let depth = 0;
  let operations = 0;
  let checksum = 0;
  function record(...values) {
    for (const value of values) assert.ok(Number.isFinite(value), `Nonfinite drawing coordinate ${value}`);
    operations++;
    checksum = (checksum + values.reduce((sum, value) => sum + Math.round(value * 100), 0)) % 2147483647;
  }
  return {
    globalAlpha: 1,
    fillStyle: '',
    imageSmoothingEnabled: false,
    save() { depth++; },
    restore() { depth--; assert.ok(depth >= 0, 'Unbalanced canvas restore'); },
    fillRect: record,
    translate: record,
    scale: record,
    rotate: record,
    moveTo: record,
    lineTo: record,
    beginPath() {},
    closePath() {},
    fill() {},
    result() { assert.equal(depth, 0, 'Unbalanced canvas save'); return { operations, checksum }; },
  };
}

const drawRoom = context => {
  context.fillStyle = '#e6dfcf';
  context.fillRect(0, 0, 768, 432);
  context.fillStyle = '#b89d78';
  context.fillRect(90, 304, 240, 9);
};

for (const room of ['NR', 'NP', 'NK', 'NT', 'NH', 'NE']) {
  for (const elapsed of [0, 3, 7, 11, 15, 23, 30, 40, 50, 62, 75]) {
    const context = drawingContext();
    const segment = drawEnding(context, { elapsed, room, dust: { x: 224, y: 302, support: 'table' } }, drawRoom);
    assert.equal(segment.id, endingSegment(elapsed).id);
    assert.ok(context.result().operations > 0);
  }
}

// A paused or refreshed frame depends on simulation time alone.
for (const elapsed of [2, 12, 35, 58, 72]) {
  const state = { elapsed, room: 'NR', dust: { x: 224, y: 302 } };
  const first = drawingContext();
  const second = drawingContext();
  drawEnding(first, state, drawRoom);
  drawEnding(second, state, drawRoom);
  assert.deepEqual(first.result(), second.result());
}

console.log('第五章片尾通过75秒分段、六种房间、有限坐标与确定性帧检查。');
