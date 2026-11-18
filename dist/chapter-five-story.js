// People carry on with their day while the same grain can watch from any
// connected room. A rest or a chosen carrier connects the next period.
export const ACTS = [
  { id: 'act1', title: '粥还烫着', subtitle: '先吃吧，来得及。' },
  { id: 'act2', title: '门边的刻痕', subtitle: '手常碰到的地方，漆面已经亮了。' },
  { id: 'act3', title: '木车又转了一下', subtitle: '两双手，在旧木头上停了一会儿。' },
  { id: 'act4', title: '今天可以慢一点', subtitle: '杯子带回家，清晨也留了下来。' },
  { id: 'act5', title: '换个方向试试', subtitle: '木轮从收回的脚边经过。' },
  { id: 'act6', title: '窗再开一点', subtitle: '日光照到原先被椅子遮住的地板。' },
];

export const MEMORY_BRANCHES = {
  'ch5.borrowed-again': ['seen', 'aftermath'],
  'ch5.porridge': ['seen', 'heard'],
  'ch5.safe-arrival': ['heard'],
  'ch5.door-marks': ['seen', 'aftermath'],
  'ch5.usual-place': ['heard', 'aftermath'],
  'ch5.sheet-corners': ['seen', 'aftermath'],
  'ch5.old-box': ['seen', 'aftermath'],
  'ch5.two-hands': ['seen', 'heard'],
  'ch5.pale-wall': ['seen', 'aftermath'],
  'ch5.elevator': ['seen'],
  'ch5.car-on-shelf': ['seen', 'aftermath'],
  'ch5.work-page': ['seen', 'heard'],
  'ch5.cup-home': ['seen', 'aftermath'],
  'ch5.slow-morning': ['seen'],
  'ch5.familiar-knock': ['heard', 'aftermath'],
  'ch5.wheel-turns': ['seen'],
  'ch5.small-hand': ['seen'],
  'ch5.cup-nearer': ['seen', 'aftermath'],
  'ch5.open-box': ['seen', 'aftermath'],
  'ch5.long-day': ['closing'],
};

const narration = (text, extra = {}) => ({ speaker: '', text, ...extra });
const speech = (speaker, text, extra = {}) => ({ speaker, text, ...extra });
const memory = (id, branch = 'seen', mode = branch === 'heard' ? 'heard' : 'seen') => ({ id: `ch5.${id}`, branch, mode });
const event = (id, room, target, lines, effects = {}, sound = '') => ({ id, room, target, lines, effects, sound });
const rest = (id, label) => ({ id, label, kind: 'rest' });
const segment = (id, label, text, effects = {}) => ({ id, label, text, effects });

const RENTAL = {
  doorOpen: true, windowOpen: false, tableMoved: true, shelfAdded: true,
  foldChair: true, foldChairOpen: false, curtainAdded: true, cupsClean: true,
  stoolBorrowed: false, stoolReturned: true, guestsSeated: false, guestsAway: true,
  kitchenReady: true, bedMade: true, bookMoved: true, washerChanged: true,
  waterTested: true, curtainFreed: true, kitchenWater: true, bathWater: true,
  ownerAlive: true, ownerRoom: 'room', familyARoom: null, familyBRoom: null,
  neighborRoom: null, childRoom: null, relativeRoom: null,
  carLocation: 'box-old', cupLocation: 'rental', boxOpen: false,
};
const OLD = {
  ownerAlive: true, ownerRoom: 'old-living', familyARoom: 'old-living', familyBRoom: 'old-kitchen',
  neighborRoom: null, childRoom: null, relativeRoom: null,
  doorOpen: true, windowOpen: true, balconyOpen: true, oldDoorOpen: true,
  carLocation: 'box-old', potLow: false, bowlsUsual: true, sheetFolded: false,
  furnitureMoved: false, coatReady: true, boxOpen: false,
};
const HOME = {
  ownerAlive: true, ownerRoom: 'NR', familyARoom: null, familyBRoom: null,
  neighborRoom: null, childRoom: null, relativeRoom: null,
  doorOpen: true, windowOpen: false, bedroomOpen: true, bathOpen: true,
  carLocation: 'shelf-home', cupLocation: 'office', chairAdded: false,
  chairNearWindow: false, cupNearer: false, blanketFolded: false,
  boxOpen: false, coatReady: true, neighborFamiliar: false,
};
const FAMILIAR = { ...HOME, cupLocation: 'home-table', chairAdded: true, neighborFamiliar: true };
const FINAL = {
  ...FAMILIAR, ownerAlive: false, ownerRoom: null, chairNearWindow: true,
  relativeRoom: 'NR', neighborRoom: 'NR', childRoom: 'NR',
  blanketFolded: true, booksSorted: true, windowOpen: true,
  carLocation: 'box-final', boxOpen: true, sortingReady: true,
};

