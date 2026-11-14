// Chapter three owns its geometry. Story markers and drawing read the same
// coordinates; none of these constants change chapters one or two.
const point = (x, y) => Object.freeze({ x, y });
export const VIEW = Object.freeze({ width: 768, height: 432 });
export const HOME = Object.freeze({
  floor: 420, closet: Object.freeze({ x: -24, y: 110, w: 58, h: 294, depth: 26 }),
  desk: Object.freeze({ x: 56, top: 284, w: 207, depth: 24, floor: 401 }),
  case: Object.freeze({ x: 304, y: 389, w: 94, h: 21 }),
  bed: Object.freeze({ x: 414, y: 329, w: 217, depth: 46, floor: 405 }),
  youth: Object.freeze({ x: 464, floor: 420, height: 245 }),
  family: Object.freeze({ x: 650, floor: 410, height: 245 }),
});
export const DORM = Object.freeze({
  floor: 420,
  window: Object.freeze({ x: 288, y: 43, w: 194, h: 112, sill: 155 }),
  door: Object.freeze({ x: 708, y: 95, w: 60, floor: 402 }),
  desk: Object.freeze({ x: 43, top: 318, w: 196, depth: 12, floor: 418 }),
  chair: Object.freeze({ x: 137, seat: 365, width: 44, floor: 418 }),
  person: Object.freeze({ x: 158, floor: 418, height: 212 }),
  shelf: Object.freeze({ x: 218, y: 233, w: 31, h: 78 }),
  units: Object.freeze([
    Object.freeze({ id: 'A', x: 28, y: 183, mattressY:207, railY:173, scale:1, w: 226, floor: 418, deskY: 318, far: false }),
    Object.freeze({ id: 'B', x: 492, y: 183, mattressY:207, railY:173, scale:1, w: 206, floor: 418, deskY: 318, far: false }),
    Object.freeze({ id: 'C', x: 272, y: 219, mattressY:232, railY:214, scale:.54, w: 105, floor: 346, deskY: 292, far: true }),
    Object.freeze({ id: 'D', x: 385, y: 219, mattressY:232, railY:214, scale:.54, w: 105, floor: 346, deskY: 292, far: true }),
  ]),
});

export const ANCHORS = Object.freeze([
  Object.freeze({ start: point(82, 201), rest: point(35, 94), suitcase: point(350, 388),
    blanket: point(580, 315), pack: point(350, 388), morning: point(161, 128),
    marks: point(684, 192), breakfast: point(188, 276), homeKey: point(482, 329),
    cuff: point(330, 334) }),
  Object.freeze({ start: point(88, 386), sheep: point(335, 280), herder: point(614, 252),
    cows: point(524, 250), sun: point(432, 204), heart: point(432, 204), leave: point(103, 389) }),
  Object.freeze({ start: point(718, 222), rest: point(736, 93), roommate: point(700, 286),
    outlet: point(207, 289), bunk: point(170, 205), call: point(200, 125), meal: point(738, 250) }),
  Object.freeze({ start: point(736, 93), rest: point(340, 153), shelf: point(237, 231),
    lamp: point(74, 283), cup: point(542, 307), rack: point(400, 199),
    alarm: point(101, 196), door: point(700, 286) }),
  Object.freeze({ start: point(340, 153), rest: point(235, 231), coat: point(386, 200),
    laptop: point(176, 302), phone: point(111, 305), confide: point(111, 305),
    meal: point(176, 306), takeout: point(176, 306) }),
  Object.freeze({ start: point(235, 231), call: point(111, 305), result: point(111, 305),
    keys: point(204, 305), coat: point(676, 258), window: point(340, 153),
    door: point(700, 258), umbrella: point(700, 276), leave: point(736, 271) }),
]);
export const CH3_ANCHORS = ANCHORS;

// Small assertions can inspect these anchors without invoking a canvas.
export const CONTACTS = Object.freeze({
  seated: Object.freeze({ seatY: DORM.chair.seat, feetY: DORM.chair.floor, deskY: DORM.desk.top }),
  sheetHand: point(243, 274), lampHand: point(87, 281), cupHand: point(545, 307),
});

// Thin scene boundaries and genuinely solid foreground cabinets. Windows
// are in the background plane, so their painted panes are not 2D barriers.
const border = Object.freeze([{x:0,y:0,w:768,h:16},{x:0,y:16,w:8,h:416}]);
const shutDoor = Object.freeze({x:708,y:95,w:60,h:307});
export const COLLIDERS = Object.freeze([
  Object.freeze([...border,{x:0,y:111,w:60,h:293}]),
  Object.freeze([]),
  Object.freeze([...border,shutDoor]),
  Object.freeze([...border,shutDoor]),
  Object.freeze([...border,shutDoor]),
  Object.freeze([...border]),
]);
