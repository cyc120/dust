// Trace semantic helpers while running the production scene painters unchanged.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createState, commitLine, eventOf } from '../dist/chapter-four-state.js';
import { getGeometry, rentalLayout } from '../dist/chapter-four-geometry.js';

const output = process.env.QA_OUTPUT_DIR || fileURLToPath(new URL('./artifacts/ch4-multiround-20261115/scene-stress/', import.meta.url));
await fs.mkdir(output, { recursive: true });
const sourcePath = fileURLToPath(new URL('../dist/chapter-four-scenes.js', import.meta.url));
let source = await fs.readFile(sourcePath, 'utf8');
for (const [signature, expression] of [
  ["function actor(ctx, options, state, layer = 'all') {", "{kind:'actor',options:{...options},layer}"],
  ['function chair(ctx, centerX, seatY, floorY, width = 43, folding = false) {', "{kind:'chair',centerX,seatY,floorY,width,folding}"],
  ['function cup(ctx, x, y, inverted = false) {', "{kind:'cup',x,y,inverted}"],
  ['function stool(ctx, x, y = 364) {', "{kind:'stool',x,y}"],
]) {
  assert.equal(source.split(signature).length, 2, 'production helper signature is uniquely identifiable');
  source = source.replace(signature, signature + `\nglobalThis.__ch4SceneTrace.push(${expression});`);
}
source = source.replace('import { rect, line,', 'import { rect as productionRect, line,');
source = source.replace(/from '(\.\/[^']+)'/g, (_, specifier) => `from '${new URL(specifier, pathToFileURL(sourcePath)).href}'`);
source += `\nfunction rect(ctx,x,y,width,height,color) { globalThis.__ch4SceneTrace.push({kind:'rect',x,y,width,height,color}); return productionRect(ctx,x,y,width,height,color); }`;
const { drawFourScene } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const noop = () => {};
const ctx = new Proxy({}, { get: () => noop, set: () => true });
const checks = [];
const traces = {};
function check(name, run) {
  try { run(); checks.push({ name, passed: true }); }
  catch (error) { checks.push({ name, passed: false, error: error.stack }); }
}
function checkpoint(stageId, eventId, committedLines = 0) {
  const state = createState(stageId);
  for (let guard = 0; eventOf(state)?.id !== eventId && guard < 400; guard++) {
    assert.ok(eventOf(state), `${stageId}/${eventId} exists`);
    commitLine(state);
  }
  for (let index = 0; index < committedLines; index++) commitLine(state);
  return state;
}
function draw(name, room, state) {
  globalThis.__ch4SceneTrace = [];
  drawFourScene(ctx, room, { ...state, time: 12, event: eventOf(state) });
  const trace = globalThis.__ch4SceneTrace;
  const result = {
    actors: trace.filter(item => item.kind === 'actor' && item.layer !== 'hands'),
    cups: trace.filter(item => item.kind === 'cup'),
    foldingChairs: trace.filter(item => item.kind === 'chair' && item.folding),
    storedChairs: trace.filter(item => item.kind === 'rect' && item.x === 594 && item.y === 309 && item.width === 40 && item.height === 11 && item.color === '#b9bba0'),
    stools: trace.filter(item => item.kind === 'stool'),
  };
  traces[name] = { room, stageId: state.stageId, event: eventOf(state)?.id || null, motion: state.motion, ...result };
  return result;
}
const young = scene => scene.actors.filter(item => !item.options.older);
const family = scene => scene.actors.filter(item => item.options.older);

check('folding chair appears once in its authored storage or unfolded room position', () => {
  const cases = [
    ['before-purchase', createState('movein'), 0, 0],
    ['stored', checkpoint('familiar', 'small-additions', 3), 1, 0],
    ['table-in-motion', { ...checkpoint('visit', 'move-table', 2), motion: { id: 'table', progress: .25 } }, 0, 0],
    ['unfolded', checkpoint('visit', 'station-call'), 0, 1],
  ];
  for (const [name, state, stored, unfolded] of cases) {
    const hall = draw(name + '-hall', 'hall', state);
    const room = draw(name + '-room', 'room', state);
    assert.equal(hall.storedChairs.length, stored, name + ' hall chair');
    assert.equal(room.foldingChairs.length, unfolded, name + ' room chair');
    assert.ok(hall.storedChairs.length + room.foldingChairs.length <= 1);
    assert.equal(getGeometry('hall', state).surfaces.filter(item => item.id === 'fold-chair').length, stored, name + ' hall support');
    assert.equal(getGeometry('room', state).surfaces.filter(item => item.id === 'fold-chair').length, unfolded, name + ' room support');
  }
});

