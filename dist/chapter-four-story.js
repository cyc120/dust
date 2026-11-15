// Life advances at a rest or a departure. Within a period, people finish their
// own actions while the dust is free to watch from another connected room.
export const ACTS = [
  { id: 'act1', title: '最后一张床单', subtitle: '窗台还在，屋里的人慢慢少了。' },
  { id: 'act2', title: '先把窗打开', subtitle: '七月十日，在这座城市住下来。' },
  { id: 'act3', title: '这一页重做', subtitle: '第一份工作，从桌边的纸开始。' },
  { id: 'act4', title: '留到明天的饭', subtitle: '日子从开门、关门之间过去。' },
  { id: 'act5', title: '水声停下来', subtitle: '同一间屋子，已经住熟了。' },
  { id: 'act6', title: '坐下吃饭', subtitle: '今天，桌边多留一个位置。' },
];

export const MEMORY_BRANCHES = {
  'ch4.window-years': ['aftermath'],
  'ch4.last-sheet': ['seen'],
  'ch4.empty-desks': ['aftermath'],
  'ch4.open-window': ['seen'],
  'ch4.one-chair': ['seen'],
  'ch4.new-key': ['aftermath'],
  'ch4.paper-holes': ['seen', 'aftermath'],
  'ch4.half-bread': ['seen'],
  'ch4.time-to-leave': ['heard'],
  'ch4.tomorrow-meal': ['seen', 'aftermath'],
  'ch4.came-back': ['heard'],
  'ch4.room-familiar': ['aftermath'],
  'ch4.water-stops': ['heard'],
  'ch4.third-bowl': ['heard', 'aftermath'],
  'ch4.wait-at-table': ['seen'],
  'ch4.tomorrow-guests': ['closing'],
};

const narration = (text, extra = {}) => ({ speaker: '', text, ...extra });
const speech = (speaker, text, extra = {}) => ({ speaker, text, ...extra });
const memory = (id, branch, mode) => ({ id: `ch4.${id}`, branch, mode });
const event = (id, room, target, lines, effects = {}, sound = '') => ({ id, room, target, lines, effects, sound });
const rest = (id, label) => ({ id, label, kind: 'rest' });

const RENTAL = {
  doorOpen: true, windowOpen: false, keysTogether: false, keyPlaced: false,
  cartonsFlat: false, bedMade: false, lights: false, windowLatchFixed: false,
  shelfAdded: false, foldChair: false, bookMoved: false, mealBox: false,
  mealTaken: false, waterOff: false, kitchenWater: true, bathWater: true,
  basinUnderTap: false, basinAside: false, basinClean: false,
  washerChanged: false, waterTested: false, thirdBowl: false,
  tableCleared: false, tableMoved: false, stoolBorrowed: false,
  soupServed: false, guestsSeated: false, guestsArrived: false,
  guestsAway: false, stoolReturned: false, cupsClean: false, alarmSet: false,
};
const SETTLED = {
  ...RENTAL, windowOpen: true, keysTogether: true, keyPlaced: true,
  cartonsFlat: true, bedMade: true, windowLatchFixed: true, kitchenReady: true, handoverDone: true,
};
const FAMILIAR = {
  ...SETTLED, shelfAdded: true, foldChair: true, bookMoved: true,
  mealTaken: true, curtainAdded: true, tableTapeWorn: true,
};
const REPAIRED = {
  ...FAMILIAR, washerChanged: true, waterTested: true,
  kitchenWater: true, waterOff: false, basinClean: true, curtainFreed: true,
};
const GUESTS = {
  ...REPAIRED, thirdBowl: true, tableCleared: true, tableMoved: true,
  foldChairOpen: true, stoolBorrowed: true, guestsArrived: true, twoCupsReady: true,
};

