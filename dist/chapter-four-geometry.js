// The drawing and controller share these logical-pixel surfaces and openings.
// Furniture occupies its painted plane, with air above it and space by its feet.
export const VIEW = Object.freeze({ width: 768, height: 432 });

export const ROOMS = Object.freeze({
  schoolhall: { id: 'schoolhall', name: '三楼走廊', region: 'school' },
  dorm: { id: 'dorm', name: '毕业宿舍', region: 'school' },
  room: { id: 'room', name: '窗下的房间', region: 'rental' },
  hall: { id: 'hall', name: '入户通道', region: 'rental' },
  kitchen: { id: 'kitchen', name: '小厨房', region: 'rental' },
  bath: { id: 'bath', name: '卫浴门口', region: 'rental' },
  landing: { id: 'landing', name: '三楼平台', region: 'rental' },
  office: { id: 'office', name: '靠过道的工位', region: 'office' },
  officehall: { id: 'officehall', name: '办公走廊', region: 'office' },
});

export function rentalLayout(state = {}) {
  const flags = state.flags || {};
  const progress = Math.max(0, Math.min(1, Number(state.motion?.progress) || 0));
  const tableProgress = state.motion?.id === 'table' ? progress : flags.tableMoved ? 1 : 0;
  const table = { x: 91 + 130 * tableProgress, top: 307, w: 222, depth: 18, floor: 414 };
  const chair = { x: 177 + 129 * tableProgress, seat: 360, floor: 414, w: 43 };
  const bookProgress = state.motion?.id === 'book' ? progress : flags.bookMoved && flags.shelfAdded ? 1 : 0;
  const liftProgress = Math.min(1, bookProgress * 2);
  const slideProgress = Math.max(0, bookProgress * 2 - 1);
  const book = {
    x: table.x + 48 + (40 - table.x - 48) * slideProgress,
    y: table.top - 7 + (220 - table.top + 7) * liftProgress,
    w: 39 - 4 * bookProgress,
    h: 6,
  };
  return { table, chair, book, shelf: { x: 22, y: 226, w: 62, floor: 416 }, bed: { x: 493, y: 310, w: 213, floor: 414 } };
}

const surface = (id, x1, x2, y) => ({ id, x1, x2, y });
const target = (id, label, x, y, surfaceId, view = false) => ({ id, label, x, y, surfaceId, view });
const exit = (id, to, x, y, entryX, entryY, open = true) => ({ id, to, x, y, entry: { x: entryX, y: entryY }, open });
const solid = (x, y, w, h) => ({ x, y, w, h });

