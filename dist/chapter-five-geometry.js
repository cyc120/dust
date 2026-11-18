import { getGeometry as rentalGeometry, rentalLayout as fourRentalLayout } from './chapter-four-geometry.js?v=cleanup-20261116';
import { BEDROOM_LAYOUT, bedroomSurfaces } from './home-bedroom.js?v=cleanup-20261116';
import { COMMON_ANCHORS, COMMON_SURFACES } from './home-common.js?v=cleanup-20261116';

export const VIEW = Object.freeze({ width: 768, height: 432 });
const room = (id, name, region) => ({ id, name, region });
export const ROOMS = Object.freeze({
  room: room('room', '窗下的旧住处', 'rental'),
  hall: room('hall', '旧住处门边', 'rental'),
  kitchen: room('kitchen', '旧住处厨房', 'rental'),
  bath: room('bath', '旧住处卫浴', 'rental'),
  landing: room('landing', '三楼平台', 'rental'),
  'old-bedroom': room('old-bedroom', '童年的卧室', 'old'),
  'old-hall': room('old-hall', '门边的刻痕', 'old'),
  'old-living': room('old-living', '旧家客厅', 'old'),
  'old-kitchen': room('old-kitchen', '旧家厨房', 'old'),
  'old-balcony': room('old-balcony', '旧家阳台', 'old'),
  'old-parents': room('old-parents', '长辈的房间', 'old'),
  'old-bath': room('old-bath', '旧家盥洗处', 'old'),
  'elder-entry': room('elder-entry', '长辈新居门厅', 'elders'),
  'elder-room': room('elder-room', '长辈新居桌边', 'elders'),
  NR: room('NR', '家里 · 窗与桌边', 'home'),
  NP: room('NP', '家里 · 卧室', 'home'),
  NK: room('NK', '家里 · 厨房', 'home'),
  NH: room('NH', '家里 · 入户通道', 'home'),
  NT: room('NT', '家里 · 盥洗处', 'home'),
  NE: room('NE', '二楼公共门厅', 'home'),
  neighbor: room('neighbor', '邻居家的柜前', 'home'),
  office: room('office', '最后一次交接的工位', 'office'),
  officehall: room('officehall', '办公走廊', 'office'),
});

const surface = (id, x1, x2, y) => ({ id, x1, x2, y });
const target = (id, label, x, y, surfaceId, view = false) => ({ id, label, x, y, surfaceId, view });
const exit = (id, to, x, y, entryX, entryY, open = true) => ({ id, to, x, y, entry: { x: entryX, y: entryY }, open });
const solid = (x, y, w, h) => ({ x, y, w, h });

export function rentalState(state = {}) {
  return {
    ...state, stageId: '__chapter-five', event: null,
    flags: {
      tableMoved: true, shelfAdded: true, bedMade: true, foldChair: true,
      curtainAdded: true, windowLatchFixed: true, kitchenReady: true,
      ...state.flags, tableCleared: true, thirdBowl: false, cupsClean: false,
      twoCupsReady: false, keyPlaced: false, keysTogether: false,
    },
  };
}
export const rentalLayout = state => fourRentalLayout(rentalState(state));

// Screen coordinates are shared by painting, contact, carrying and the ending.
// The unoccupied east strip leads to the bedroom and the front hall.
export function homeLayout(state = {}) {
  const flags = state.flags || {};
  const moving = state.motion?.id === 'chair' ? Math.max(0, Math.min(1, Number(state.motion.progress) || 0)) : flags.chairNearWindow ? 1 : 0;
  return {
    floor: 414,
    window: { x: 174, y: 44, w: 291, h: 177, sill: 228 },
    table: { x: 106, top: 296, w: 204, depth: 20, floor: 414 },
    chair: { x: 462, seat: 352 + moving * 14, floor: 414, w: 66, top: 280 + moving * 14 },
    side: { x: 348, top: 341 + moving * 14, w: 63, floor: 414 },
    guest: { x: 127, seat: 352, floor: 414, w: 43 },
    shelf: { x: 28, top: 191, w: 60, floor: 414, carY: 287 },
    box: { x: 216, top: 282, w: 51, h: 15, depth: 12 },
    bed: { x: 334, top: 300, w: 321, h: 52, floor: 414 },
    bedside: { x: 247, top: 306, w: 66, h: 101 },
  };
}