export const STAGES = [
  {
    id: 'window', act: 0, title: '原来的走廊窗台', time: '第一个学期 · 午后',
    region: 'school', room: 'schoolhall',
    initial: { doorOpen: false, windowOpen: true, yearsPassed: false, packed: false },
    events: [
      event('old-window', 'schoolhall', 'window', [
        narration('楼梯上的脚步声远下去了。对面楼墙上的亮处缓缓移开，窗下有人把自行车扶正。'),
        narration('午后，那扇门又开了。', { effects: { doorOpen: true } }),
        speech('经过窗边的人', '南边什么时候能修好？'),
        speech('同伴', '说是下个月。'),
        narration('饭袋换到另一只手，腾出的手摸到了钥匙。两个人走进屋里。'),
        narration('门关上，走廊又安静下来。', { effects: { doorOpen: false } }),
      ], {}, 'steps'),
    ],
    next: rest('spring', '在这里歇到后来的春天'),
  },
  {
    id: 'spring', act: 0, title: '窗框里的几个冬天', time: '后来的春天',
    region: 'school', room: 'schoolhall',
    initial: { doorOpen: true, windowOpen: true, yearsPassed: true, packed: false, oldPaint: true },
    events: [
      event('road-opens', 'schoolhall', 'window', [
        narration('玻璃结过水珠，也被夏天的雨打湿过。窗台的一处旧漆翘起了薄薄的一角。'),
        speech('窗边的人', '东门那条路铺好了，今天走那边。'),
        speech('门里的人', '早餐摊还在吗？'),
        speech('窗边的人', '在。挪到里面去了。'),
        narration('脚步又从楼梯下去，窗框内侧那道窄缝仍然避风。'),
      ], {}, 'steps'),
      event('interview', 'schoolhall', 'door', [
        narration('又过几次寒暑，树叶刚刚长密，走廊便出现装满东西的纸箱。'),
        speech('室友', '下午还出去？'),
        speech('青年', '嗯，有个面试。'),
        speech('室友', '昨天那个呢？'),
        speech('青年', '说让我等消息。'),
        narration('打印纸被敲齐，装进文件袋。门里传来拉开抽屉的声音。'),
      ], { interviewBag: true }, 'paper'),
    ],
    next: rest('graduation', '歇到毕业的那个夏天'),
  },
  {
    id: 'graduation', act: 0, title: '最后一次收拾', time: '七月十日 · 午后',
    region: 'school', room: 'schoolhall',
    initial: {
      doorOpen: true, windowOpen: true, yearsPassed: true, oldPaint: true,
      curtainRemoved: true, packed: false, sheetFolded: false, emptyDesks: false,
      keyDetached: false, dormKeyReturned: false, coatReady: false,
    },
    events: [
      event('open-door', 'schoolhall', 'door', [
        narration('走廊的窗开大了。有人抱着被褥经过窗边，停下来，让提箱的人先走。'),
        narration('暖风沿地面吹向敞开的房门。屋里的床帘已经拆下，墙面露出浅一些的一块。'),
      ], {}, 'cloth'),
      event('new-place', 'dorm', 'desk', [
        speech('室友', '你什么时候走？'),
        speech('青年', '下午。房子昨天拿到钥匙了。'),
        speech('室友', '工作也定了？'),
        speech('青年', '先在这边做。周一过去办手续。'),
        speech('室友', '离这儿远吗？'),
        speech('青年', '坐车半个多钟头。以后找你吃饭。'),
        speech('室友', '你到时候别又说没空。'),
        narration('桌边的人笑了一下，蹲下去，把最后一双鞋从床底拿出来。'),
      ]),
      event('last-sheet', 'dorm', 'bed', [
        narration('最后一张床单从上铺收下来，展开，又叠起。四个角已经找得很快。'),
        narration('地上的人托住垂下来的一头，等床上的人沿梯子下来。', { minimum: 2 }),
        narration('两只手接稳，那一角才交过去。', {
          minimum: 1.5, effects: { sheetFolded: true },
          memory: memory('last-sheet', 'seen', 'seen'),
        }),
        speech('室友', '我先下去了。车到了。'),
        speech('青年', '好。'),
      ], {}, 'cloth'),
      event('power-strip', 'dorm', 'desk', [
        narration('门口箱轮响了几声。桌边的人举起一只插线板。'),
        speech('青年', '这个谁的？'),
        speech('楼梯上的室友', '我的。差点忘了。'),
        narration('脚步折回来，线绕好，塞进背包侧边，外面还露着一小截。'),
        speech('室友', '真走了。'),
        speech('青年', '路上说一声。'),
      ], { powerStripGone: true }, 'steps'),
      event('empty-dorm', 'dorm', 'desk', [
        narration('屋里只剩下一个人。抽屉拉开，看过，再合上。'),
        narration('手伸到床垫与护栏之间，摸出一支写不出字的笔。笔和纸篓袋一起被收走。'),
        narration('窗外的光照着四张空下来的桌子，桌面上只留着原来的浅痕。', {
          effects: { packed: true, emptyDesks: true },
        }),
        narration('薄外套暂放在书架近旁，袖口翻起。人最后检查一遍包，外套还在原处等着。'),
      ], { coatReady: true, doorOpen: true }, 'paper'),
    ],
    next: {
      id: 'movein', label: '随衣角离开宿舍', kind: 'travel', target: { room: 'dorm', id: 'coat' },
      route: ['宿舍门口', '楼梯', '值班处', '楼门外', '搬家车辆', '住宅楼梯'],
      segments: [
        { id: 'dorm-door', label: '宿舍门口', text: '外套搭在臂弯里。家里的钥匙留在圈上，宿舍的那把一点点退出圆环。', effects: { keyDetached: true, doorOpen: false } },
        { id: 'school-stairs', label: '宿舍楼梯', text: '灯灭了。窗外的光还照着空桌。箱轮经过门槛，轻轻一顿，又往前去。' },
        { id: 'key-return', label: '楼下值班处', text: '钥匙放到登记簿旁。人签好字，将笔推回去，再弯腰提箱。', effects: { dormKeyReturned: true } },
        { id: 'school-gate', label: '楼门外', text: '帮忙的人扶着两只纸箱，往车旁让了让。「这边。」' },
        { id: 'moving-car', label: '搬家车辆', text: '车门关上，外套搭在膝头。几条街过去，店铺换成另一片住宅。' },
        { id: 'new-stairs', label: '住宅三楼', text: '「就这栋？」「嗯，三楼。」转角换一次手，门前先落下箱子，再找钥匙。' },
      ],
    },
  },
  {
    id: 'movein', act: 1, title: '先把窗打开', time: '七月十日 · 午后',
    region: 'rental', room: 'room', initial: { ...RENTAL, coatReady: true, dormKeyReturned: true },
    events: [
      event('open-window', 'room', 'window', [
        narration('门内有一股关久了的气味。最里面是窗，旧桌角贴着透明胶带，空衣撑挤在一起。'),
        speech('青年', '先把窗打开吧。'),
        narration('同伴侧身让路。外套放在窗旁的椅背上，窗扇向外推开。', { effects: { windowOpen: true } }),
        narration('衣料松开，风经过桌沿。院子另一边传来切菜的声音。', {
          memory: memory('open-window', 'seen', 'seen'),
        }),
      ], { coatReady: false }, 'window'),
      event('handover', 'room', 'table', [
        narration('房东翻出一张纸，把手机放近。放大的表底数与纸上的项目一一对过。'),
        speech('房东', '上次拍的照片在这里，你再看一下。'),
        speech('青年', '桌子这个角，原来就磕了。'),
        speech('房东', '我知道，写上了。'),
        speech('青年', '还有窗扣，有点松。'),
        speech('房东', '过两天拿个新的来。'),
        narration('签字的纸放进文件袋，钥匙回到口袋里。'),
      ], { handoverDone: true }, 'paper'),
      event('one-chair', 'room', 'chair', [
        speech('同伴', '先吃点东西？'),
        narration('一人坐椅子，另一人把空箱子合拢，垫在身下。面包和水放在窗边。'),
        speech('青年', '要不你坐这个。'),
        speech('同伴', '没事，我马上走。这个也挺高。'),
        narration('话刚说完，纸箱塌下去一角。两个人停住，又笑起来。', {
          minimum: 1.5, effects: { cartonBent: true },
          memory: memory('one-chair', 'seen', 'seen'),
        }),
      ], {}, 'box'),
      event('friend-leaves', 'hall', 'door', [
        speech('青年', '到家了跟我说。'),
        speech('同伴', '好。你这边缺东西再发我。'),
        narration('门合上，脚步下楼。屋里还有半瓶水和两张揉过的纸巾。', { effects: { doorOpen: false, movingFriendGone: true } }),
      ], {}, 'door'),
      event('make-bed', 'room', 'bed', [
        narration('人站一会儿，先把空纸箱撑开，收好桌上的垃圾。'),
        narration('床单抖开，四角慢慢塞好。枕头靠墙，充电线垂到床脚的插座。', { effects: { bedMade: true } }),
        narration('杯子、小锅和两个碗排到厨房台上。几本书试着放在窗边，又移到桌子远离窗缝的一侧。'),
      ], { kitchenReady: true, cartonsFlat: true }, 'cloth'),
    ],
    next: rest('first-night', '在原处歇到第一晚'),
  },
  {
    id: 'first-night', act: 1, title: '地址发一个', time: '搬入的第一晚',
    region: 'rental', room: 'room',
    initial: { ...SETTLED, lights: true, windowLatchFixed: false, doorOpen: false, keysTogether: false, keyPlaced: false, handoverDone: true, kitchenReady: true },
    events: [
      event('first-call', 'room', 'table', [
        narration('门旁的灯按亮，床上的衣服和没有拆完的纸箱都清楚起来。手机响了。'),
        speech('电话那边', '搬好了？'),
        speech('青年', '还在收。先坐一会儿。'),
        speech('电话那边', '房租是哪天交？'),
        speech('青年', '每个月十号。押金和第一个月的，今天都给了。'),
        speech('电话那边', '手头还够吗？'),
        speech('青年', '够。别的等发了工资再慢慢添。'),
        speech('电话那边', '床铺好了吧？'),
        speech('青年', '铺好了，今晚能睡。'),
        speech('电话那边', '那就行。地址发一个，我们存着。'),
        speech('青年', '好。'),
        narration('地址输进消息框，发出去。钥匙圈放到桌上，新添的那把碰了碰家里的旧钥匙。', {
          effects: { keysTogether: true, keyPlaced: true },
        }),
      ], {}, 'keys'),
      event('eat-out', 'hall', 'door', [
        narration('人拿着手机出了门。锁舌转过两道，又被拉了一下。', { effects: { doorOpen: false, personAway: true } }),
        narration('隔壁的水管响起来，走廊里有人提着菜经过。'),
      ], {}, 'door'),
      event('first-return', 'hall', 'door', [
        narration('等钥匙再响时，楼道灯已经亮了。门打开，人回到屋里。', { effects: { doorOpen: true, personAway: false } }),
        narration('鞋放回门边，门再轻轻合上。桌上的书还在干燥的那一侧。'),
      ], { doorOpen: false }, 'keys'),
    ],
    next: rest('commute', '歇到去上班的早晨'),
  },
  {
    id: 'commute', act: 2, title: '第一个工作日', time: '周一 · 清晨',
    region: 'rental', room: 'room', initial: { ...SETTLED, lights: false, coatReady: false, doorOpen: true },
    events: [
      event('morning-materials', 'room', 'table', [
        narration('窗扣换好了，开窗前要先向上抬一下。收好的纸箱已经进了床下。'),
        narration('入职材料摊在桌上。人低头看过一遍，把证件装好，拉上包。'),
        narration('薄外套留在椅背。房门已经打开，袖口就在桌沿附近。先把包和钥匙检查好，再去取衣。'),
      ], { coatReady: true, doorOpen: true }, 'paper'),
    ],
    next: {
      id: 'office-morning', label: '随衣角去上班', kind: 'travel', target: { room: 'room', id: 'coat' },
      route: ['住宅楼梯', '早饭铺', '公交车', '办公楼', '工位'],
      segments: [
        { id: 'leave-home', label: '住宅楼梯', text: '确认随行后，外套才从椅背取下。袖口掠过桌沿，房门在身后拉上。', effects: { doorOpen: false } },
        { id: 'breakfast', label: '路口早饭铺', text: '蒸汽从一旁飘过。一个饼装进纸袋，带到公交站。' },
        { id: 'bus', label: '公交车', text: '背包抱在身前，外套搭在膝上。纸袋压在包的最上面。' },
        { id: 'registration', label: '办公楼', text: '「先去那边登记。」签过几处字，手里多了一张工牌。' },
        { id: 'first-desk', label: '靠过道的工位', text: '「先坐这儿。」外套放到椅背，袖口经过桌角，近处的风把尘埃托到浅槽边。' },
      ],
    },
  },
  {
    id: 'office-morning', act: 2, title: '这一页重做', time: '周一 · 上午到午间',
    region: 'office', room: 'office',
    initial: { doorOpen: true, windowOpen: true, papersRedone: false, papersDelivered: false, paperHoles: false, pagesCompared: false, papersRecalled: false, breadHalf: false, notebookClosed: false, coatReady: false },
    events: [
      event('twelve-copies', 'office', 'desk', [
        speech('同事', '杯子去里面洗，热水也在那边。'),
        speech('青年', '好。'),
        narration('一叠材料放到桌边，指尖压住几处，翻过去，再翻回来。'),
        speech('同事', '先把这个理一下。下午用，照这份样子装。'),
        speech('同事', '总共十二份。'),
        speech('青年', '十二份。'),
        narration('纸张铺开，分好，敲齐，再订起来。'),
      ], { firstCopiesDone: true }, 'paper'),
      event('wrong-page', 'office', 'paper', [
        narration('最上面的一本翻到中间，手停住。'),
        speech('同事', '这张还是旧的，时间改过了。'),
        speech('青年', '我拿的是文件夹里那份。'),
        speech('同事', '后面补的这一张，放在这边了。我刚才也该跟你说清楚。'),
        narration('两张纸抬起，稍稍斜着并排。手指在同一处停下，新纸上多了一行。', { effects: { pagesCompared: true } }),
        speech('青年', '已经放过去的，我去换。'),
        speech('同事', '先看一遍还有哪里不同。订书机旁边有起钉器。'),
      ], {}, 'paper'),
      event('redo-pages', 'office', 'paper', [
        narration('椅子推开，人到走廊另一头，抱着另外几本回来。', { effects: { papersRecalled: true } }),
        narration('起钉器抵住纸角。废钉取出，留下小小的针孔。有一页豁开一点，又重新印了一张。', {
          minimum: 1.5, effects: { paperHoles: true },
          memory: memory('paper-holes', 'seen', 'seen'),
        }),
        speech('同事', '你换，我对一下。'),
        speech('青年', '你不是还有事吗？'),
        speech('同事', '先把要用的弄好。剩下那几本你自己来。'),
        narration('两只手各自翻页，核完一句，才重新订好。'),
      ], { papersRedone: true }, 'paper'),
      event('half-bread', 'office', 'desk', [
        narration('走廊里有人叫吃饭。旁边的椅子退开。'),
        speech('同事', '一起？'),
        speech('青年', '还差两份。'),
        speech('同事', '那我先去。回来帮你看最后一遍。'),
        narration('纸叠齐时，饼已经凉了。人咬了一口，把另一半重新包起，将剩下的两份放在左手边。', {
          effects: { breadHalf: true, lunchBreak: true },
          memory: memory('half-bread', 'seen', 'seen'),
        }),
      ], {}, 'paper'),
    ],
    next: rest('office-afternoon', '在这里歇到下午'),
  },
  {
    id: 'office-afternoon', act: 2, title: '今天这些做完就行', time: '周一 · 下午到下班',
    region: 'office', room: 'office',
    initial: { doorOpen: true, windowOpen: true, papersRedone: true, pagesCompared: true, paperHoles: true, papersRecalled: true, papersDelivered: false, breadHalf: true, notebookClosed: false, coatReady: false },
    events: [
      event('final-check', 'office', 'paper', [
        narration('同事回来，把最后两份从头翻过一遍。纸边重新敲齐。'),
        speech('同事', '这回齐了。'),
        narration('下午，材料被拿走。桌上留下几根拆弯的订书钉。', { effects: { papersDelivered: true } }),
        narration('废钉拢进废纸里，折好，扔掉。薄本子的第一页，写下几项需要先问清的事。'),
      ], { notebookWritten: true }, 'paper'),
      event('time-to-leave', 'office', 'desk', [
        narration('到了下班的时候，桌前的人还坐着。旁边有人合上电脑。'),
        speech('同事', '走不走？'),
        speech('青年', '今天还有别的吗？'),
        speech('同事', '今天这些做完就行。明早再来。'),
        narration('手从鼠标上移开，本子合上，放到桌角。', {
          effects: { notebookClosed: true },
          memory: memory('time-to-leave', 'heard', 'seen'),
        }),
        narration('外套仍在椅背上。人收好包，等着最后一起出门。'),
      ], { coatReady: true, doorOpen: true }, 'cloth'),
    ],
    next: {
      id: 'supper', label: '随衣角回去', kind: 'travel', target: { room: 'office', id: 'coat' },
      route: ['办公走廊', '公交车', '小区菜店', '住宅楼梯', '住处门口'],
      segments: [
        { id: 'office-exit', label: '办公走廊', text: '外套提起，袖边拂过桌角浅槽。人穿好外套，提包跟在同事后面。' },
        { id: 'evening-bus', label: '回程公交', text: '到站时天还没有黑透。车门打开，脚步顺着人流向前。' },
        { id: 'groceries', label: '小区门口的菜店', text: '菜装进袋里，袋口拢好。人提着它，沿熟悉的楼梯上去。' },
        { id: 'rental-return', label: '住处门口', text: '窗户推开，菜放进厨房。外套挂到门旁，袖口松下来。', effects: { doorOpen: true, windowOpen: true } },
      ],
    },
  },
  {
    id: 'supper', act: 3, title: '留到明天的饭', time: '同日 · 傍晚到入夜',
    region: 'rental', room: 'room', initial: { ...SETTLED, lights: false, doorOpen: false },
    events: [
      event('first-cooking', 'kitchen', 'counter', [
        narration('气窗开了一条缝。主窗来的空气经过通道，锅里的水烧开了。'),
        narration('青菜入锅。人拿筷子压一压，低头看手机里的做法；再抬头，水已漫出一点。'),
        narration('开关按低，锅盖移开。电饭锅跳到保温，打开来，满满一锅。'),
        narration('勺子从一边翻到另一边，最后只先盛了一碗。'),
      ], { foodCooked: true }, 'pot'),
      event('dinner-call', 'room', 'table', [
        narration('盘子端到桌上，碗放稳，手又折回去拿筷子。手机立在杯子旁。'),
        speech('电话那边', '自己做的？'),
        speech('青年', '嗯。'),
        speech('电话那边', '菜怎么样？'),
        speech('青年', '还没吃。'),
        narration('尝过一口，手伸向水杯。'),
        speech('青年', '盐多了。'),
        speech('电话那边', '下回先少放。尝过了再添。'),
        speech('电话那边', '饭呢？煮得还行？'),
        speech('青年', '饭还行。就是多了。'),
        speech('电话那边', '有盒子吗？放凉一点分好，收冰箱里。明天拿出来热。'),
        speech('青年', '明天晚上回来就省事了。'),
        speech('电话那边', '上班那边有地方热饭吗？'),
        speech('青年', '有。今天中午看见他们在用。'),
        speech('电话那边', '那带去吧。别天天买着吃。'),
        narration('饭吃到一半，屋里的灯才想起来打开。', { effects: { lights: true } }),
      ], { dinnerDone: true }, 'bowl'),
      event('wash-up', 'kitchen', 'sink', [
        narration('盘子端去水池。隔着小半间屋子，桌边只听见这一端的应声和一阵阵水响。'),
        speech('青年', '下周还不知道。'),
        speech('青年', '嗯，排好了跟你说。'),
        narration('水关上。手擦干，人走回来，把手机重新拿近。'),
      ], { dishesClean: true }, 'water'),
      event('pack-meal', 'kitchen', 'fridge', [
        narration('饭盒从纸箱里翻出来，米饭分好。盒盖压了两次，才扣紧。', { minimum: 1.2, effects: { mealPacked: true } }),
        narration('饭盒放进台下的小冰箱，冰箱门合上。', {
          minimum: 1.2, effects: { mealBox: true, mealTaken: false },
          memory: memory('tomorrow-meal', 'seen', 'seen'),
        }),
      ], {}, 'fridge'),
      event('book-at-night', 'room', 'book', [
        narration('桌面擦过，布边带起近处的空气。远离水杯的那本书，书脊靠着墙。'),
        narration('窗外的衣架轻碰一下，又停住。'),
      ], { tableWiped: true }, 'cloth'),
    ],
    next: rest('next-morning', '在这里歇到天亮'),
  },
  {
    id: 'next-morning', act: 3, title: '差点忘了', time: '次日 · 清晨',
    region: 'rental', room: 'room',
    initial: { ...SETTLED, lights: false, doorOpen: true, mealBox: true, mealPacked: true, mealTaken: false },
    events: [
      event('forgot-meal', 'hall', 'door', [
        narration('包提起来，钥匙已经在门里转过一圈。脚步又折回来了。', { effects: { doorOpen: true } }),
      ], {}, 'keys'),
      event('take-meal', 'kitchen', 'fridge', [
        narration('冰箱门打开，饭盒拿出来，塞进包里。', { effects: { mealBox: false, mealTaken: true } }),
        speech('青年', '差点忘了。', { memory: memory('came-back', 'heard', 'heard') }),
        narration('屋里只有这一句低低的话。门重新合上。'),
      ], { doorOpen: false, personAway: true }, 'fridge'),
    ],
    next: rest('familiar', '歇到后来的普通日子'),
  },
  {
    id: 'familiar', act: 3, title: '书架和折椅', time: '后来几次苏醒 · 晚间',
    region: 'rental', room: 'room',
    initial: { ...SETTLED, lights: true, doorOpen: true, shelfAdded: false, foldChair: false, bookMoved: false, mealTaken: true },
    events: [
      event('small-additions', 'room', 'book', [
        narration('桌上的碗换过位置，冰箱里多了几只叠在一起的盒子。'),
        narration('门后靠进一把新买的折椅，窗边添了一只窄书架。', { effects: { foldChair: true, shelfAdded: true } }),
        narration('书从桌上搬过去，几本常用的留在伸手能取到的下层。书脊缓缓移动，仍是原来那本。', {
          minimum: 2, effects: { bookMoved: true },
        }),
      ], {}, 'book'),
      event('old-friends', 'room', 'table', [
        speech('电话里的同学', '周末吃个饭？有个人也回这边了。'),
        speech('青年', '行。你们定哪儿？'),
        speech('电话里的同学', '上回学校门口那家。'),
        speech('青年', '我坐车过去。你先问问几点。'),
        narration('窗边的书重新排过。日子从开门、关门之间过去，偶尔有人来坐，杯子就多放一只。'),
      ], { roomFamiliar: true }, 'book'),
    ],
    next: rest('leak', '歇到几年后的春末'),
  },
  {
    id: 'leak', act: 4, title: '厨房里很细的水声', time: '工作数年后 · 周日清早',
    region: 'rental', room: 'room',
    initial: { ...FAMILIAR, lights: false, doorOpen: false, dripping: true, basinUnderTap: false, curtainFreed: false, chairNearWindow: true },
    events: [
      event('morning-drip', 'kitchen', 'sink', [
        narration('帘子洗软了，桌角胶带卷起，门旁的墙钩下面留着包带磨出的浅印。'),
        narration('龙头已经关紧，过一会儿，仍有一滴落下。手再拧一拧，水声停几秒，又接上。'),
        narration('盆放到龙头下方的水池里。起初声音很轻，盆底积水后，响声圆了一些。', { effects: { basinUnderTap: true } }),
      ], {}, 'drip'),
      event('repair-arrangement', 'kitchen', 'counter', [
        speech('青年', '厨房那个龙头，里面的垫圈可能老了。关紧也滴。'),
        narration('电话那边说了一会儿。'),
        speech('青年', '明天上午我得上班。能约到周六吗？'),
        speech('青年', '厨房的进水阀是在水池下面，对吗？'),
      ], { repairBooked: true }),
      event('close-kitchen-valve', 'kitchen', 'sink', [
        narration('柜门打开，人蹲下来，手伸到水池下面。', { effects: { sinkCabinetOpen: true } }),
        narration('厨房进水阀转紧。再开龙头，只剩很短一段水流，随后停住。', {
          minimum: 1.5, effects: { waterOff: true, kitchenWater: false, dripping: false },
        }),
        narration('柜门合好，接水盆仍留在水池里。', { effects: { sinkCabinetOpen: false } }),
        speech('青年', '那先这样。周六上午，我在家等。'),
      ], {}, 'valve'),
      event('bathroom-cup', 'bath', 'cup', [
        narration('没洗的杯子拿到洗手间。那边的水声响起来，厨房仍是安静的。'),
        narration('洗净的杯子回到桌边。厨房的支路关闭，卫浴仍照常来水。'),
      ], { cupClean: true, bathWater: true }, 'water'),
    ],
    next: rest('repair', '歇到约好的周六上午'),
  },
  {
    id: 'repair', act: 4, title: '水声停下来', time: '次周六 · 上午',
    region: 'rental', room: 'kitchen',
    initial: { ...FAMILIAR, lights: false, doorOpen: true, dripping: false, waterOff: true, kitchenWater: false, basinUnderTap: true, basinAside: false, curtainFreed: false, chairNearWindow: true },
    events: [
      event('replace-washer', 'kitchen', 'sink', [
        narration('入户门敞着，有人提工具包蹲到水池前。盆先挪到旁边。', { effects: { repairerPresent: true, basinUnderTap: false, basinAside: true, sinkCabinetOpen: true } }),
        narration('旧垫圈取下来，放在纸巾上，边缘裂着一道细口。新件装回原处。', { minimum: 2, effects: { washerChanged: true } }),
        speech('维修者', '开一下。'),
      ], {}, 'tools'),
      event('test-water', 'kitchen', 'sink', [
        narration('接水盆先放回龙头下面。', { effects: { basinUnderTap: true, basinAside: false } }),
        narration('人慢慢转开厨房进水阀。水冲过龙头，停下，再开，再停。', {
          minimum: 2, effects: { waterOff: false, kitchenWater: true },
        }),
        narration('最后一滴落进盆里。两个人等了一会儿，水池安静下来。', {
          minimum: 2.5, effects: { dripping: false, waterTested: true },
          memory: memory('water-stops', 'heard', 'heard'),
        }),
        speech('维修者', '行了。'),
      ], {}, 'water'),
      event('repair-cleanup', 'kitchen', 'counter', [
        narration('工具收回包里。柜底擦干，盆里的水倒掉，盆也洗净。'),
        narration('柜门关好，维修者提包出去。隔着窗，院子里的车声又清楚起来。'),
      ], { sinkCabinetOpen: false, basinUnderTap: false, basinClean: true, repairerPresent: false, doorOpen: true }, 'cloth'),
    ],
    next: rest('invitation', '歇一会儿，接起家里的电话'),
  },
  {
    id: 'invitation', act: 4, title: '把第三只碗拿出来', time: '同日 · 维修之后',
    region: 'rental', room: 'room',
    initial: { ...REPAIRED, lights: false, doorOpen: true, thirdBowl: false, curtainFreed: false, chairNearWindow: true },
    events: [
      event('home-call', 'room', 'table', [
        speech('电话那边', '起来了没有？'),
        speech('青年', '早起来了。刚修完水龙头。'),
        speech('电话那边', '怎么坏了？'),
        speech('青年', '滴水，约了今天来换垫圈。已经好了。'),
        narration('手机放在桌边，手压平桌角翘起的胶带。'),
        speech('青年', '之前说过来住两天，什么时候来？'),
        speech('电话那边', '你不是忙吗？'),
        speech('青年', '下个月有几天假。车票我看看。'),
        speech('电话那边', '别请假，我们也没什么事。'),
        speech('青年', '正好轮到休息。你们提前一天走，坐上午到的那趟。我去接。'),
        narration('那边有人接过去，问房子住得下吗。人回头看看床，又看看桌子。'),
        speech('青年', '街口有旅店，我去看过。晚上走过去几分钟。'),
        speech('电话那边', '那又得花钱。'),
        speech('青年', '先住两晚。白天来这边吃饭。', { memory: memory('third-bowl', 'heard', 'heard') }),
      ], { visitAgreed: true }),
      event('free-curtain', 'room', 'chair', [
        narration('挂断电话，先挪开压住帘角的一只椅脚。帘子理顺，木椅推回桌边。'),
      ], { curtainFreed: true, chairNearWindow: false }, 'chair'),
      event('third-bowl', 'kitchen', 'counter', [
        narration('第三只碗从架子里拿出来，和常用的两只放在一起。', { effects: { thirdBowl: true } }),
        narration('气窗又推开一点。微西风经过通道，流向主窗。院子里有人给自行车打气。'),
      ], { westWind: true }, 'bowl'),
    ],
    next: rest('visit', '等他们来的那一天'),
  },
  {
    id: 'visit', act: 5, title: '就是这层', time: '一个月后 · 初夏上午',
    region: 'rental', room: 'room',
    initial: { ...REPAIRED, thirdBowl: true, lights: false, doorOpen: true, tableCleared: false, tableMoved: false, foldChairOpen: false, guestsArrived: false },
    events: [
      event('move-table', 'room', 'table', [
        narration('书放回架子，充电线收到床边。木椅先挪开，空桌沿地面慢慢往屋里移。', { effects: { tableCleared: true, tableMoving: true } }),
        narration('桌脚在新位置停稳。折椅从门后拿出来，经过通道，展开到桌子的另一边。', {
          minimum: 2, effects: { tableMoved: true, tableMoving: false, foldChairOpen: true },
        }),
        narration('两把椅子放稳，第三个位置暂时空着。两杯温水端来，又各添一点凉的。'),
      ], { twoCupsReady: true }, 'chair'),
      event('station-call', 'room', 'table', [
        speech('青年', '到站了？你们先在出口等，我马上出门。'),
        narration('钥匙取走，门关上。窗台上的光走过一小段。'),
      ], { personAway: true, doorOpen: false }, 'keys'),
      event('guests-arrive', 'hall', 'door', [
        narration('楼道响起几个人的脚步。旧箱子的轮子在门外停住。'),
        speech('青年', '就是这层。'),
        narration('钥匙转动，门向里推开。青年扶着门，让两位家人依次进来。', { effects: { doorOpen: true, personAway: false, guestsArrived: true } }),
        speech('家人', '鞋换不换？'),
        speech('青年', '先这样进来吧，拖鞋在这儿。'),
      ], {}, 'door'),
      event('home-bag', 'kitchen', 'counter', [
        narration('洗净的菜放到台上。用布裹着的小酱罐扶正，摆到水池旁。'),
        speech('家人', '这个别横着放，盖子有点松。'),
        speech('青年', '我先放里面。'),
      ], { homeSauce: true }, 'bowl'),
      event('one-more-seat', 'room', 'chair', [
        speech('家人', '跟手机里看着差不多。'),
        speech('青年', '本来就这么大。'),
        speech('家人', '挺亮的。'),
        speech('青年', '坐。水在这里，温的。'),
        narration('两个人刚要一起坐下，青年又站直了。'),
        speech('青年', '还差一个。我去隔壁借。'),
        speech('家人', '我坐床边就行。'),
        speech('青年', '吃饭够不着。一会儿就回来。'),
      ], {}, 'chair'),
      event('borrow-stool', 'landing', 'door', [
        narration('脚步到隔壁，轻轻敲两下。过了一会儿，一只方凳被抱进来。'),
        speech('青年', '人家说用完放门边就行。'),
        narration('凳脚在地面上试一试，摆到靠床那侧。三个位置终于放稳。'),
      ], { stoolBorrowed: true, doorOpen: true }, 'knock'),
    ],
    next: rest('lunch', '歇到厨房热起来的时候'),
  },
  {
    id: 'lunch', act: 5, title: '桌边等一会儿', time: '来访日 · 午饭前后',
    region: 'rental', room: 'room', initial: { ...GUESTS, doorOpen: true, lights: false },
    events: [
      event('two-in-kitchen', 'kitchen', 'sink', [
        speech('家人', '我来洗这个。'),
        speech('青年', '刚坐下，先歇一会儿。'),
        speech('家人', '车上坐一路了。'),
        narration('一人洗菜，一人侧身拿锅。碰到一起，又各退半步。'),
        speech('青年', '你站那边，我拿个碗。'),
        narration('有人先经开口退到通道，让出拿碗的路，再回到水池前。'),
        speech('家人', '菜还要切吗？'),
        speech('青年', '这点掰开就行。'),
      ], { vegetablesReady: true }, 'water'),
      event('window-view', 'room', 'window', [
        narration('桌边的人拿起水杯，望着院里慢慢倒出的车。有人抬手，示意再往左一点。'),
        narration('锅热起来，气窗推开。风经过桌面，第一盘菜端出来，锅底还在响。'),
      ], { firstDish: true }, 'pot'),
      event('wait-for-soup', 'room', 'table', [
        narration('桌边的人拿起筷子，停一下，又放回去。', { effects: { chopsticksWaiting: true } }),
        speech('家人', '还有一个菜？'),
        speech('厨房里的青年', '马上。'),
        narration('桌边又等了一小会儿。锅底的轻响和院子里的声音接着。', { minimum: 2 }),
        narration('最后那碗汤先放在桌子的东北近角。围裙解下来，挂回厨房。', {
          minimum: 1.5, effects: { soupServed: true },
        }),
        narration('方凳挪回桌侧，人坐稳，再把汤往中间推一点。三个人终于坐齐。', {
          minimum: 1.5, effects: { guestsSeated: true, chopsticksWaiting: false },
          memory: memory('wait-at-table', 'seen', 'seen'),
        }),
      ], {}, 'bowl'),
      event('taste', 'room', 'table', [
        speech('青年', '怎么样？'),
        speech('家人', '行。'),
        speech('青年', '淡不淡？'),
        speech('家人', '正好。'),
        narration('筷子碰过碗沿。窗外有人叫孩子回家，叫两遍，才听见远处应了一声。'),
      ], {}, 'bowl'),
      event('work-talk', 'room', 'table', [
        speech('家人', '现在还跟刚去的时候一样忙？'),
        speech('青年', '有时候。最近新来了一个，很多东西还不熟。'),
        speech('家人', '你带？'),
        speech('青年', '有些是。今天上午还问我那张表放哪儿了。'),
        speech('家人', '那你回了没有？'),
        speech('青年', '回了。就在桌上，压着没看见。'),
        speech('青年', '你们呢？上次说窗户关不严，修了吗？'),
        speech('家人', '修了，找楼下的人弄的。'),
        speech('青年', '怎么没跟我说？'),
        speech('家人', '换个扣子，一会儿就好。'),
        speech('青年', '嗯。那就好。'),
        narration('几句话又接到旧店铺、晾衣杆和冬天的暖气。汤慢慢喝完。'),
      ], { lunchFinished: true }, 'bowl'),
    ],
    next: rest('afternoon', '在这里歇到饭后'),
  },
  {
    id: 'afternoon', act: 5, title: '去街口走一段', time: '来访日 · 饭后到傍晚',
    region: 'rental', room: 'room',
    initial: { ...GUESTS, soupServed: true, guestsSeated: true, lunchFinished: true, doorOpen: true },
    events: [
      event('dishes-after-lunch', 'kitchen', 'sink', [
        narration('收碗时，一只手伸向水池，另一只手把碗接过去。'),
        speech('青年', '这个我洗。你把桌子擦一下吧，布在旁边。'),
        narration('水响起来，桌边的人找到了布。'),
      ], { guestsSeated: false }, 'water'),
      event('wipe-table', 'room', 'table', [
        narration('布沿桌面擦过，近处的空气把尘埃托起。碗盘洗净，窗边留着一段光。'),
      ], { tableWiped: true, dishesClean: true, firstDish: false, soupServed: false }, 'cloth'),
      event('hotel', 'hall', 'door', [
        narration('傍晚，三个人提箱出门。轮子过门槛，有人伸手托一下。'),
        speech('家人', '一会儿回来？'),
        speech('青年', '回来。看看晚上从哪条路走方便，明天带你们出去。'),
        narration('灯关了，门合上。说话声下到转角，又停住，让抱着东西上楼的人先过。'),
      ], { guestsAway: true, personAway: true, lights: false, doorOpen: false }, 'steps'),
    ],
    next: rest('home-night', '在这里等灯再亮起来'),
  },
  {
    id: 'home-night', act: 5, title: '明早，桌边还有人来', time: '来访日 · 入夜',
    region: 'rental', room: 'room',
    initial: { ...GUESTS, guestsAway: true, personAway: true, guestsSeated: false, soupServed: false, lights: false, doorOpen: false, dishesClean: true },
    events: [
      event('return-alone', 'hall', 'door', [
        narration('钥匙再次转动时，窗外已经暗了。青年独自回来，按亮门旁的灯。', { effects: { doorOpen: true, lights: true, personAway: false } }),
      ], {}, 'keys'),
      event('return-stool', 'landing', 'door', [
        narration('借来的方凳先擦干，再抱过门槛，放回隔壁门边。', {
          minimum: 1.5, effects: { stoolReturned: true, stoolBorrowed: false },
        }),
        narration('回到屋里，门轻轻合上。'),
      ], { doorOpen: false }, 'chair'),
      event('three-cups', 'room', 'table', [
        narration('第二天要用的三个杯子洗净，杯口朝下，倒扣在桌边的干布上。', { effects: { cupsClean: true } }),
        narration('手机亮两下。人坐到床沿，低头回几句话，把手机放到一边。'),
      ], {}, 'bowl'),
      event('later-alarm', 'room', 'bed', [
        narration('窗帘只拉过一半。外面有洗碗的水声，有车缓缓开出院子。'),
        narration('闹钟往后调了半个小时。窗边的灯还亮了一会儿。'),
      ], { alarmSet: true, curtainHalf: true }, 'clock'),
    ],
    next: {
      id: 'morning-after', label: '在这里落定，留下这一章', kind: 'finish',
      text: '明早，桌边还有人来。', memory: memory('tomorrow-guests', 'closing', 'seen'),
    },
  },
  {
    id: 'morning-after', act: 5, title: '次晨巡视', time: '次日 · 开门的早晨',
    region: 'rental', room: 'room',
    initial: {
      ...REPAIRED, thirdBowl: true, tableMoved: true, foldChairOpen: true,
      guestsAway: true, guestsArrived: true, stoolReturned: true,
      stoolBorrowed: false, cupsClean: true, alarmSet: true, curtainHalf: true,
      doorOpen: true, lights: false, breakfastReady: true,
    },
    events: [
      event('morning-door', 'hall', 'door', [
        narration('主窗的光照到杯底，三个小圈还留在干布上。'),
        narration('青年打开门，把早餐放到桌边。门留着，等街口那边的人过来。'),
      ], { doorOpen: true }),
    ],
    next: null,
  },
];