check('borrowed stool is displayed once in the room and disappears on return', () => {
  for (const [name, state, expected] of [
    ['borrowed', createState('lunch'), 1],
    ['returned', checkpoint('home-night', 'return-stool', 1), 0],
  ]) {
    assert.equal(draw(name + '-room', 'room', state).stools.length, expected);
    assert.equal(draw(name + '-hall', 'hall', state).stools.length, 0);
  }
});

check('two prepared cups appear beside the table before station pickup and persist until cleaning', () => {
  for (const [name, state] of [
    ['prepared-before-pickup', checkpoint('visit', 'station-call')],
    ['waiting-during-pickup', checkpoint('visit', 'guests-arrive')],
    ['lunch-water-cups', createState('lunch')],
    ['afternoon-water-cups', createState('afternoon')],
    ['evening-before-cleaning', createState('home-night')],
  ]) {
    const scene = draw(name, 'room', state);
    const { table } = rentalLayout(state);
    assert.equal(scene.cups.length, 2, name);
    assert.deepEqual(scene.cups.map(item => ({ x: item.x, y: item.y, inverted: item.inverted })), [
      { x: table.x + 119, y: table.top - 3, inverted: false },
      { x: table.x + 148, y: table.top - 3, inverted: false },
    ]);
  }
  const cleaned = draw('evening-clean-cups', 'room', checkpoint('home-night', 'three-cups', 1));
  assert.equal(cleaned.cups.length, 3);
  assert.ok(cleaned.cups.every(item => item.inverted));
});

check('lunch cooking places one family member in each room and the youth stays in the kitchen until soup is served', () => {
  const together = createState('lunch');
  const room = draw('cooking-together-room', 'room', together);
  const kitchen = draw('cooking-together-kitchen', 'kitchen', together);
  assert.equal(family(room).length, 1);
  assert.equal(young(room).length, 0);
  assert.equal(family(kitchen).length, 1);
  assert.equal(young(kitchen).length, 1);
  const waiting = checkpoint('lunch', 'wait-for-soup', 4);
  const waitingRoom = draw('waiting-for-soup-room', 'room', waiting);
  const waitingKitchen = draw('waiting-for-soup-kitchen', 'kitchen', waiting);
  assert.equal(family(waitingRoom).length, 2);
  assert.equal(young(waitingRoom).length, 0);
  assert.equal(family(waitingKitchen).length, 0);
  assert.equal(young(waitingKitchen).length, 1);
  const served = checkpoint('lunch', 'wait-for-soup', 5);
  assert.equal(young(draw('soup-served-room', 'room', served)).length, 1);
  assert.equal(draw('soup-served-kitchen', 'kitchen', served).actors.length, 0);
  const seated = checkpoint('lunch', 'taste');
  const seatedRoom = draw('all-seated-room', 'room', seated);
  assert.equal(seatedRoom.actors.length, 3);
  assert.equal(family(seatedRoom).length, 2);
  assert.equal(young(seatedRoom).length, 1);
  assert.ok(seatedRoom.actors.every(item => item.options.pose === 'sit'));
  assert.equal(draw('all-seated-kitchen', 'kitchen', seated).actors.length, 0);
});

check('afternoon washing, table wiping and departure keep people in one room at a time', () => {
  const washing = createState('afternoon');
  assert.equal(young(draw('washing-up-room', 'room', washing)).length, 0);
  assert.equal(young(draw('washing-up-kitchen', 'kitchen', washing)).length, 1);
  const wiping = checkpoint('afternoon', 'wipe-table');
  const wipingRoom = draw('wiping-table-room', 'room', wiping);
  assert.equal(young(wipingRoom).length, 0);
  assert.equal(family(wipingRoom).filter(item => item.options.pose === 'stand').length, 1);
  assert.equal(young(draw('wiping-table-kitchen', 'kitchen', wiping)).length, 1);
  const leaving = checkpoint('afternoon', 'hotel');
  assert.equal(draw('leaving-room', 'room', leaving).actors.length, 0);
  assert.equal(draw('leaving-kitchen', 'kitchen', leaving).actors.length, 0);
  const hall = draw('leaving-hall', 'hall', leaving);
  assert.equal(hall.actors.length, 3);
  assert.equal(family(hall).length, 2);
  assert.equal(young(hall).length, 1);
});

const report = { method: 'Instrumented semantic helper entries in a data-URL copy of the exact production painter source. Imported primitives and figure drawing execute unchanged against a no-op Canvas context. Layered body/hands calls count each body once.', passed: checks.filter(item => item.passed).length, failed: checks.filter(item => !item.passed).length, checks, traces };
await fs.writeFile(output + '/report.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ ...report, traces: undefined }, null, 2));
delete globalThis.__ch4SceneTrace;
if (report.failed) process.exitCode = 1;