export function neighborDoorOpen(state = {}) {
  return !['5-23', '5-24'].includes(state.stageId) || state.room === 'neighbor';
}

export function carPosition(state = {}, roomId = state.room) {
  const where = state.flags?.carLocation || 'box-old';
  const layout = homeLayout(state);
  const eventId = state.event?.id || '';
  const line = Number(state.event?.line) || 0;
  const progress = Math.max(0, Math.min(1, Number(state.event?.progress) || 0));
  let roll = .72;
  if (['old-car-roll', 'car-first-push', 'car-second-push'].includes(eventId)) roll = line === 0 ? progress : 1;
  if (eventId === 'afternoon-quiet') roll = clamp((Number(state.time) || 0) % 16 / 6, 0, 1);
  const luggageRoom = ['5-08', '5-09'].includes(state.stageId) ? 'old-bedroom' : ['5-11', '5-12-prep'].includes(state.stageId) ? 'room' : state.stageId === '5-12' ? (state.flags?.ownerRoom === 'NH' ? 'NH' : 'NR') : 'elder-room';
  const luggagePoint = luggageRoom === 'old-bedroom' ? { x: 510, y: 298 } : luggageRoom === 'room' ? { x: 470, y: 360 } : luggageRoom === 'NR' ? { x: 579, y: 362 } : luggageRoom === 'NH' ? { x: 649, y: 309 } : { x: 485, y: 300 };
  const poses = {
    'box-old': { room: 'old-bedroom', x: 147, y: 375, scale: .17, hidden: state.flags?.oldBoxOpen !== true },
    'floor-old': { room: 'old-bedroom', x: 314 + roll * 111, y: 406 - roll * 5, scale: .19 },
    'hands-old': { room: 'old-bedroom', x: 337, y: 343, scale: .19 },
    wrapped: { room: 'old-bedroom', x: 510, y: 298, scale: .16, wrapped: true },
    luggage: { room: luggageRoom, ...luggagePoint, scale: .16, wrapped: true },
    'shelf-rental': { room: 'room', x: 65, y: 267, scale: .16 },
    'shelf-home': { room: 'NR', x: 68, y: layout.shelf.carY - 5, scale: .17 },
    lap: { room: 'NR', x: layout.chair.x - 21, y: layout.chair.seat - 9, scale: .19 },
    child: { room: 'NR', x: Number(state.act) === 5 ? 310 : layout.chair.x - 42, y: Number(state.act) === 5 ? 350 : 364, scale: .19 },
    'floor-home': { room: 'NR', x: 244 + roll * 144, y: 403 - Math.sin(roll * 1.6) * 7, scale: .2 },
    'box-final': { room: 'NR', x: layout.box.x + 33, y: layout.box.top + 2, scale: .19 },
  };
  const position = poses[where];
  return position?.room === roomId ? { ...position, location: where } : null;
}

function commonTargets(result) {
  const aliases = [['lintel', '门框上沿', 'lintel'], ['coat', '放稳的衣料', 'coat']];
  for (const [id, label, surfaceId] of aliases) {
    const support = result.surfaces.find(item => item.id === surfaceId);
    if (support && !result.targets.some(item => item.id === id)) result.targets.push(target(id, label, (support.x1 + support.x2) / 2, support.y, surfaceId));
  }
}