const stageById = new Map(STAGES.map(stage => [stage.id, stage]));

// These descriptions only use effects already committed in the current world.
// Seen actions remain separate from a later inspection of their traces.
export function inspectObject(stageId, room, targetId, flags = {}) {
  const stage = stageById.get(stageId);
  if (!stage) return null;
  if (room === 'schoolhall') {
    if (targetId === 'window') {
      if (flags.yearsPassed) return {
        text: '窗框内侧的旧漆翘起薄薄一角。玻璃结过水珠，院里的树又长密了。',
        memory: { id: 'ch4.window-years', branch: 'aftermath' },
      };
      return { text: '窗台内侧有一道避风的窄缝。对面楼墙上，光还在慢慢移动。' };
    }
    if (targetId === 'door') return { text: flags.doorOpen ? '门开着，地板上的风从门洞两边相接。' : '门已合上。门楣外沿仍能落定，等下一次脚步回来。' };
    if (targetId === 'stairs') return { text: '楼梯在转角向下延伸，扶手上的漆被手掌磨亮了。' };
  }
  if (room === 'dorm') {
    if (targetId === 'desk') {
      if (flags.emptyDesks) return {
        text: '四张桌子都空了。书脊磨出的浅痕留在原处，窗外的光还照进来。',
        memory: { id: 'ch4.empty-desks', branch: 'aftermath' },
      };
      return { text: flags.curtainRemoved ? '毕业表格摊在桌边，台灯躺在折好的衣服旁。' : '桌上仍放着本学期常用的书，线从桌角垂到插座。' };
    }
    if (targetId === 'bed') return { text: flags.sheetFolded ? '叠好的床单放在箱上，床栏后面露出浅一点的墙。' : flags.curtainRemoved ? '上铺的帘子拆下了，梯子前还留着落脚的地方。' : '护栏后还垂着床帘。床下的桌子保留着原来的位置。' };
    if (targetId === 'coat') return { text: flags.coatReady ? '薄外套放稳在书架近旁。袖口翻起，内侧有一道可以贴住的折边。' : '衣料还在收拾的人手边。等放稳以后，才适合靠近。' };
    if (targetId === 'window') return { text: '窗外还是原来的邻楼。散射光越过床栏，照到桌边。' };
    if (targetId === 'door') return { text: '箱子移到门侧，通向走廊的地面已经空出来。' };
  }
  if (room === 'room') {
    if (targetId === 'window') return { text: flags.curtainHalf ? '窗帘拉过一半，另一半留着光和院子里的生活声。' : flags.curtainAdded ? '帘子已经洗软。风从窗缝进来，布边轻轻抬起。' : flags.windowOpen ? '窗扇开着。院子的风经过桌边，往通道深处去。' : '窗子关着，旧窗扣有一点松。玻璃外是院子和另一排窗。' };
    if (targetId === 'table') {
      if (flags.cupsClean) return { text: '杯口朝下，干布上多了三个小圈。桌边还留着明早放碗的位置。' };
      if (flags.keyPlaced && flags.keysTogether && stage.act <= 2) return {
        text: '新添的出租屋钥匙和家里的旧钥匙，穿在同一个圆环上。',
        memory: { id: 'ch4.new-key', branch: 'aftermath' },
      };
      if (flags.guestsSeated) return { text: '三副碗筷围着桌子。汤推到中间，每个人伸手都够得着。' };
      if (flags.tableMoved) return { text: flags.stoolBorrowed ? '桌子往屋里挪开了一段。两把椅子和一只方凳留出三个人的地方。' : '桌子已经移到聚餐的位置，木椅和折椅留在两侧。' };
      return { text: flags.tableTapeWorn ? '旧桌角的透明胶带卷起了一点，下面还是那处磕碰。' : '桌角贴着透明胶带。桌面靠窗，通向屋门的一侧留着路。' };
    }
    if (targetId === 'coat') return { text: flags.coatReady ? '外套在原处放稳，袖边靠近桌沿。可以先贴住，再确认随行。' : '外套挂在门旁，折缝里留着一点缓慢的风。' };
    if (targetId === 'bed') return { text: flags.bedMade ? '床单四角塞好了，枕头靠墙，充电线顺着床脚垂下。' : '床铺还没有展开，纸箱旁能看见装着床单的袋子。' };
    if (targetId === 'book') return { text: flags.bookMoved ? '原来放在桌边的书已搬到窄架上，书脊上的磨痕还认得出。' : '这本书放在远离窗缝和水杯的一侧，书脊靠着墙。' };
    if (targetId === 'shelf') {
      if (flags.shelfAdded && flags.foldChair) return {
        text: '窄书架在窗边，折椅平时靠在门后。常用的书留在下层，桌面渐渐空出一块。',
        memory: { id: 'ch4.room-familiar', branch: 'aftermath' },
      };
      return { text: '窗边还没有架子。几本书先叠放在桌上，空处留给碗和材料。' };
    }
    if (targetId === 'chair') return { text: flags.stoolBorrowed ? '借来的方凳靠着床侧，木椅与折椅分在桌子另外两边。' : flags.foldChair ? '木椅沿用至今。门后多的折椅，需要时可以拿出来。' : flags.cartonBent ? '屋里只有一把椅子。纸箱一角塌了，面包包装已经收起。' : '一把木椅放在桌边。空纸箱暂时合着，放在床脚。' };
    if (targetId === 'bowl') {
      if (flags.thirdBowl && stage.act === 5) return {
        text: '平时少用的第三只碗也拿出来了，和另两只放在一起。',
        memory: { id: 'ch4.third-bowl', branch: 'aftermath' },
      };
      return { text: '两个碗已经洗净，等着下一顿饭。' };
    }
  }
  if (room === 'kitchen') {
    if (targetId === 'side-view') return { text: flags.repairerPresent ? '从开口侧面，能看见柜门边缘和工具的去向；俯下的肩背仍遮着一部分手。' : stage.id === 'lunch' ? '从开口侧面看进去，洗菜的手在肩背旁显出来。拿碗的人先退到通道，再侧身进去。' : '开口侧面留着一小片空处。漂在这里能换个角度，附近的干燥柜沿仍可落定。' };
    if (targetId === 'window') return { text: flags.westWind ? '气窗又推开一点，微西风从这里进来，经通道流向主窗。' : '西侧气窗开着细缝。主窗来的空气经过小厨房，从这里出去。' };
    if (targetId === 'fridge') {
      if (flags.mealBox) return {
        text: '台下小冰箱里放着扣好的饭盒。米饭分好了，留着明天带走。',
        memory: { id: 'ch4.tomorrow-meal', branch: 'aftermath' },
      };
      return { text: flags.mealTaken ? '饭盒原来的位置空着。后来添的几只盒子叠在一边。' : '小冰箱嵌在台下，门旁还留着取放东西的空处。' };
    }
    if (targetId === 'sink') {
      if (flags.waterTested) return { text: '龙头修好了，池边已经擦干。等一会儿，也没有下一滴。' };
      if (flags.waterOff) return { text: flags.basinUnderTap ? '厨房进水已经关闭，盆仍放在龙头下方的水池里。' : '厨房支路关着。龙头和柜门保持刚才的状态。' };
      if (flags.dripping) return { text: flags.basinUnderTap ? '一滴落进盆里，过一会儿，又一滴。' : '龙头关紧了，水池里仍隔一会儿响一下。' };
      return { text: flags.foodCooked ? '盘子沿池边放好。锅里剩下的饭还在慢慢放凉。' : '水池下方是厨房的进水阀，卫浴使用另一条支路。' };
    }
    if (targetId === 'counter') {
      if (flags.thirdBowl) return {
        text: '碗从架子里拿齐了。第三只平时少用，碗沿也是干净的。',
        memory: { id: 'ch4.third-bowl', branch: 'aftermath' },
      };
      if (flags.washerChanged) return { text: flags.basinClean ? '旧垫圈留在纸巾上，细口已经裂开。工具收好了，柜底也擦干。' : '纸巾上放着旧垫圈，盆先移在旁边，新的垫圈已经装上。' };
      return { text: flags.kitchenReady ? '杯子、小锅和碗沿着干燥台面放好，门边柜沿留着一条窄窄的落点。' : '靠门的柜沿是干燥的，气窗在更里面。高处能看见锅沿和人的肩背。' };
    }
  }
  if (room === 'bath' && targetId === 'cup') return { text: flags.waterOff ? '杯子在这里洗净。厨房阀门关着，这边仍有独立的水声。' : '卫浴门口的短台沿保持干燥，水管声从里面传来。' };
  if (room === 'office') {
    if (targetId === 'paper') return { text: flags.papersDelivered ? '材料交走了，废纸已经收好。桌边留着薄本子。' : '从桌角能看见纸边和钉脚，漂到桌面上方，才能看清纸角留下的针孔。' };
    if (targetId === 'paper-view') {
      if (flags.papersDelivered) return { text: '材料已经交走。废钉随废纸收好，桌角留下新写的薄本子。' };
      if (flags.paperHoles) return {
        text: '纸角留着几组针孔。拆下的钉弯着，有一页边缘重新印过。',
        memory: { id: 'ch4.paper-holes', branch: 'aftermath' },
      };
      return { text: '样本压在桌边。纸页平放着，从浅槽里能看见侧边；漂高一些，才能看清纸面。' };
    }
    if (targetId === 'desk') return { text: flags.notebookClosed ? '薄本子合在桌角，第一页记着下次要先问清的几件事。' : flags.breadHalf ? '半个饼包回纸袋里，剩下两份材料单独放在左手边。' : '靠过道的桌角有一道浅槽，纸张和订书机摆在内侧。' };
    if (targetId === 'coat') return { text: flags.coatReady ? '外套放稳在椅背，袖边靠近桌角。包已经收好，可以随衣角回去。' : '外套留在椅背，青年还在桌边做事。' };
    if (targetId === 'neighbour') return { text: flags.lunchBreak ? '相邻椅子已经退开，杯子留在工位边上，走廊传来叫吃饭的声音。' : '相邻桌面留着对照用的样本，桌侧的插座让出来，线从边缘往下去。' };
    if (targetId === 'door') return { text: '办公室的门开着，走廊里传来打印机和远一点的脚步声。' };
  }
  if (room === 'hall' || room === 'landing' || room === 'officehall') {
    if (targetId === 'coat') return { text: '门旁的衣钩留下包带磨过的痕迹，短外套收拢在一侧。' };
    if (targetId === 'window') return { text: '固定台沿落着一条光。留在这里，也能听见近处门锁和脚步的来去。' };
    if (targetId === 'door') return { text: flags.doorOpen ? '门保持开放，两边的空气相接。' : '门已关上。外侧门楣和平台窗台都能歇下，等下一次开门。' };
  }
  return null;
}