export function getGeometry(room, state = {}) {
  const flags = state.flags || {};
  const result = { surfaces: [], targets: [], exits: [], colliders: [], spawn: { x: 384, y: 240 } };
  if (room === 'schoolhall') {
    result.surfaces = [surface('window', 99, 435, 265), surface('lintel', 603, 749, 77), surface('rail', 21, 80, 325)];
    result.targets = [target('window', '旧窗台', 264, 265, 'window'), target('door', '宿舍门', 672, 77, 'lintel'), target('stairs', '楼梯平台', 55, 325, 'rail')];
    result.exits = [exit('dorm-door', 'dorm', 683, 287, 710, 266, flags.doorOpen !== false)];
    result.colliders = [solid(10, 272, 439, 12)];
    if (flags.doorOpen === false) result.colliders.push(solid(610, 84, 129, 300));
    result.spawn = { x: 264, y: 264 };
  } else if (room === 'dorm') {
    result.surfaces = [surface('window', 280, 491, 155), surface('desk', 43, 239, 318), surface('bed', 38, 238, 207), surface('shelf', 218, 249, 233), surface('coat', 218, 250, 248), surface('lintel', 706, 762, 93)];
    result.targets = [target('window', '宿舍北窗', 340, 155, 'window'), target('bed', '床单与护栏', 170, 207, 'bed'), target('desk', '四张桌子', 177, 318, 'desk'), target('coat', '架边袖口', 238, 248, 'coat'), target('door', '走廊方向', 738, 93, 'lintel')];
    result.exits = [exit('schoolhall-door', 'schoolhall', 745, 270, 672, 290, flags.doorOpen !== false)];
    result.colliders = [solid(29, 214, 8, 204), solid(246, 214, 8, 204), solid(43, 321, 196, 10), solid(492, 214, 7, 202), solid(690, 214, 7, 202), solid(510, 321, 173, 10)];
    if (flags.doorOpen === false) result.colliders.push(solid(708, 99, 60, 303));
    result.spawn = { x: 340, y: 154 };
  } else if (room === 'room') {
    const { table, chair, book, shelf, bed } = rentalLayout(state);
    result.surfaces = [surface('window', 60, 389, 224), surface('table', table.x, table.x + table.w, table.top), surface('chair', chair.x - 20, chair.x + 23, chair.seat), surface('book', book.x, book.x + book.w, book.y), surface('bed', bed.x + 7, bed.x + bed.w - 4, bed.y), surface('coat', 658, 690, 264), surface('lintel', 720, 763, 113)];
    result.targets = [target('window', '南窗', 285, 224, 'window'), target('table', '旧桌角', table.x + 18, table.top, 'table'), target('chair', '木椅', chair.x, chair.seat, 'chair'), target('book', '桌边的书', book.x + 18, book.y, 'book'), target('coat', '外套袖边', 674, 264, 'coat'), target('bed', '床沿', 587, bed.y, 'bed'), target('bowl', '碗与杯子', table.x + 147, table.top, 'table')];
    if (flags.shelfAdded) {
      result.surfaces.push(surface('shelf', shelf.x, shelf.x + shelf.w, shelf.y));
      result.targets.push(target('shelf', '窄书架', 50, shelf.y, 'shelf'));
    }
    if (!flags.cartonsFlat && ['movein', 'first-night'].includes(state.stageId)) {
      result.surfaces.push(surface('carton', 412, 465, 364));
      result.colliders.push(solid(412, 370, 53, 45));
    }
    if (flags.stoolBorrowed && !flags.stoolReturned) result.surfaces.push(surface('stool', table.x + table.w + 20, table.x + table.w + 58, 364));
    if (flags.foldChair && flags.foldChairOpen && state.motion?.id !== 'table') result.surfaces.push(surface('fold-chair', table.x - 43.5, table.x - 4.5, 360));
    result.exits = [exit('room-hall', 'hall', 748, 272, 384, 390)];
    result.colliders.push(solid(table.x, table.top + 4, table.w, 10), solid(table.x + 7, table.top + 14, 6, table.floor - table.top - 14), solid(table.x + table.w - 13, table.top + 14, 6, table.floor - table.top - 14), solid(bed.x, bed.y + 7, bed.w, 45), solid(667, 180, 5, 54));
    if (flags.shelfAdded) result.colliders.push(solid(shelf.x, shelf.y + 5, shelf.w, shelf.floor - shelf.y - 5));
    result.spawn = { x: table.x + 18, y: table.top - 1 };
  } else if (room === 'hall') {
    result.surfaces = [surface('lintel', 307, 446, 104), surface('hook', 563, 586, 185), surface('ledge', 36, 122, 245)];
    if (flags.foldChair && !flags.foldChairOpen) result.surfaces.push(surface('fold-chair', 593, 636, 310));
    result.targets = [target('door', '入户门边', 378, 104, 'lintel'), target('coat', '门旁衣钩', 575, 185, 'hook')];
    result.exits = [exit('hall-room', 'room', 384, 402, 721, 272), exit('hall-kitchen', 'kitchen', 40, 282, 721, 290), exit('hall-bath', 'bath', 725, 282, 58, 285), exit('entrance', 'landing', 377, 298, 513, 326, flags.doorOpen !== false)];
    result.colliders = [solid(302, 105, 7, 222), solid(439, 105, 7, 222), solid(37, 250, 85, 14)];
    if (flags.doorOpen === false) result.colliders.push(solid(309, 111, 130, 216));
    result.spawn = { x: 382, y: 360 };
  } else if (room === 'kitchen') {
    result.surfaces = [surface('counter', 49, 555, 305), surface('sink', 198, 295, 300), surface('cabinet', 607, 675, 217), surface('window', 56, 236, 189), surface('lintel', 704, 761, 124)];
    result.targets = [target('counter', '锅边与干燥柜', 426, 305, 'counter'), target('sink', '水池与龙头', 248, 300, 'sink'), target('fridge', '小冰箱', 529, 305, 'counter'), target('side-view', '从开口侧面看', 589, 278, undefined, true), target('window', '西侧气窗', 157, 189, 'window')];
    result.exits = [exit('kitchen-hall', 'hall', 744, 287, 73, 282)];
    result.colliders = [solid(49, 311, 506, 13), solid(49, 324, 139, 92), solid(499, 324, 56, 92), solid(607, 224, 68, 192)];
    result.spawn = { x: 641, y: 216 };
  } else if (room === 'bath') {
    result.surfaces = [surface('cup', 391, 460, 286), surface('ledge', 200, 287, 253), surface('lintel', 14, 80, 109)];
    result.targets = [target('cup', '洗净的杯子', 425, 286, 'cup')];
    result.exits = [exit('bath-hall', 'hall', 27, 285, 702, 282)];
    result.colliders = [solid(342, 301, 188, 30), solid(396, 331, 20, 77), solid(462, 331, 20, 77)];
    result.spawn = { x: 251, y: 252 };
  } else if (room === 'landing') {
    result.surfaces = [surface('window', 48, 315, 234), surface('lintel', 458, 597, 104), surface('rail', 650, 753, 316)];
    result.targets = [target('window', '平台窗台', 190, 234, 'window'), target('door', '门楣外沿', 527, 104, 'lintel')];
    result.exits = [exit('landing-hall', 'hall', 526, 313, 377, 320, flags.doorOpen !== false)];
    result.colliders = [solid(48, 241, 267, 10), solid(458, 106, 7, 253), solid(591, 106, 7, 253)];
    if (flags.doorOpen === false) result.colliders.push(solid(465, 112, 126, 247));
    result.spawn = { x: 190, y: 233 };
  } else if (room === 'office') {
    result.surfaces = [surface('desk', 107, 422, 314), surface('paper', 278, 361, 309), surface('coat', 149, 182, 342), surface('window', 129, 666, 173), surface('lintel', 12, 82, 108), surface('neighbour', 458, 687, 282)];
    result.targets = [target('desk', '桌角浅槽', 126, 314, 'desk'), target('paper', '纸角与废钉', 320, 309, 'paper'), target('paper-view', '漂高看看纸面', 318, 266, undefined, true), target('coat', '椅背袖口', 163, 342, 'coat'), target('door', '办公门口', 46, 108, 'lintel'), target('neighbour', '相邻工位', 555, 282, 'neighbour')];
    result.exits = [exit('office-door', 'officehall', 28, 277, 695, 283)];
    result.colliders = [solid(107, 321, 315, 10), solid(113, 332, 7, 82), solid(407, 332, 7, 82), solid(458, 288, 229, 9), solid(468, 298, 6, 87), solid(674, 298, 6, 87)];
    result.spawn = { x: 126, y: 313 };
  } else if (room === 'officehall') {
    result.surfaces = [surface('window', 78, 345, 245), surface('lintel', 626, 757, 93), surface('printer', 392, 459, 327)];
    result.targets = [target('window', '走廊窗台', 215, 245, 'window'), target('door', '办公室门框', 686, 93, 'lintel')];
    result.exits = [exit('office-entry', 'office', 690, 279, 53, 277)];
    result.colliders = [solid(78, 252, 267, 9), solid(391, 334, 69, 78)];
    result.spawn = { x: 215, y: 244 };
  }
  return result;
}