function oldGeometry(id, state) {
  const key = id.slice(4), source = key === 'bedroom' ? bedroomSurfaces(5) : COMMON_SURFACES[key];
  const result = {
    surfaces: (source || []).map(item => surface(item.id, item.x1, item.x2, item.y1)),
    targets: [], exits: [], colliders: [], spawn: { x: 382, y: 220 },
  };
  const ports = key === 'bedroom' ? [{ to: 'hall', x: 728, y: 258 }] : COMMON_ANCHORS[key]?.ports || [];
  for (const port of ports) {
    const destination = port.to === 'bedroom' ? { x: 712, y: 255 } : port.to === 'hall' ? { x: 365, y: 371 } : { x: 690, y: 270 };
    if (key === 'hall') {
      const entry = { bedroom: { x: 720, y: 258 }, parents: { x: 96, y: 279 }, bath: { x: 90, y: 274 }, living: { x: 646, y: 221 } };
      Object.assign(destination, entry[port.to]);
    } else if (key === 'living') {
      const entry = { hall: { x: 365, y: 365 }, kitchen: { x: 84, y: 278 }, balcony: { x: 682, y: 275 } };
      Object.assign(destination, entry[port.to]);
    } else if (key === 'kitchen') Object.assign(destination, { x: 720, y: 322 });
    else if (key === 'balcony') Object.assign(destination, { x: 92, y: 250 });
    else if (key === 'parents') Object.assign(destination, { x: 550, y: 258 });
    else if (key === 'bath') Object.assign(destination, { x: 690, y: 306 });
    else if (key === 'bedroom') Object.assign(destination, { x: 114, y: 288 });
    result.exits.push(exit(id + '-' + port.to, 'old-' + port.to, port.x, port.y, destination.x, destination.y));
  }
  const definitions = {
    bedroom: { top: [685, 746, 40], coat: [610, 644, 251], table: [80, 287, 271], window: [51, 238, 222], box: [103, 164, 380], chair: [310, 353, 360], book: [181, 224, 266] },
    hall: { top: [90, 183, 177], coat: [565, 597, 233], table: [217, 268, 241], window: [90, 183, 177] },
    living: { top: [631, 708, 103], coat: [636, 668, 254], table: [394, 614, 300], window: [182, 196, 118], chair: [177, 330, 260], cup: [450, 480, 300], sheet: [177, 330, 260] },
    kitchen: { top: [20, 114, 123], coat: [92, 123, 255], table: [211, 367, 279], window: [447, 595, 170], fridge: [145, 209, 170], counter: [453, 532, 279], cup: [550, 580, 279] },
    balcony: { top: [649, 738, 93], coat: [641, 674, 244], table: [94, 141, 365], window: [30, 632, 210], sheet: [558, 607, 210], door: [649, 738, 93] },
    parents: { top: [23, 110, 116], coat: [97, 127, 257], table: [684, 743, 326], window: [166, 305, 76], book: [346, 394, 352] },
    bath: { top: [23, 112, 115], coat: [100, 127, 255], table: [247, 386, 234], window: [247, 386, 234], cup: [318, 344, 234] },
  }[key];
  const names = { table: '桌边', window: key === 'kitchen' ? '南窗内沿' : '原来的窗边', fridge: '冰箱顶的重锅', counter: '干燥台沿', cup: '常用的碗与杯', sheet: '床单与衣夹', box: '衣柜下层旧盒', book: '留下的课本', chair: '椅背', door: '阳台移门上框' };
  for (const [name, data] of Object.entries(definitions || {})) {
    const surfaceId = name === 'top' ? 'lintel' : name;
    if (!result.surfaces.some(item => item.id === surfaceId)) result.surfaces.push(surface(surfaceId, ...data));
    result.targets.push(target(surfaceId, names[name] || (name === 'top' ? '门框上沿' : '外套折边'), (data[0] + data[1]) / 2, data[2], surfaceId));
  }
  if (key === 'bedroom') {
    result.colliders = [solid(-12, 115, 46, 289), solid(80, 277, 207, 10), solid(460, 309, 217, 43)];
    result.spawn = { x: 75, y: 220 };
  } else if (key === 'living') result.colliders = [solid(394, 306, 220, 9), solid(388, 259, 145, 22), solid(177, 332, 153, 20)];
  else if (key === 'kitchen') result.colliders = [solid(145, 176, 64, 207), solid(211, 285, 156, 9), solid(640, 285, 96, 83)];
  else if (key === 'parents') result.colliders = [solid(166, 82, 139, 223), solid(318, 361, 262, 35)];
  else if (key === 'bath') result.colliders = [solid(262, 300, 120, 20)];
  const car = carPosition(state, id);
  if (car && !car.hidden) {
    result.surfaces.push(surface('car', car.x - 11, car.x + 7, car.y - 3));
    result.targets.push(target('car', car.wrapped ? '包车的旧衣' : '同一辆木车', car.x, car.y - 3, 'car'));
  }
  commonTargets(result);
  return result;
}