export const STAGES = [
  {
    id: '5-00', act: 0, title: '昨夜留下的杯子', time: '探访第1日 · 夜深', region: 'rental', room: 'room',
    initial: { ...RENTAL, doorOpen: false, lights: true, cupsInverted: true, ownerRoom: null },
    events: [event('last-night', 'room', 'table', [
      narration('三只杯子倒扣在干布上，杯底还留着一点水光。'),
      narration('方凳昨晚已经送回去了。半拉的帘子垂在窗前，屋里的人睡着了。'),
      narration('夜风轻轻碰着窗缝。你仍在刚才落下的地方。'),
    ])],
    next: rest('5-01', '在原处歇到早餐前'),
  },
  {
    id: '5-01', act: 0, title: '次晨与借凳', time: '探访第2日 · 早餐前', region: 'rental', room: 'room',
    initial: { ...RENTAL, doorOpen: false, lights: false, windowOpen: true, cupsInverted: true, ownerRoom: 'kitchen', guestsAway: false },
    events: [
      event('morning-door', 'hall', 'coat', [
        narration('锅里开始冒出小泡。主人把火收小，擦干手，打开门。', { effects: { doorOpen: true, ownerRoom: 'hall' } }),
        narration('拖鞋声经过三楼平台，停在隔壁门前。'),
        speech('主人', '凳子再借我用一顿早饭。'),
        speech('邻门的人', '拿去吧。粥煮好了？'),
        speech('主人', '还得一会儿。'),
      ], {}, 'door'),
      event('stool-crosses', 'landing', 'lintel', [
        narration('方凳被抱起来。主人在门前换一次手，先让凳脚过去，再侧身进门。', { effects: { stoolBorrowed: true, stoolReturned: false, ownerRoom: 'hall' } }),
        narration('四条凳腿经过门槛，沿通道送进起居间。'),
      ], {}, 'steps'),
      event('three-places', 'room', 'table', [
        narration('凳面擦过一遍，放到桌子东边。西边的折椅也展开了。', { effects: { foldChairOpen: true, ownerRoom: 'room' } }),
        narration('三只杯子从干布上翻正。主人将它们逐一放到座位近侧，桌子中间空出来。', { effects: { cupsInverted: false, threePlaces: true }, memory: memory('borrowed-again') }),
        narration('锅还在厨房。窗前的光先落到了杯沿上。'),
      ], { breakfastReady: true }, 'cup'),
    ],
    next: rest('5-02', '在这里等家人来吃早餐'),
  },
  {
    id: '5-02', act: 0, title: '等粥稍凉', time: '探访第2日 · 早饭', region: 'rental', room: 'room',
    initial: { ...RENTAL, doorOpen: true, windowOpen: true, stoolBorrowed: true, stoolReturned: false, foldChairOpen: true, breakfastReady: true, threePlaces: true, guestsAway: false },
    events: [
      event('guests-at-door', 'hall', 'coat', [
        narration('门外响起熟悉的脚步。家人从旅店过来，一人提着一小袋水果。', { effects: { familyARoom: 'hall', familyBRoom: 'hall', ownerRoom: 'hall' } }),
        speech('家人', '路口那家开门了，顺便买了一点。'),
        narration('袋子先接到手里。三个人沿通道进屋，椅子挪开一小段。', { effects: { familyARoom: 'room', familyBRoom: 'room', ownerRoom: 'kitchen' } }),
      ], {}, 'steps'),
      event('bowls-arrive', 'room', 'table', [
        narration('粥碗从厨房分次端来。最后一只放稳，主人把小碟往中间推了推。', { effects: { ownerRoom: 'room', guestsSeated: true, porridgeServed: true } }),
        speech('主人', '今天坐车到河西那边，路上要转一次。'),
        narration('手机拿起来，屏幕上亮着一条路线。家人先把勺子递过来。'),
        speech('家人', '先吃吧，来得及。', { memory: memory('porridge', 'heard') }),
        narration('手机扣回桌上。主人拉近椅子，坐了下来。', { effects: { phoneDown: true }, memory: memory('porridge') }),
      ], {}, 'cup'),
      event('breakfast-quiet', 'room', 'table', [
        narration('勺子碰过碗沿。粥上的热气一点点变薄，帘影移到一只手的近旁。', { minimum: 6 }),
        speech('家人', '这个咸菜还行。'),
        speech('主人', '楼下买的。你们要是喜欢，明天带一点。'),
        narration('有人把小碟转过来。三只杯子之间，还留着一段明亮的桌面。', { minimum: 6 }),
        narration('这一天慢慢过去。第二晚仍住在原来的旅店，回程的票是次日上午。'),
      ], {}, 'cup'),
    ],
    next: {
      id: '5-03', kind: 'travel', label: '歇到次晨，随衣角送他们一程',
      target: { room: 'room', id: 'coat' }, stay: true, stayLabel: '留在原处，等主人送行回来',
      segments: [
        segment('farewell-morning', '探访第3日 · 旅店门口', '衣料在夜里托住你。次晨主人穿上外套，到旅店门口接过旧箱子。', { ownerRoom: null, familyARoom: null, familyBRoom: null }),
        segment('hotel-threshold', '旅店门槛', '拉杆收下一节。主人托起箱底，让两只轮子一起越过门槛。'),
        segment('station', '公共进站区域', '家人把小袋接过去。「到了跟我说。」「好，你回去吧。」人群沿着栏杆慢慢向前。'),
        segment('farewell-return', '回来的街道', '外套的袖口松下来，手里只剩一只折起的空袋。主人在路口等灯，再走回住处。'),
        segment('rental-door', '原住处门前', '钥匙转开门，外套挂回原来的衣钩。主人把空袋铺平，叠好。', { ownerRoom: 'room', guestsAway: true, guestsSeated: false }),
      ],
    },
  },
  {
    id: '5-03', act: 0, title: '送行后的屋子', time: '探访第3日 · 午后', region: 'rental', room: 'room',
    initial: { ...RENTAL, windowOpen: true, stoolBorrowed: true, stoolReturned: false, foldChairOpen: true },
    events: [
      event('put-back', 'room', 'table', [
        narration('主人已经送行回来。用过的碗洗净，三只杯子各自回到日常的位置。'),
        narration('折椅合起靠到墙边。方凳沿门路送回隔壁，主人空着手回来。', { effects: { foldChairOpen: false, stoolBorrowed: false, stoolReturned: true } }),
        narration('桌边又留下原来的椅子。干布上的潮圈渐渐浅了。'),
      ], {}, 'cloth'),
      event('arrived-call', 'room', 'table', [
        narration('傍晚，手机亮了一下。主人擦着手接起来。'),
        speech('电话那边', '进门了。箱子也放好了。', { memory: memory('safe-arrival', 'heard') }),
        speech('主人', '那就好。先歇会儿，再弄饭。'),
        narration('电话放下。主人给自己盛了一碗，坐在昨天坐过的位置。'),
      ], {}, 'cup'),
    ],
    next: rest('5-04', '在原处，歇到后来的一次返乡'),
  },
  {
    id: '5-04', act: 1, title: '后来的一次返乡', time: '多年后 · 春末', region: 'rental', room: 'room',
    initial: { ...RENTAL, coatReady: true, returnBagReady: true },
    events: [event('homeward-bag', 'room', 'coat', [
      narration('几本书换了位置，桌角的胶带也换过。主人把叠好的衣服压进箱子，手背上已经有了细纹。'),
      narration('家里的电话仍存在常用号码里。这次说起楼下的台阶，说起提锅时不太好使力的手。'),
      speech('主人', '我回去待几天。东西先别搬，等我到了再说。'),
      narration('箱扣合拢，外套放到近处。门敞着，衣料的折边安稳地等了一会儿。'),
    ], { coatReady: true }, 'cloth')],
    next: {
      id: '5-05', kind: 'travel', label: '随衣角，回童年的家', target: { room: 'room', id: 'coat' },
      segments: [
        segment('homeward-stairs', '住宅楼与街口', '外套被取下。主人提起箱子，经过房门与楼梯，在街口等到去车站的车。'),
        segment('homeward-platform', '铁路站台', '车厢门边有人让开一小段。箱子先推上去，衣袖再扶住冷凉的栏杆。'),
        segment('homeward-day', '白天的列车', '窗外的楼群退后，田地接起来。外套搭在膝上，缝线间仍是原来的折痕。'),
        segment('homeward-night', '夜里的列车', '灯收暗了。车轮一节节响过，衣料内侧避着穿堂的风，托住你睡去。'),
        segment('homeward-morning', '次日 · 家乡街巷', '将近一昼夜以后，箱轮换到熟悉的街面。有人从门里迎出来，先接过手边的小袋。'),
        segment('old-home-door', '童年家门口', '门向里打开。外套放到旧衣钩上，主人提袋经过门套，肩膀已高过那些浅浅的铅笔线。', { ownerRoom: 'old-hall' }),
      ],
    },
  },
  {
    id: '5-05', act: 1, title: '门边与厨房', time: '返乡这天 · 午后', region: 'old', room: 'old-hall',
    initial: { ...OLD, ownerRoom: 'old-hall' },
    events: [
      event('door-marks', 'old-hall', 'lintel', [
        narration('门套上仍有几道身高线。最高的一道已经淡了，铅笔在旧漆上留下细小的断处。', { memory: memory('door-marks') }),
        speech('家人', '先放下，水给你倒好了。'),
        narration('袋子放在客厅饭桌旁。水杯的把手转向惯用的那一侧。', { effects: { ownerRoom: 'old-living', familyARoom: 'old-living' } }),
      ], {}, 'cup'),
      event('heavy-pot', 'old-kitchen', 'fridge', [
        narration('饭后，主人站到厨房冰箱旁，抬手取下放在顶上的重锅。', { effects: { ownerRoom: 'old-kitchen', familyARoom: 'old-living', familyBRoom: 'old-kitchen' } }),
        narration('锅先放到清出的干燥台面，锅盖靠稳。手掌向下试了试台下柜的高度。'),
        speech('主人', '放下面吧，拿的时候省点力气。'),
        narration('家人先退到通口，让主人开柜、转身，再走近把几只碗接出来。', { effects: { potLow: true } }),
      ], {}, 'cup'),
      event('usual-bowls', 'old-kitchen', 'cup', [
        narration('一只手照旧伸向原来的格子，停在了半空。'),
        speech('家人', '这个留在这儿，我拿惯了。', { memory: memory('usual-place', 'heard') }),
        speech('主人', '那就放这儿。'),
        narration('几只常用碗回到顺手的位置。两人取放一遍，重锅留在低处，柜门轻轻合拢。', { effects: { potLow: true, bowlsUsual: true } }),
        narration('家人又擦了一下原来放锅的地方，抹布沿冰箱边折起来。'),
      ], {}, 'cup'),
    ],
    next: rest('5-06', '在原处，等到傍晚收床单'),
  },
  {
    id: '5-06', act: 1, title: '两个人叠床单', time: '同日 · 傍晚', region: 'old', room: 'old-balcony',
    initial: { ...OLD, potLow: true, ownerRoom: 'old-living', familyARoom: 'old-balcony', familyBRoom: 'old-kitchen' },
    events: [
      event('sheet-at-door', 'old-balcony', 'sheet', [
        narration('床单晒干了。阳台里的人取下衣夹，客厅里的人接住垂下来的一角。'),
        speech('家人', '这一头，拿住。'),
        narration('白布先纵向合拢，窄窄地经过只开了一侧的移门。剩下的衣夹收进篮里。', { effects: { sheetPhase: 'narrow' } }),
        narration('阳台里的人托住布面，退回客厅。树冠和对面楼墙从白布后露出来。', { effects: { familyARoom: 'old-living', sheetPhase: 'living' } }),
      ], {}, 'cloth'),
      event('sheet-fold', 'old-living', 'table', [
        narration('两人各持一端。布面鼓起一点，手便停住，等那阵风过去。', { minimum: 4 }),
        speech('主人', '这样齐了？'),
        speech('家人', '你那边再过来一点。'),
        narration('边角对齐，软布合拢。两只手向中间靠近，再接稳同一叠床单。', { effects: { sheetFolded: true, sheetPhase: 'folded' }, memory: memory('sheet-corners') }),
        narration('床单搭到椅背上。衣夹回到篮里，屋里多了一点晒过棉布的气味。'),
      ], {}, 'cloth'),
      event('stay-old-home', 'old-hall', 'coat', [
        narration('几天以后，主人准备返城。外套从衣钩上取下，衣角擦过敞开的门边。'),
        narration('近处的气流把你留在旧屋这一侧。门框、墙缝和窗沿都还在。'),
        speech('家人', '到那边说一声。'),
        narration('主人独自下了楼。屋里的人继续收衣服，商量附近有电梯的住处。', { effects: { ownerRoom: null } }),
      ], { keepDustOldHome: true }, 'steps'),
    ],
    next: rest('5-07', '留在旧屋，歇到准备搬家的那年'),
  },
  {
    id: '5-07', act: 2, title: '衣柜下层的盒子', time: '再过数年 · 初秋', region: 'old', room: 'old-bedroom',
    initial: { ...OLD, potLow: true, sheetFolded: true, packing: true, ownerRoom: 'old-bedroom', familyARoom: 'old-bedroom', familyBRoom: 'old-living' },
    events: [event('open-old-box', 'old-bedroom', 'box', [
      narration('醒来时，床脚已有几只纸箱。主人回来帮忙，床面一边放衣服，一边放旧课本。'),
      speech('家人', '常用的先过去。锅和杯子留到最后。'),
      narration('衣柜下层的小盒被拉出来。旧纸包着一辆木车，车头圆圆的，边缘已经磨亮。', { effects: { oldBoxOpen: true }, memory: memory('old-box') }),
      narration('主人把它托出来，指腹从深一点的轴缝旁擦过。'),
      speech('主人', '这个还留着。'),
      speech('家人', '一直在这里。'),
      narration('空纸摊在盒旁，木车放到清出的地面。门口仍留着可走过去的空处。', { effects: { carLocation: 'floor-old' } }),
    ], {}, 'box')],
    next: rest('5-08', '落稳，看看木车还能怎样走'),
  },
  {
    id: '5-08', act: 2, title: '两双手修轴', time: '同日 · 午后', region: 'old', room: 'old-bedroom',
    initial: { ...OLD, packing: true, potLow: true, carLocation: 'floor-old', oldBoxOpen: true, ownerRoom: 'old-bedroom', familyARoom: 'old-bedroom', familyBRoom: 'old-living' },
    events: [
      event('old-car-roll', 'old-bedroom', 'car', [
        narration('主人蹲下来，把木车沿地板轻轻一推。轮子响过几下，慢慢偏到一边。'),
        speech('家人', '这边轮子大一点。那时候工具不齐。', { memory: memory('two-hands', 'heard') }),
        narration('做车的人在旁边坐下。主人翻过车身，两只旧木轮在手里又转了一下。', { effects: { carLocation: 'hands-old' } }),
      ], {}, 'wood'),
      event('two-hands-repair', 'old-bedroom', 'car', [
        narration('一人扶住车身，一人将略松的轴端压回。短木销旁的小楔被推紧一点。', { minimum: 3, memory: memory('two-hands') }),
        narration('手指拨过轮缘。木轮转动，停下，再被拨了一次。'),
        speech('主人', '还行。'),
        speech('家人', '别压太紧，轮子要能走。'),
        narration('车身落回地面。这回晃动少了一点，行进时仍稍稍偏向一侧。', { effects: { carRepaired: true, carLocation: 'floor-old' } }),
      ], {}, 'wood'),
      event('wrap-old-car', 'old-bedroom', 'box', [
        narration('一件洗软的旧衣铺开，木车放进中间。布角绕过车轮，轻轻包住。', { effects: { carLocation: 'wrapped' } }),
        speech('家人', '你带过去吧。'),
        narration('主人把布包放在个人行李上层。旁边的空处仍留给最后要收的衣服。', { effects: { carLocation: 'luggage', carWrapped: true } }),
      ], {}, 'cloth'),
    ],
    next: rest('5-09', '在旧屋里，再看一会儿'),
  },
  {
    id: '5-09', act: 2, title: '家具后面的浅墙', time: '搬家这天 · 最后检查', region: 'old', room: 'old-bedroom',
    initial: { ...OLD, packing: true, potLow: true, carLocation: 'luggage', carRepaired: true, carWrapped: true, ownerRoom: 'old-bedroom', familyARoom: 'old-living', familyBRoom: 'old-kitchen' },
    events: [
      event('furniture-lift', 'old-bedroom', 'table', [
        narration('空下来的桌柜先被抬起。地板上露出四处浅印，墙面有一块比周围更淡。'),
        narration('搬动前，手沿家具边缘擦过去。你所在的近处仍有门框和墙缝可以落回。', { effects: { furnitureMoved: true } }),
        narration('旧屋忽然显得宽了一点。原来遮住的那段踢脚线，一直延伸到门边。', { memory: memory('pale-wall') }),
      ], {}, 'wood'),
      event('last-old-check', 'old-kitchen', 'window', [
        narration('常用锅和水杯最后装箱。水龙头关紧，插头拔下，窗扣合上。', { effects: { kitchenPacked: true } }),
        narration('主人逐屋走过，手掌在门把上停了一下。楼下的人等着，箱子已经码好。', { effects: { ownerRoom: 'old-hall', familyARoom: null, familyBRoom: null } }),
        narration('出门的衣料与包车的旧衣放在敞开通路近旁。门还开着，等你选一处承托。'),
      ], { oldDoorOpen: true, doorOpen: true, coatReady: true }, 'window'),
    ],
    next: {
      id: '5-10', kind: 'travel', label: '随衣料或布包，离开旧屋', target: { room: 'old-hall', id: 'coat' },
      targets: [{ room: 'old-hall', id: 'coat' }, { room: 'old-bedroom', id: 'box' }],
      segments: [
        segment('old-lock', '旧家门口', '选好的承托被托起，经过敞开的门。最后一个人回身看过屋内，才将门带上，慢慢转动钥匙。', { oldDoorOpen: false, doorOpen: false }),
        segment('old-stairs', '旧楼楼梯', '转角处先放稳箱子。两只手换好位置，再托起同一件行李往下走。'),
        segment('moving-van', '附近的街道', '箱子在车内靠稳。几条熟悉的街过去，新楼的门厅出现在近处。'),
        segment('elder-elevator', '新楼电梯', '电梯门打开，搬来的物件一件件进入。数字亮起，轻轻一顿，门在另一层打开。', { doorOpen: true }),
        segment('elder-arrival', '长辈新居', '入户门打开。手边的衣料与行李先放稳，水杯从箱里取出来，落到桌上。', { carLocation: 'luggage' }),
      ],
    },
  },
  {
    id: '5-10', act: 2, title: '电梯停下的地方', time: '长辈新居 · 傍晚', region: 'elders', room: 'elder-entry',
    initial: { ...OLD, oldDoorOpen: false, ownerRoom: 'elder-room', familyARoom: 'elder-room', familyBRoom: 'elder-room', carLocation: 'luggage', furnitureMoved: true },
    events: [event('elder-new-room', 'elder-room', 'table', [
      narration('水杯放到桌边，锅先收到伸手够得到的柜层。有人试着按亮厨房的灯。'),
      speech('家人', '买菜回来，这回不用在楼梯口歇了。'),
      narration('门外又响了一声，电梯停在这一层。家人转头听了一下，继续把抹布拧干。', { memory: memory('elevator') }),
      narration('主人的个人行李靠在近处。木车仍包在那件旧衣里，放在最上层。'),
      speech('主人', '明天我走。你们缺什么，再慢慢添。'),
      narration('外套在入口边放稳。新家的门口，已有鞋子一双双摆好。'),
    ], { coatReady: true }, 'cup')],
    next: {
      id: '5-11', kind: 'travel', label: '带着木车，沿铁路返城', target: { room: 'elder-entry', id: 'coat' },
      targets: [{ room: 'elder-entry', id: 'coat' }, { room: 'elder-room', id: 'box' }],
      segments: [
        segment('elder-leaving', '长辈新居门口', '行李提起，木车布包仍在上层。家人将门扶住，让箱子平平地过去。'),
        segment('return-station', '返城站台', '衣袖扶过站台栏杆。车门打开，主人把箱子放到座位近旁。'),
        segment('return-night', '返城列车 · 夜里', '窗上映着昏暗的车内。旧衣包住木车，外套的折缝遮着过道风。车轮声带你睡过夜里。'),
        segment('return-day', '次日 · 工作城市', '近一昼夜以后，站外又是这座城市。主人提起箱子，经过车站、街道和住惯的楼梯。'),
        segment('return-rental', '原住处', '门打开，行李落稳。外套放回近处，拉链沿着箱角一点点拉开。', { ownerRoom: 'room', carLocation: 'luggage' }),
      ],
    },
  },
  {
    id: '5-11', act: 2, title: '木车有了新的位置', time: '返城后 · 午后', region: 'rental', room: 'room',
    initial: { ...RENTAL, carLocation: 'luggage', carRepaired: true, carWrapped: true },
    events: [event('car-rental-shelf', 'room', 'car', [
      narration('箱子敞开。主人从最上层取出布包，一角一角解开旧衣。'),
      narration('木车放到书架上，车头朝着房间。主人退开一点，又把一只轮子摆正。', { effects: { carLocation: 'shelf-rental', carWrapped: false }, memory: memory('car-on-shelf') }),
      narration('包车的衣服叠好，收进衣柜。空箱子推回床边，书架上多了一小段旧木色。'),
      narration('窗外有人收衣服。主人回到桌前，拿起已经凉下来的水杯。'),
    ], {}, 'wood')],
    next: rest('5-12-prep', '在这里，歇到后来的一次搬家'),
  },
  {
    id: '5-12-prep', sceneId: '5-12', act: 3, title: '后来的一次搬家', time: '又过几年 · 搬家清晨', region: 'rental', room: 'room',
    initial: { ...RENTAL, carLocation: 'shelf-rental', movingAgain: true, coatReady: true },
    events: [event('later-move-pack', 'room', 'box', [
      narration('书架上的书已经换过几轮。纸箱又在地上排开，这次每一只都写了要放的地方。'),
      narration('木车被取下，仍用那件旧衣包住，放进主人随身带的箱子。', { effects: { carLocation: 'luggage', carWrapped: true } }),
      narration('早饭桌约好了送到新住处。常用书、衣服和小锅，各自留在最后要取的那几只箱里。'),
      narration('主人将外套放在近处，擦过空出来的架面，再把门打开。'),
    ], {}, 'box')],
    next: {
      id: '5-12', kind: 'travel', label: '随搬家的衣料，去后来的家', target: { room: 'room', id: 'coat' },
      targets: [{ room: 'room', id: 'coat' }, { room: 'room', id: 'box' }],
      segments: [
        segment('later-old-door', '原住处门口', '衣料和随身箱子被取起。主人走过用惯的门槛，关好门，沿楼梯下去。'),
        segment('later-moving', '搬家路上', '箱子在车内放稳。街边的树影滑过衣料，一阵刹车以后，搬运的人从车外接住箱角。'),
        segment('later-elevator', '新住处电梯', '电梯门开着，行李先靠到里面。二楼到了，主人扶住门，等最后一只箱子过去。'),
        segment('later-new-door', '新住处入户段', '钥匙转开。箱子放在门扇经过的范围以外，衣料也在近处落稳。屋里有一整段南向的天光。', { ownerRoom: 'NH' }),
      ],
    },
  },
  {
    id: '5-12', act: 3, title: '在这里安顿下来', time: '新住处 · 搬入这天', region: 'home', room: 'NH',
    initial: { ...HOME, ownerRoom: 'NH', carLocation: 'luggage', carWrapped: true, movingAgain: true },
    events: [
      event('new-breakfast-table', 'NR', 'table', [
        narration('早饭桌先落到起居间西侧。椅子摆好，东侧通往南窗的空带留出来。', { effects: { ownerRoom: 'NR', breakfastTableAdded: true } }),
        narration('几只箱子依次拆开。常用书进书架，小锅进厨房，床单在另一间屋里铺平。'),
      ], {}, 'wood'),
      event('new-car-shelf', 'NR', 'car', [
        narration('主人解开旧衣，把木车放到书架中层。车轮抵住架面，安稳地停住。', { effects: { carLocation: 'shelf-home', carWrapped: false }, memory: memory('car-on-shelf') }),
        narration('包车的衣服叠进卧室的抽屉。空箱子逐渐合拢，南窗前只留下新添的桌椅。'),
        narration('主人走到窗边，将帘角理顺。院里的树冠刚好经过二楼视线的边缘。', { effects: { windowOpen: true } }),
      ], { movingAgain: false }, 'window'),
    ],
    next: rest('5-13-prep', '在这间家里，歇过后来的年月'),
  },
  {
    id: '5-13-prep', sceneId: '5-13', act: 3, title: '最后一次带着工作杯出门', time: '住熟后的年份 · 交接日清晨', region: 'home', room: 'NR',
    initial: { ...HOME, cupLocation: 'work-bag', breakfastTableAdded: true, ownerRoom: 'NK' },
    events: [event('retirement-leaving', 'NR', 'coat', [
      narration('家里已经住熟。窗边的书换了几次，早饭桌上有一道擦不尽的浅痕。'),
      narration('工作杯擦干，装进常用的布袋。主人检查一遍材料，将袋口折好。', { effects: { ownerRoom: 'NR' } }),
      speech('主人', '今天把这些交完。'),
      narration('外套放在门旁。主人把鞋穿好，手在袋口摸到杯柄，轻轻扶了一下。'),
    ], {}, 'cloth')],
    next: {
      id: '5-13', kind: 'travel', label: '随衣角，去做最后的交接', target: { room: 'NR', id: 'coat' },
      segments: [
        segment('last-work-door', '住宅门厅', '主人穿上外套，提袋经过入户门。电梯降到一楼，院门外已经有人在买早点。'),
        segment('last-work-route', '通勤路上', '车窗旁的栏杆有一点凉。熟悉的几站过去，衣袖在转弯处轻轻压住折缝。'),
        segment('last-work-hall', '办公走廊', '脚步经过靠窗的走廊。有人从门内抬头招呼，主人把布袋放到工位旁。', { ownerRoom: 'office', cupLocation: 'office' }),
      ],
    },
  },
  {
    id: '5-13', act: 3, title: '写过批注的一页', time: '交接日 · 上午', region: 'office', room: 'office',
    initial: { ...HOME, ownerRoom: 'office', cupLocation: 'office', handoverDone: false },
    events: [
      event('work-page', 'office', 'book', [
        narration('同事坐到桌侧，翻到做过批注的一页。指尖在问题附近停住。'),
        speech('同事', '这一处，当时为什么留着？'),
        narration('主人把纸页转近一点，找到边上较早的记录。', { memory: memory('work-page') }),
        speech('主人', '前面试过一次，结果记在这里。你以后接着看，省得再绕一遍。', { memory: memory('work-page', 'heard') }),
        narration('两只手都够得到那一页纸。同事看完，将它放回交接的一摞。', { effects: { handoverDone: true } }),
      ], {}, 'paper'),
      event('work-cup-pack', 'office', 'cup', [
        narration('杯子里剩下的水倒掉，杯沿擦干。主人把它装进布袋，再把几张个人记录收好。', { effects: { cupLocation: 'work-bag' } }),
        speech('同事', '有空回来坐坐。'),
        speech('主人', '好。你们忙。'),
        narration('椅子收进桌下。主人拿起外套，手在工位边沿停了一会儿，提袋起身。'),
      ], { coatReady: true }, 'chair'),
    ],
    next: {
      id: '5-14', kind: 'travel', label: '随衣角，把杯子带回家', target: { room: 'office', id: 'coat' },
      segments: [
        segment('work-goodbye', '办公门口', '材料留在桌上。布袋从门边经过，同事抬起手，主人也举了一下手。'),
        segment('work-home-route', '回家的路', '仍是那几站路。衣料随身体换一次方向，杯子在袋里轻轻碰到折好的纸。'),
        segment('work-home-door', '家里入户段', '门打开，主人把袋子放稳，再脱下外套。屋里的光已经移到了桌子另一侧。', { ownerRoom: 'NH' }),
      ],
    },
  },
  {
    id: '5-14', act: 3, title: '杯子带回家', time: '交接日 · 午后', region: 'home', room: 'NH',
    initial: { ...HOME, ownerRoom: 'NH', cupLocation: 'work-bag', handoverDone: true },
    events: [
      event('cup-wash-home', 'NK', 'cup', [
        narration('杯子从布袋里取出来，主人沿入户通道走进厨房。', { effects: { ownerRoom: 'NK', cupLocation: 'home-kitchen' } }),
        narration('水从杯口流过。杯底擦干，手指又抹去把手里的一点水。'),
      ], {}, 'water'),
      event('cup-table-home', 'NR', 'table', [
        narration('主人将它放到早饭桌边。原来每天带出门的杯子，这次留在家里。', { effects: { ownerRoom: 'NR', cupLocation: 'home-table' }, memory: memory('cup-home') }),
        narration('几张个人记录折好，收入抽屉。布袋抖平，也叠了起来。'),
      ], {}, 'cup'),
      event('clothes-for-morning', 'NP', 'table', [
        narration('傍晚，主人把明天要穿的衣服放到床头小柜上。闹钟还按着原来的时间。', { effects: { ownerRoom: 'NP', clothesBedside: true } }),
      ], {}, 'cloth'),
    ],
    next: rest('5-15', '在原处，等到不用赶路的清晨'),
  },
  {
    id: '5-15', act: 3, title: '今天可以慢一点', time: '退休后的次晨', region: 'home', room: 'NP',
    initial: { ...HOME, ownerRoom: 'NP', cupLocation: 'home-table', clothesBedside: true, handoverDone: true },
    events: [
      event('slow-awakening', 'NP', 'cup', [
        narration('闹钟照旧响起来。主人坐起，伸手拿床头小柜上叠好的衣服。'),
        narration('手在布面上停住。人坐了一会儿，又靠回枕头。', { minimum: 4, memory: memory('slow-morning') }),
        narration('窗外有人推着车经过。车轮的轻响远了，主人伸手关掉闹钟。', { effects: { alarmOff: true } }),
      ], {}, 'cloth'),
      event('slow-breakfast', 'NR', 'table', [
        narration('后来，拖鞋经过卧室门、起居间和入户通道。厨房里响起水声，南窗也打开了。', { effects: { ownerRoom: 'NK', windowOpen: true } }),
        narration('早饭端上桌。主人坐下，喝一口，放下碗，看了看窗外。', { effects: { ownerRoom: 'NR', breakfastReady: true } }),
        narration('工作杯就在近手的地方。今天没有要赶的那一班车。', { minimum: 5 }),
      ], {}, 'cup'),
      event('neighbor-knock', 'NH', 'lintel', [
        narration('门外响起两声敲门，隔一下，又轻轻一声。', { effects: { neighborRoom: 'NE' }, memory: memory('familiar-knock', 'heard') }),
        speech('邻居', '菜多买了一把，给你放点。'),
        narration('主人先将锅关好，才去开门。袋子放在入户窄凳上，来客跟着走到桌边。', { effects: { neighborRoom: 'NR', ownerRoom: 'NR', doorOpen: true } }),
        speech('邻居', '我家那个柜门又歪了。你有空帮我看看？'),
        speech('主人', '有。等我把这一口吃完。'),
      ], {}, 'door'),
    ],
    next: rest('5-16', '落稳，等这一口饭慢慢吃完'),
  },
  {
    id: '5-16', act: 3, title: '柜门合拢以后', time: '同日 · 上午及后来的几次来往', region: 'home', room: 'NR',
    initial: { ...HOME, cupLocation: 'home-table', ownerRoom: 'NR', neighborRoom: 'NR', neighborFamiliar: true, windowOpen: true },
    events: [
      event('neighbor-walk', 'NE', 'coat', [
        narration('最后一口饭吃完，碗放好。主人取出浅工具盒，外套在入户边放了一会儿。'),
        narration('两人经过公共门厅，邻居在自家门前停住。柜子就在入口旁。', { effects: { ownerRoom: 'neighbor', neighborRoom: 'neighbor' } }),
      ], {}, 'steps'),
      event('neighbor-hinge', 'neighbor', 'table', [
        narration('邻居扶住门板，主人调整铰链。一只螺钉慢慢拧进原来的孔里。'),
        speech('主人', '你松手，我试一下。'),
        narration('柜门合上，缝隙齐了。再打开一次，又合拢，工具才收回浅盒。', { effects: { cabinetFixed: true } }),
        speech('邻居', '这样就好了。进来喝口水？'),
        speech('主人', '下回吧，桌上还没收。'),
      ], {}, 'wood'),
      event('neighbor-return', 'NR', 'table', [
        narration('脚步沿原路回来。工具盒放回日常的位置，邻居留下的菜送进厨房。', { effects: { ownerRoom: 'NR', neighborRoom: null } }),
        narration('后来几次醒来，门前总能听见同样的敲门节奏。有时带一把菜，有时带一小碟刚做好的东西。'),
        narration('一把扶手椅和一张小几从门口搬进来，沿空出的通路来到窗边。主人扶着椅背，把它摆正。', { effects: { chairAdded: true, neighborFamiliar: true } }),
        narration('原来的餐椅留着。来客坐下时，桌边仍有一个位置。'),
      ], {}, 'chair'),
    ],
    next: rest('5-17', '在这间熟悉的家里，再歇过一些年月'),
  },
  {
    id: '5-17', act: 4, title: '夏日下午的来客', time: '多年后 · 夏日午后', region: 'home', room: 'NR',
    initial: { ...FAMILIAR, ownerRoom: 'NR', elderSeated: true, summer: true },
    events: [
      event('old-chair', 'NR', 'chair', [
        narration('扶手常被碰到的地方磨亮了。老人坐稳，双脚落地，书放在膝上。'),
        narration('左侧小几上，水杯、眼镜各占着一小块位置。窗外树影缓缓移过地板。'),
      ]),
      event('neighbor-child', 'NH', 'lintel', [
        narration('熟悉的敲门声又响起来。这次门边还站着一个孩子。', { effects: { neighborRoom: 'NH', childRoom: 'NH' } }),
        speech('邻居', '今天过来坐会儿。'),
        narration('袋子先放稳，餐椅拉开。孩子跟着成人进屋，目光停在书架中层。', { effects: { neighborRoom: 'NR', childRoom: 'NR' } }),
        speech('孩子', '那个能玩吗？'),
        narration('近处成人取下木车，递到老人手中。老人把书放到小几，膝上铺了一块软布。', { effects: { carLocation: 'lap', bookOnTable: true, lapCloth: true } }),
      ], {}, 'steps'),
    ],
    next: rest('5-18', '在近处落稳，看看轮轴'),
  },
  {
    id: '5-18', act: 4, title: '膝头的旧木车', time: '同一午后 · 修轮轴', region: 'home', room: 'NR',
    initial: { ...FAMILIAR, elderSeated: true, neighborRoom: 'NR', childRoom: 'NR', carLocation: 'lap', lapCloth: true, bookOnTable: true },
    events: [event('lap-repair', 'NR', 'car', [
      narration('木车放在膝头的软布上。老人扶住车身，拨了一下轮子。'),
      narration('工具递过来，放到左侧小几的近边。手指摸到松动的轴端，缓缓压回一点。'),
      speech('老人', '这边扶一下。'),
      narration('孩子的小手先碰到布，挪近一点，才扶住车头。老人再拨一次木轮。', { memory: memory('wheel-turns') }),
      narration('轮子轻轻转动。老人停一会儿，把工具逐件收回盒里，盖好。', { effects: { lateCarRepaired: true, toolsClosed: true } }),
      speech('老人', '好了，试试。'),
    ], {}, 'wood')],
    next: rest('5-19', '落稳，看孩子接过木车'),
  },
  {
    id: '5-19', act: 4, title: '换个方向试试', time: '同一午后 · 木轮经过', region: 'home', room: 'NR',
    initial: { ...FAMILIAR, elderSeated: true, neighborRoom: 'NR', childRoom: 'NR', carLocation: 'lap', lateCarRepaired: true, lapCloth: true },
    events: [
      event('car-handoff', 'NR', 'car', [
        narration('孩子来到老人左膝旁，站稳，伸出两只手。木车接好了，老人的手才松开。', { effects: { carLocation: 'child', childPose: 'left-knee' } }),
        narration('孩子抱着车走到地板空处，蹲下来，顺着一道接缝放好。', { effects: { carLocation: 'floor-home', childPose: 'floor' } }),
      ], {}, 'wood'),
      event('car-first-push', 'NR', 'car', [
        narration('木轮轻轻一响。车往前走，慢慢偏到了接缝旁边。', { effects: { carRolling: true } }),
        speech('孩子', '它总往这边。'),
        speech('老人', '换个方向试试。'),
        narration('孩子捡回木车，将车头转过来，认真摆了一次。', { effects: { carRolling: false } }),
      ], {}, 'wood'),
      event('car-second-push', 'NR', 'car', [
        narration('第二次，木车又从近处走来。老人收回一只脚，让出前面的小段地板。', { effects: { footDrawn: true, carRolling: true }, minimum: 4 }),
        narration('轮子经过时，近处的尘埃在光里浮起。孩子伸出手，合拢，又摊开。', { effects: { childPose: 'reaching', carRolling: false }, memory: memory('small-hand'), minimum: 4 }),
        narration('手心里空空的。孩子低下头，重新捧起停在脚边的木车。', { effects: { carLocation: 'child' } }),
      ], {}, 'wood'),
      event('clothing-edge', 'NR', 'chair', [
        narration('孩子抱车回到老人左膝旁。老人小幅前倾，伸手拢好滑下来的衣角。', { effects: { childPose: 'left-knee', clothingAdjusted: true } }),
        speech('老人', '别绊着。'),
        narration('手回到扶手上。孩子转过身，再去找地板上的那条接缝。'),
      ], {}, 'cloth'),
    ],
    next: rest('5-20', '留在这里，看看这个午后'),
  },
  {
    id: '5-20', act: 4, title: '午后还长', time: '同一午后 · 风很轻', region: 'home', room: 'NR',
    initial: { ...FAMILIAR, elderSeated: true, neighborRoom: 'NR', childRoom: 'NR', carLocation: 'floor-home', childPose: 'floor', lateCarRepaired: true, lapCloth: true },
    events: [
      event('afternoon-quiet', 'NR', 'car', [
        narration('孩子把木车推出去，走过去捡起，再慢慢摆好。', { minimum: 8, effects: { quietPlay: true, carRolling: true } }),
        narration('窗外有人收衣。衣撑碰到栏杆，隔着树叶传来很轻的一声。', { minimum: 8 }),
        speech('邻居', '树比刚搬来那会儿高了不少。', { minimum: 5 }),
        speech('老人', '原来还能看见对面那扇窗。', { minimum: 5 }),
        narration('自行车从院中步道经过。孩子等木车停住，换一只手捡起来。', { minimum: 8, effects: { carRolling: false } }),
        narration('帘影移到椅脚边。老人把手放回扶手，听孩子在近处来来回回。', { minimum: 8 }),
        narration('木车又转了一下。有人笑了一声，然后安静下来。', { minimum: 8 }),
      ], {}, 'wood'),
      event('afternoon-farewell', 'NR', 'car', [
        narration('后来，来客准备回去。孩子最后拨了一下轮子，才把车递还。'),
        narration('木车放回书架中层。软布叠好，工具盒也收回原位。', { effects: { carLocation: 'shelf-home', quietPlay: false, lapCloth: false } }),
        speech('邻居', '过两天再来看你。'),
        narration('脚步沿通道远了。门轻轻合上，老人仍在原来的椅子里坐着。', { effects: { neighborRoom: null, childRoom: null, doorOpen: false } }),
      ], {}, 'door'),
    ],
    next: rest('5-21', '落稳，歇到日光更低的季节'),
  },
  {
    id: '5-21', act: 5, title: '椅子移近窗边', time: '后来的冬日 · 午后', region: 'home', room: 'NR',
    initial: { ...FAMILIAR, elderSeated: true, winter: true, neighborRoom: 'NR' },
    events: [
      event('chair-to-window', 'NR', 'chair', [
        narration('来客扶着椅背，将椅子向南挪近一点。老人先在旁边坐稳，等四只椅脚都放平。'),
        narration('小几也沿同一方向挪过来。旧椅脚留下的浅印，在地板上露出一小段。', { effects: { chairNearWindow: true } }),
        narration('老人重新坐好，双脚落地。薄毯搭在扶手上，较低的日光照到椅背。', { effects: { blanketOnChair: true } }),
      ], {}, 'chair'),
      event('cup-nearer', 'NR', 'cup', [
        narration('来客在餐椅上坐得久了一些。说话间，水杯被挪到小几更近的一侧。', { effects: { cupNearer: true }, memory: memory('cup-nearer') }),
        speech('邻居', '放这里，你拿着方便。'),
        narration('老人伸手碰到杯柄。杯底的小圈留在原处，水面微微晃了一下。'),
      ], {}, 'cup'),
    ],
    next: rest('5-22', '在原处，等下一个安静的午后'),
  },
  {
    id: '5-22', act: 5, title: '书合上的时候', time: '又一次苏醒 · 午后', region: 'home', room: 'NR',
    initial: { ...FAMILIAR, elderSeated: true, winter: true, chairNearWindow: true, cupNearer: true, blanketOnChair: true, reading: true },
    events: [event('last-reading', 'NR', 'book', [
      narration('书封被手掌压住一角。老人读得很慢，指尖偶尔停在翻过的页边。'),
      narration('院里仍有车和脚步。隔着窗，能听见一个人叫另一个人等一等。', { minimum: 5 }),
      narration('眼镜摘下来，放到小几上。书合起，搁在膝头，手掌仍搭着封面。', { effects: { reading: false, glassesAside: true } }),
      narration('窗外的亮处一点点移开。老人靠着椅背休息，薄毯垂到扶手近旁。', { minimum: 6 }),
      narration('你在已经住熟的纹理间落下。过了很长的一段安静。'),
    ], {}, 'paper')],
    next: rest('5-23', '在这里落定，歇过那段长长的安静'),
  },
  {
    id: '5-23', act: 5, title: '后来的人打开门', time: '离世后的整理日 · 初秋', region: 'home', room: 'NR',
    initial: { ...FAMILIAR, ownerAlive: false, ownerRoom: null, chairNearWindow: true, cupNearer: true, blanketOnChair: true, doorOpen: true, relativeRoom: 'NH', neighborRoom: 'NH', childRoom: 'NH', sortingReady: false },
    events: [
      event('sorting-arrival', 'NH', 'lintel', [
        narration('在这段长久的安静里，老人走完了余下的日子。再有人开门时，窗前的椅子已经空着。'),
        narration('一位亲友来整理留下的东西，将带来的袋子放到门旁。'),
        narration('熟悉的邻居在旁边帮忙。孩子也跟来了，比上次来时高了一点。', { effects: { relativeRoom: 'NR', neighborRoom: 'NR', childRoom: 'NR' } }),
        narration('整理袋放在入户东侧的窄凳旁。通往房间与窗边的路仍空着。'),
      ], {}, 'door'),
      event('blanket-fold', 'NR', 'chair', [
        narration('一位成人在旧椅旁坐了一会儿，起身，将扶手上的薄毯取下来。'),
        narration('四个角找齐，软布折好，放到桌面干净的一侧。', { effects: { blanketOnChair: false, blanketFolded: true } }),
        narration('书逐本移到桌边。椅子留在窗旁，地板上有几处从前被挡住的亮面。', { effects: { booksSorted: true } }),
      ], {}, 'cloth'),
      event('open-last-window', 'NR', 'window', [
        speech('亲友', '窗再开一点吧。'),
        narration('手扶住窗扇，向旁边推开。帘角浮起，日光落到原先被椅子遮住的地板。', { effects: { windowOpen: true } }),
        narration('邻居把桌中央清出来，铺开一块软布。一个小纸盒放在旁边，盖子取下。', { effects: { boxOpen: true } }),
      ], {}, 'window'),
      event('car-new-hands', 'NR', 'car', [
        narration('负责整理的亲友从书架取下木车，递到孩子面前。', { effects: { carLocation: 'child', childPose: 'standing' } }),
        speech('亲友', '带回去吧。好好放着，还能玩。'),
        narration('孩子两只手捧着看了一会儿，手指轻轻碰过轮子。'),
        narration('软布先铺进盒底。木车放下，车轮被布面托稳，盒子留在桌上。', { effects: { carLocation: 'box-final', boxOpen: true }, memory: memory('open-box') }),
      ], { sortingReady: true }, 'box'),
    ],
    next: rest('5-24', '在开着的窗旁，再停留一会儿'),
  },
  {
    id: '5-24', act: 5, title: '窗还开着', time: '整理日 · 最后的自由停留', region: 'home', room: 'NR',
    initial: { ...FINAL },
    events: [event('last-free-room', 'NR', 'box', [
      narration('盒盖还在旁边。木车、叠好的薄毯和几本书，都在桌上放稳。'),
      narration('来人轻轻整理余下的衣物。屋内各处的门都开着，窗边有一段缓缓移动的光。'),
      narration('你可以沿熟悉的边缘，再看看这个家。也可以在此刻停稳，让目光慢慢远去。'),
    ])],
    next: { kind: 'finish', label: '在这里停留，望向更远处' },
  },
];