export function findRoute(from, to, state = {}) {
  if (!ROOMS[from] || !ROOMS[to]) return null;
  if (from === to) return [];
  const queue = [{ room: from, route: [] }];
  const seen = new Set([from]);
  for (let index = 0; index < queue.length; index++) {
    const current = queue[index];
    for (const opening of getGeometry(current.room, state).exits) {
      if (!opening.open || seen.has(opening.to)) continue;
      const route = [...current.route, opening.to];
      if (opening.to === to) return route;
      seen.add(opening.to);
      queue.push({ room: opening.to, route });
    }
  }
  return null;
}

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const contains = (point, box) => point.x > box.x - 2 && point.x < box.x + box.w + 2 && point.y > box.y - 2 && point.y < box.y + box.h + 2;

export function constrainPoint(room, from, desired, state = {}) {
  const boxes = getGeometry(room, state).colliders;
  const destination = { x: clamp(desired.x, 12, 756), y: clamp(desired.y, 19, 418) };
  let point = { x: clamp(from.x, 12, 756), y: clamp(from.y, 19, 418) };
  // Restoring a moved or closed object keeps dust on the nearest legal side.
  for (const box of boxes) {
    if (!contains(point, box)) continue;
    const candidates = [{ x: box.x - 2, y: point.y }, { x: box.x + box.w + 2, y: point.y }, { x: point.x, y: box.y - 2 }, { x: point.x, y: box.y + box.h + 2 }]
      .map(candidate => ({ x: clamp(candidate.x, 12, 756), y: clamp(candidate.y, 19, 418) }))
      .filter(candidate => !boxes.some(other => contains(candidate, other)));
    candidates.sort((a, b) => Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(b.x - point.x, b.y - point.y));
    point = candidates[0] || point;
  }
  const dx = destination.x - point.x, dy = destination.y - point.y;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 3));
  for (let index = 0; index < steps; index++) {
    const horizontal = { x: point.x + dx / steps, y: point.y };
    if (!boxes.some(box => contains(horizontal, box))) point.x = horizontal.x;
    const vertical = { x: point.x, y: point.y + dy / steps };
    if (!boxes.some(box => contains(vertical, box))) point.y = vertical.y;
  }
  const final = { x: clamp(point.x, 12, 756), y: clamp(point.y, 19, 418) };
  // Boundary paths must reach the exact edge before moving past a cabinet.
  // Floating-point drift a fraction of a pixel inside the edge can otherwise
  // make every horizontal step collide with the cabinet's expanded outline.
  if (final.x - 12 < 1e-7) final.x = 12;
  if (756 - final.x < 1e-7) final.x = 756;
  if (final.y - 19 < 1e-7) final.y = 19;
  if (418 - final.y < 1e-7) final.y = 418;
  return final;
}