export function getGeometry(id, state = {}) {
  if (id.startsWith('old-')) return oldGeometry(id, state);
  if (['room', 'hall', 'kitchen', 'bath', 'landing', 'office', 'officehall'].includes(id)) {
    const result = rentalGeometry(id, rentalState(state));
    const lintel = result.surfaces.find(item => item.id === 'lintel');
    if (lintel && !result.targets.some(item => item.id === 'lintel')) result.targets.push(target('lintel', '门框上沿', (lintel.x1 + lintel.x2) / 2, lintel.y, lintel.id));
    if (id === 'room') {
      const n = rentalLayout(state);
      result.colliders = result.colliders.filter(item => !(item.x === n.shelf.x && item.y === n.shelf.y + 5));
      result.colliders.push(solid(n.shelf.x, n.shelf.y + 5, 5, 185));
      for (const y of [271, 316, 362]) result.colliders.push(solid(n.shelf.x + 5, y + 4, n.shelf.w - 9, 3));
      if (['5-11', '5-12-prep'].includes(state.stageId)) {
        result.surfaces.push(surface('box', 451, 486, 364));
        result.targets.push(target('box', '随身的行李箱', 470, 364, 'box'));
      }
    }
    if (id === 'office') {
      result.targets.push(target('book', '留有批注的纸页', 310, 309, 'paper'));
      result.targets.push(target('table', '交接的材料', 305, 309, 'paper'), target('cup', state.flags?.cupLocation === 'work-bag' ? '布袋与杯子' : '带回家的工作杯', 380, 314, 'desk'));
    }
    const car = carPosition(state, id);
    if (car && !car.hidden) {
      result.surfaces.push(surface('car', car.x - 11, car.x + 7, car.y - 3));
      result.targets.push(target('car', car.wrapped ? '行李上的木车布包' : '架上的木车', car.x, car.y - 3, 'car'));
    }
    return result;
  }
  const f = state.flags || {}, n = homeLayout(state);
  const result = { surfaces: [], targets: [], exits: [], colliders: [], spawn: { x: 460, y: 227 } };
  const add = (name, label, x1, x2, y) => {
    result.surfaces.push(surface(name, x1, x2, y));
    result.targets.push(target(name, label, (x1 + x2) / 2, y, name));
  };
  if (id === 'NR') {
    add('window', '南窗内沿', 165, 476, n.window.sill);
    add('table', '早饭桌沿', n.table.x, n.table.x + n.table.w, n.table.top);
    add('shelf', '书架顶', n.shelf.x, n.shelf.x + n.shelf.w, n.shelf.top);
    add('lintel', '起居开口上框', 692, 760, 107);
    add('coat', '门旁的外套', 637, 666, 248);
    add('book', '常翻的书页', 155, 197, n.table.top - 5);
    if (f.chairAdded || Number(state.act) >= 4) {
      add('chair', '磨亮的扶手', n.chair.x - 36, n.chair.x + 37, n.chair.seat - 14);
      add('side', '小几干燥沿', n.side.x, n.side.x + n.side.w, n.side.top);
      if (f.cupLocation === 'side' || Number(state.act) >= 4) add('cup', '手边的水杯', n.side.x + 10, n.side.x + 29, n.side.top);
    } else add('chair', '餐椅椅背', n.guest.x - 23, n.guest.x + 22, 295);
    if (!result.targets.some(item => item.id === 'cup')) result.targets.push(target('cup', '带回家的工作杯', 267, n.table.top, 'table'));
    if (f.boxOpen || f.carLocation === 'box-final') add('box', '铺着软布的敞口盒', n.box.x, n.box.x + n.box.w, n.box.top);
    result.exits = [exit('NR-NH', 'NH', 725, 283, 387, 395), exit('NR-NP', 'NP', 753, 371, 60, 282)];
    result.colliders = [solid(n.table.x, n.table.top + 5, n.table.w, 9), solid(n.table.x + 8, n.table.top + 14, 5, 96), solid(n.table.x + n.table.w - 12, n.table.top + 14, 5, 96), solid(n.shelf.x, n.shelf.top + 5, 5, 219)];
    for (const y of [235, 287, 340, 391]) result.colliders.push(solid(n.shelf.x + 5, y + 4, n.shelf.w - 9, 3));
    if (f.chairAdded || Number(state.act) >= 4) result.colliders.push(solid(n.side.x, n.side.top + 5, n.side.w, 7), solid(n.chair.x - 39, n.chair.seat + 5, 75, 17));
    result.spawn = { x: 460, y: n.window.sill - 1 };
  } else if (id === 'NP') {
    add('window', '卧室南窗', 303, 568, 218);
    add('lintel', '卧室门框', 18, 106, 95);
    add('table', '床边小柜', n.bedside.x, n.bedside.x + n.bedside.w, n.bedside.top);
    add('cup', '床头的干燥柜沿', n.bedside.x + 6, n.bedside.x + 30, n.bedside.top);
    add('bed', '枕头边的床沿', n.bed.x, n.bed.x + n.bed.w, n.bed.top);
    add('coat', '叠好的衣服', n.bedside.x + 13, n.bedside.x + 48, n.bedside.top - 8);
    result.exits = [exit('NP-NR', 'NR', 55, 281, 735, 368)];
    result.colliders = [solid(n.bed.x, n.bed.top + 7, n.bed.w, n.bed.h), solid(n.bedside.x, n.bedside.top + 5, n.bedside.w, 95)];
    result.spawn = { x: 280, y: n.bedside.top - 1 };
  } else if (id === 'NK') {
    add('window', '厨房西窗', 99, 282, 187);
    add('table', '干燥台沿', 54, 584, 306);
    add('counter', '常用锅与台面', 85, 196, 306);
    add('cup', f.cupLocation === 'home-kitchen' ? '洗净的工作杯' : '干燥台沿', 469, 490, 306);
    add('lintel', '厨房开口上框', 692, 760, 110);
    add('coat', '开口旁的衣角', 663, 689, 251);
    result.exits = [exit('NK-NH', 'NH', 733, 283, 72, 280)];
    result.colliders = [solid(54, 312, 530, 10), solid(54, 322, 143, 90), solid(519, 322, 65, 90)];
    result.spawn = { x: 471, y: 305 };
  } else if (id === 'NH') {
    add('lintel', '入户门框', 310, 448, 101);
    add('coat', '挂稳的外套', 567, 597, 222);
    add('table', '门边放袋窄凳', 609, 701, 348);
    add('window', '门内避风的上沿', 310, 448, 101);
    result.exits = [exit('NH-NR', 'NR', 382, 402, 719, 279), exit('NH-NK', 'NK', 44, 280, 721, 280), exit('NH-NT', 'NT', 735, 281, 56, 280), exit('NH-NE', 'NE', 379, 288, 477, 309, f.doorOpen !== false)];
    result.colliders = [solid(307, 109, 7, 220), solid(442, 109, 7, 220), solid(609, 353, 92, 9)];
    if (f.doorOpen === false) result.colliders.push(solid(314, 109, 128, 220));
    result.spawn = { x: 378, y: 100 };
  } else if (id === 'NT') {
    add('table', '盥洗架干燥沿', 270, 449, 250);
    add('cup', '干燥的洗漱杯架', 379, 406, 250);
    add('lintel', '盥洗处门框', 18, 106, 97);
    add('coat', '门旁的布边', 96, 122, 248);
    add('window', '高处的干燥架', 270, 449, 250);
    result.exits = [exit('NT-NH', 'NH', 55, 281, 723, 281)];
    result.colliders = [solid(304, 310, 212, 27), solid(349, 337, 15, 75)];
    result.spawn = { x: 351, y: 249 };
  } else if (id === 'NE') {
    add('window', '二楼门厅窗沿', 45, 255, 231);
    add('lintel', '家门外侧上框', 409, 547, 100);
    add('coat', '门楣避风处', 421, 450, 100);
    add('table', '电梯旁的窄沿', 653, 731, 306);
    result.exits = [exit('NE-NH', 'NH', 476, 309, 379, 310, f.doorOpen !== false), exit('NE-neighbor', 'neighbor', 295, 309, 700, 282, neighborDoorOpen(state))];
    result.colliders = [solid(45, 237, 210, 9), solid(406, 107, 7, 245), solid(542, 107, 7, 245)];
    if (!neighborDoorOpen(state)) result.colliders.push(solid(258, 107, 77, 245));
    if (f.doorOpen === false) result.colliders.push(solid(413, 107, 129, 245));
    result.spawn = { x: 478, y: 99 };
  } else if (id === 'neighbor') {
    add('table', '柜前干燥沿', 160, 489, 308);
    add('lintel', '邻居家门框', 659, 758, 106);
    add('coat', '暂放的外套', 580, 614, 254);
    add('chair', '柜门上沿', 326, 484, 218);
    add('cup', '送来的菜袋', 198, 234, 308);
    add('window', '柜前高沿', 326, 484, 218);
    result.exits = [exit('neighbor-NE', 'NE', 706, 281, 293, 308, neighborDoorOpen(state))];
    result.colliders = [solid(160, 314, 329, 12), solid(160, 326, 99, 86), solid(402, 326, 87, 86)];
    if (!neighborDoorOpen(state)) result.colliders.push(solid(665, 112, 87, 242));
    result.spawn = { x: 430, y: 217 };
  } else if (id === 'elder-entry' || id === 'elder-room') {
    const entry = id === 'elder-entry';
    add('lintel', '新居门框', entry ? 407 : 661, entry ? 551 : 759, 104);
    add('table', entry ? '门边放稳的箱子' : '新居桌沿', entry ? 579 : 173, entry ? 687 : 544, entry ? 349 : 307);
    add('coat', '放稳的随行外套', entry ? 598 : 592, entry ? 629 : 624, 245);
    add('cup', '留下的日常水杯', entry ? 590 : 325, entry ? 619 : 352, entry ? 349 : 307);
    add('window', '新窗内沿', 72, entry ? 282 : 434, 217);
    add('box', '个人行李上的布包', entry ? 579 : 461, entry ? 640 : 521, entry ? 349 : 307);
    result.exits = [exit(id + '-door', entry ? 'elder-room' : 'elder-entry', entry ? 478 : 707, 285, entry ? 701 : 477, 283)];
    result.colliders = entry ? [solid(579, 355, 108, 11)] : [solid(173, 313, 371, 10), solid(182, 324, 7, 88), solid(529, 324, 7, 88)];
    result.spawn = { x: entry ? 480 : 254, y: entry ? 103 : 306 };
  }
  const car = carPosition(state, id);
  if (car && !car.hidden) {
    result.surfaces.push(surface('car', car.x - 10, car.x + 7, car.y - 3));
    result.targets.push(target('car', car.wrapped ? '包车的旧衣' : '同一辆木车', car.x, car.y - 3, 'car'));
  }
  return result;
}

export function findRoute(from, to, state = {}) {
  if (!ROOMS[from] || !ROOMS[to]) return null;
  if (from === to) return [];
  const queue = [{ room: from, route: [] }], seen = new Set([from]);
  for (const current of queue) {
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

export const planPath = pathInside;