const INSPECTIONS = {
  window: '窗框内沿有一道避风的细缝，光从它近旁慢慢移过去。',
  lintel: '门框托住一点细尘。人来人往时，近处才轻轻动一下。',
  coat: '袖口折着，缝线在近处清楚起来。衣料还在等下一次被取起。',
  table: '手常擦过的桌沿已经圆润，木纹在侧光里浅浅显出来。',
  chair: '椅背与扶手留下日常碰过的痕迹，近处仍是安稳的承托。',
  cup: '杯底有一圈很浅的水痕，把手朝着取用方便的方向。',
  book: '纸页边缘微微起伏。翻过的地方，颜色已经深了一点。',
  shelf: '书和常用物各有位置，靠近墙的那道缝很少被风碰到。',
  box: '纸盒放得平稳，边角贴着旧日反复折过的痕迹。',
  car: '木轮一大一小，轴缝里的木色更深。它仍是最早的那一辆车。',
};

export function inspectObject(stageId, room, targetId, flags = {}) {
  if (stageId === '5-00' && room === 'room' && targetId === 'table') return { text: '三只杯子倒扣在干布上。昨晚的方凳已经归还，明早会再借回来。' };
  if (['5-01', '5-02'].includes(stageId) && room === 'room' && targetId === 'table' && flags.threePlaces) return { text: '三张座具已经摆好，杯子各在近侧，桌子中间留着端碗的空处。', memory: memory('borrowed-again', 'aftermath') };
  if (room === 'old-hall' && targetId === 'lintel') return { text: '门套上几道铅笔线仍在，最高的一道已经变淡。人经过时，肩膀早已高过那里。', memory: memory('door-marks', 'aftermath') };
  if (room === 'old-kitchen' && flags.potLow && ['table', 'counter', 'fridge', 'cup'].includes(targetId)) return { text: '重锅在台下柜，常用碗留在惯常的格子。两人取放过一遍，柜门已经合好。', memory: memory('usual-place', 'aftermath') };
  if (['old-balcony', 'old-living'].includes(room) && flags.sheetFolded && ['sheet', 'table', 'chair'].includes(targetId)) return { text: '床单折好搭在椅背上，衣夹回到篮里。移门旁又露出原来的空处。', memory: memory('sheet-corners', 'aftermath') };
  if (room === 'old-bedroom' && targetId === 'box' && flags.oldBoxOpen) return { text: '旧纸已经展开。木车从这里取出来，纸角仍保留轮子压过的浅印。', memory: memory('old-box', 'aftermath') };
  if (room.startsWith('old-') && flags.furnitureMoved && ['table', 'window', 'lintel'].includes(targetId)) return { text: '家具移开后，浅一些的墙色露出来。地板上的压痕还留在原来四只脚的位置。', memory: memory('pale-wall', 'aftermath') };
  if (targetId === 'car' && ['shelf-rental', 'shelf-home'].includes(flags.carLocation)) return { text: '木车在书架上停稳，包过它的旧衣已经收好。木轮仍有一点大小差。', memory: memory('car-on-shelf', 'aftermath') };
  if (room === 'NR' && ['cup', 'chair'].includes(targetId) && flags.cupNearer) return { text: '水杯挪到小几近边。旧的杯底小圈还在旁边，手伸过去的距离短了一点。', memory: memory('cup-nearer', 'aftermath') };
  if (room === 'NR' && ['cup', 'table'].includes(targetId) && flags.cupLocation === 'home-table') return { text: '工作杯留在早饭桌边。杯沿洗净，布袋和那几张个人记录已经各自收好。', memory: memory('cup-home', 'aftermath') };
  if (['NR', 'NH', 'NE'].includes(room) && targetId === 'lintel' && flags.neighborFamiliar) return { text: '两声敲门，稍停，又一声。听过许多回以后，脚步到门口就能认出来。', memory: memory('familiar-knock', 'aftermath') };
  if (room === 'NR' && ['box', 'car'].includes(targetId) && flags.carLocation === 'box-final') return { text: '木车躺在铺好软布的盒子里。盒盖放在旁边，轮子与布面都很安稳。', memory: memory('open-box', 'aftermath') };
  return { text: INSPECTIONS[targetId] || '近处的纹理在光里显出来。风轻轻经过，生活的声音仍在屋内。' };
}