function crossesInterior(from, to, box) {
  // Clip the segment against the same open, two-pixel-expanded rectangle used
  // by movement. Touching an edge or corner alone remains a legal route.
  let enter = 0;
  let leave = 1;
  const axes = [
    { start: from.x, delta: to.x - from.x, low: box.x - 2, high: box.x + box.w + 2 },
    { start: from.y, delta: to.y - from.y, low: box.y - 2, high: box.y + box.h + 2 },
  ];
  for (const axis of axes) {
    if (axis.delta === 0) {
      if (axis.start <= axis.low || axis.start >= axis.high) return false;
      continue;
    }
    const first = (axis.low - axis.start) / axis.delta;
    const last = (axis.high - axis.start) / axis.delta;
    enter = Math.max(enter, Math.min(first, last));
    leave = Math.min(leave, Math.max(first, last));
    if (enter >= leave) return false;
  }
  return enter < leave;
}

function clearSegment(from, to, boxes) {
  return !boxes.some(box => crossesInterior(from, to, box));
}

// A visibility graph lets automatic approach take the same open air as manual
// movement. Corners sit beyond the two-pixel contact radius used above.
export function pathInside(room, from, to, state = {}) {
  const boxes = getGeometry(room, state).colliders;
  const start = constrainPoint(room, from, from, state);
  const destination = constrainPoint(room, to, to, state);
  if (clearSegment(start, destination, boxes)) return [destination];
  const corners = boxes.flatMap(box => [
    { x: box.x - 3, y: box.y - 3 },
    { x: box.x + box.w + 3, y: box.y - 3 },
    { x: box.x - 3, y: box.y + box.h + 3 },
    { x: box.x + box.w + 3, y: box.y + box.h + 3 },
  ]).map(point => ({ x: clamp(point.x, 12, 756), y: clamp(point.y, 19, 418) }))
    .filter(point => !boxes.some(box => contains(point, box)));
  const nodes = [start, destination, ...corners];
  const costs = nodes.map(() => Infinity);
  const previous = nodes.map(() => -1);
  const visited = new Set();
  costs[0] = 0;
  for (let count = 0; count < nodes.length; count++) {
    let nearest = -1;
    for (let index = 0; index < nodes.length; index++) {
      if (!visited.has(index) && (nearest < 0 || costs[index] < costs[nearest])) nearest = index;
    }
    if (nearest < 0 || !Number.isFinite(costs[nearest])) return null;
    if (nearest === 1) {
      const route = [];
      for (let index = 1; index > 0; index = previous[index]) route.unshift(nodes[index]);
      return route;
    }
    visited.add(nearest);
    for (let index = 0; index < nodes.length; index++) {
      if (visited.has(index) || !clearSegment(nodes[nearest], nodes[index], boxes)) continue;
      const cost = costs[nearest] + Math.hypot(nodes[index].x - nodes[nearest].x, nodes[index].y - nodes[nearest].y);
      if (cost >= costs[index]) continue;
      costs[index] = cost;
      previous[index] = nearest;
    }
  }
  return null;
}
