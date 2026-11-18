const PREFIX = 'dust.memory.evidence.v1.';

export const FIVE_MEMORY_ITEMS = [
  {
    "id": "ch5.borrowed-again",
    "name": "又借一回",
    "line": "方凳擦干净，又在桌边放稳。",
    "how": "在早餐前看见三只杯子摆好，或近看桌边座位。",
    "icon": "ch4.one-chair"
  },
  {
    "id": "ch5.porridge",
    "name": "粥还烫着",
    "line": "先吃吧，来得及。",
    "how": "在桌边看见或听见一家人慢慢吃早饭。",
    "icon": "ch4.wait-at-table"
  },
  {
    "id": "ch5.safe-arrival",
    "name": "到家了",
    "line": "电话里说到了，空袋还放在椅边。",
    "how": "送行后在近处听见报平安。",
    "icon": "thisEnd"
  },
  {
    "id": "ch5.door-marks",
    "name": "门边的刻痕",
    "line": "最高的一道铅笔线，已经淡了一点。",
    "how": "返乡时经过门边，或后来近看旧刻痕。",
    "icon": "lastMark"
  },
  {
    "id": "ch5.usual-place",
    "name": "放在顺手的地方",
    "line": "这个留在这儿，我拿惯了。",
    "how": "在厨房听见商量，或查看重排后的常用物。",
    "icon": "rice"
  },
  {
    "id": "ch5.sheet-corners",
    "name": "找齐四个角",
    "line": "布面鼓起一点，两双手便等那阵风过去。",
    "how": "看两人叠床单，或查看收好的布面。",
    "icon": "ch4.last-sheet"
  },
  {
    "id": "ch5.old-box",
    "name": "衣柜下层",
    "line": "木车从旧盒里取出来，轮子上还有旧日的木色。",
    "how": "看见开盒，或后来近看取出的木车。",
    "icon": "car"
  },
  {
    "id": "ch5.two-hands",
    "name": "两双手",
    "line": "一人扶住车身，另一人将松动的轴端压回。",
    "how": "在旧卧室看见修轴，或听见做车时的往事。",
    "icon": "wheel"
  },
  {
    "id": "ch5.pale-wall",
    "name": "家具后面的浅墙",
    "line": "东西搬开，墙上露出一块浅色。",
    "how": "旧屋腾空时看墙面，或查看留下的压痕。",
    "icon": "ch4.empty-desks"
  },
  {
    "id": "ch5.elevator",
    "name": "电梯停在这一层",
    "line": "水杯从箱里取出来，在新桌上放稳。",
    "how": "随搬家到长辈新居，在桌边留意家人听到电梯声时的停顿。",
    "icon": "door"
  },
  {
    "id": "ch5.car-on-shelf",
    "name": "一个新的位置",
    "line": "木车停在架上，车头朝着房间。",
    "how": "看见安放木车，或亲自查看架上的车。",
    "icon": "car"
  },
  {
    "id": "ch5.work-page",
    "name": "写过批注的一页",
    "line": "纸页转近一点，做过的记录留给后来的人。",
    "how": "交接时留意两双手与那一页纸。",
    "icon": "ch4.paper-holes"
  },
  {
    "id": "ch5.cup-home",
    "name": "杯子带回家",
    "line": "杯子洗净，放到早饭桌边。",
    "how": "看见工作杯返家，或后来查看它的新位置。",
    "icon": "cup"
  },
  {
    "id": "ch5.slow-morning",
    "name": "今天可以慢一点",
    "line": "手在衣服上停了停，人又靠回枕头。",
    "how": "在卧室看见退休后的第一个清晨。",
    "icon": "alarmThree"
  },
  {
    "id": "ch5.familiar-knock",
    "name": "熟悉的敲门声",
    "line": "脚步停在门口，已经知道是谁来了。",
    "how": "听见邻居来访，或在往后的日子近看熟悉的门框。",
    "icon": "door"
  },
  {
    "id": "ch5.wheel-turns",
    "name": "木轮又转了一下",
    "line": "膝上的软布托着车身，轮轴在手里转稳。",
    "how": "在老人近旁看完修轮轴。",
    "icon": "wheel"
  },
  {
    "id": "ch5.small-hand",
    "name": "光里的一只小手",
    "line": "孩子合拢手，又摊开。木车还在脚边。",
    "how": "试车时看见孩子在光里伸手。",
    "icon": "hand"
  },
  {
    "id": "ch5.cup-nearer",
    "name": "水杯移近一点",
    "line": "杯底的小圈留在原处，把手已经更近了。",
    "how": "看见挪杯，或后来查看靠近手边的水杯。",
    "icon": "cup"
  },
  {
    "id": "ch5.open-box",
    "name": "盒盖还在旁边",
    "line": "木车放进软布，盒口仍开着。",
    "how": "整理时看见安放木车，或近看敞开的盒子。",
    "icon": "suitcase"
  },
  {
    "id": "ch5.long-day",
    "name": "长日",
    "line": "风又经过了那扇窗。",
    "how": "在最后的实际承托上，确认最终停留。",
    "icon": "stars"
  }
];

const DETAILS = {
  "ch5.borrowed-again": {
    "seen": [
      "三只杯子翻正，各在座位近侧。方凳又放在桌边。",
      "你在早餐前看到杯子摆好，桌边留出三个人的位置。"
    ],
    "aftermath": [
      "方凳放在桌边，干净的凳面与另两张座具一样靠近桌沿。",
      "你查看了早餐前摆好的三张座具。"
    ]
  },
  "ch5.porridge": {
    "seen": [
      "手机扣回桌上，主人拉近椅子，在粥碗前坐下。",
      "你在桌边看见主人放下手机，坐下来吃早饭。"
    ],
    "heard": [
      "“先吃吧，来得及。”",
      "你在桌边听见了这句催人安心吃早饭的话。"
    ]
  },
  "ch5.safe-arrival": {
    "heard": [
      "电话那边说“进门了。箱子也放好了。”",
      "送行以后，你在近处听见了这次报平安。"
    ]
  },
  "ch5.door-marks": {
    "seen": [
      "最高的一道铅笔线，已经淡了一点。",
      "返乡进门时，你在门边看到了旧刻痕。"
    ],
    "aftermath": [
      "最高的一道铅笔线已经淡了，旧漆上的细小断处还在。",
      "你靠近门套，查看了留在原处的身高刻痕。"
    ]
  },
  "ch5.usual-place": {
    "heard": [
      "“这个留在这儿，我拿惯了。”",
      "你在厨房听见家人商量锅碗放在哪里顺手。"
    ],
    "aftermath": [
      "重锅收在台下柜，常用碗仍在顺手的那一格。",
      "你查看了柜子里已经摆好的锅碗。"
    ]
  },
  "ch5.sheet-corners": {
    "seen": [
      "布边找齐，两双手接住折好的床单。",
      "你看见两个人将边角对齐，接稳同一叠床单。"
    ],
    "aftermath": [
      "床单折好搭在椅背上，布边对齐，衣夹收在篮里。",
      "你在移门旁查看了收好的床单与衣夹。"
    ]
  },
  "ch5.old-box": {
    "seen": [
      "衣柜下层的小盒打开，旧纸里露出一辆木车。",
      "你看见旧盒被拉出来，木车仍留着磨亮的边缘。"
    ],
    "aftermath": [
      "旧纸敞在盒里，纸角还留着轮子压过的浅印。",
      "你查看了衣柜下层已经打开的盒子。"
    ]
  },
  "ch5.two-hands": {
    "seen": [
      "一人扶住车身，另一人将松动的轴端压回。",
      "你在旧卧室近旁，看见两双手一起紧好轮轴。"
    ],
    "heard": [
      "“这边轮子大一点。那时候工具不齐。”",
      "你在旧卧室听见家人讲起做木车时的工具。"
    ]
  },
  "ch5.pale-wall": {
    "seen": [
      "空出的墙边，旧踢脚线一直延伸到门口。",
      "你在搬空一部分的旧屋，看到原先被挡住的墙边。"
    ],
    "aftermath": [
      "浅墙与旧踢脚线露在空处，地板还留着家具脚的压痕。",
      "你近看了旧家具留下的墙面浅色与地板压痕。"
    ]
  },
  "ch5.elevator": {
    "seen": [
      "新居桌边，家人朝门外转了转头，又继续拧干抹布。",
      "你在新居桌旁，看见家人听到电梯声后的短暂停顿。"
    ]
  },
  "ch5.car-on-shelf": {
    "seen": [
      "木车在书架上放稳，车头朝着房间。",
      "你在近处看见木车放到新的架面上。"
    ],
    "aftermath": [
      "木车停在书架上，车头朝着房间，两侧木轮仍有一点大小差。",
      "你查看了架上的木车与轮轴。"
    ]
  },
  "ch5.work-page": {
    "seen": [
      "纸页转近一点，边上较早的记录露在手旁。",
      "你在桌边看见主人找到那一页旧记录。"
    ],
    "heard": [
      "“前面试过一次，结果记在这里。”",
      "你在交接桌近处，听见主人说明旧记录留给后来人的用处。"
    ]
  },
  "ch5.cup-home": {
    "seen": [
      "工作杯放到早饭桌边，这次留在家里。",
      "你看见工作杯在早饭桌边放稳。"
    ],
    "aftermath": [
      "工作杯留在早饭桌边，杯沿干净，布袋已经收好。",
      "你近看了工作杯在家里的新位置。"
    ]
  },
  "ch5.slow-morning": {
    "seen": [
      "手在衣服上停了停，人又靠回枕头。",
      "你在卧室近处，看见手停在布面上，人坐了一会儿又靠回去。"
    ]
  },
  "ch5.familiar-knock": {
    "heard": [
      "门外两声敲门，隔一下，又轻轻一声。",
      "你在门边听见邻居来访时的敲门节奏。"
    ],
    "aftermath": [
      "那扇常有人来敲的门，留着一道可以安静落定的边缘。",
      "你在熟悉的门框边停留，近看了这一道边缘。"
    ]
  },
  "ch5.wheel-turns": {
    "seen": [
      "膝上的软布托着车身，老人又拨了一次木轮。",
      "你看见孩子挪近手扶住车头，老人再拨了一次轮子。"
    ]
  },
  "ch5.small-hand": {
    "seen": [
      "孩子合拢手，又摊开。木车还在脚边。",
      "试车时，你看见孩子把手伸进近处的光里。"
    ]
  },
  "ch5.cup-nearer": {
    "seen": [
      "来客坐着说话，水杯挪到小几更近的一侧。",
      "你看见水杯被移近，停在离手更近的地方。"
    ],
    "aftermath": [
      "水杯在小几近边，旧的杯底小圈还在旁边。",
      "你查看了靠近手边的水杯，以及旁边留下的杯底小圈。"
    ]
  },
  "ch5.open-box": {
    "seen": [
      "软布托稳车轮，木车留在敞开的盒子里。",
      "你看见木车在铺好软布的盒中放稳。"
    ],
    "aftermath": [
      "木车安稳地放在软布上，盒口敞着，盖子留在旁边。",
      "你靠近查看了桌上的敞口纸盒与其中的木车。"
    ]
  },
  "ch5.long-day": {
    "closing": [
      "风又经过了那扇窗。",
      "在最后的实际承托上，确认最终停留。"
    ]
  }
};

const DEFAULT_BRANCHES = Object.fromEntries(Object.entries(DETAILS).map(([id, branches]) => [id, Object.keys(branches)]));
const positiveTime = value => Number.isFinite(Number(value)) && Number(value) > 0;
const valid = (branches, id, branch) => Object.hasOwn(branches, id) && branches[id].includes(branch);

function browserStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

function readFacts(storage, branches, evidence) {
  if (!storage) return;
  try {
    const length = storage.length;
    for (let index = 0; index < length; index++) {
      const key = storage.key(index);
      if (!key?.startsWith(PREFIX)) continue;
      try {
        const pair = JSON.parse(decodeURIComponent(key.slice(PREFIX.length)));
        if (!Array.isArray(pair) || pair.length !== 2) continue;
        const [id, branch] = pair;
        if (!valid(branches, id, branch) || !positiveTime(storage.getItem(key))) continue;
        (evidence[id] ??= new Set()).add(branch);
      } catch { /* Each independent fact can be recovered separately. */ }
    }
  } catch { /* Evidence already encountered in this page stays available. */ }
}

function describe(id, evidence) {
  const entries = DETAILS[id];
  if (!entries || !evidence[id]?.size) return null;
  const branches = [...evidence[id]].filter(branch => entries[branch]);
  if (!branches.length) return null;
  const preferred = branches.find(branch => branch === 'seen' || branch === 'heard') || branches[0];
  return { description: entries[preferred][0], encounter: branches.map(branch => entries[branch][1]).join(' '),
    signature: branches.slice().sort().join('|') };
}

// The shared book can describe fifth-chapter evidence from any chapter page.
export function readChapterFiveDetail(id, storage = browserStorage()) {
  if (!Object.hasOwn(DETAILS, id)) return null;
  const evidence = Object.create(null);
  readFacts(storage, DEFAULT_BRANCHES, evidence);
  return describe(id, evidence);
}

export function createChapterFiveMemories({ api, branches = DEFAULT_BRANCHES, storage = browserStorage() } = {}) {
  const allowed = Object.fromEntries(Object.entries(branches)
    .filter(([id, values]) => Object.hasOwn(DETAILS, id) && Array.isArray(values))
    .map(([id, values]) => [id, values.filter(branch => Object.hasOwn(DETAILS[id], branch))]));
  const evidence = Object.create(null);
  let syncing = false;

  function store(id, branch) {
    if (!storage) return;
    try {
      const key = PREFIX + encodeURIComponent(JSON.stringify([id, branch]));
      if (!positiveTime(storage.getItem(key))) storage.setItem(key, String(Date.now()));
    } catch { /* The chapter snapshot and in-page evidence remain usable. */ }
  }

  function sync(incoming = null) {
    if (syncing) return snapshot();
    syncing = true;
    try {
      if (incoming && typeof incoming === 'object') {
        for (const [id, values] of Object.entries(incoming)) {
          if (!Array.isArray(values)) continue;
          for (const branch of values) {
            if (valid(allowed, id, branch)) (evidence[id] ??= new Set()).add(branch);
          }
        }
      }
      readFacts(storage, allowed, evidence);
      for (const [id, values] of Object.entries(evidence)) {
        for (const branch of values) store(id, branch);
        api?.unlock(id, { silent: true });
      }
      api?.refresh?.();
      return snapshot();
    } finally { syncing = false; }
  }

  function record(id, branch) {
    if (!valid(allowed, id, branch)) return false;
    readFacts(storage, allowed, evidence);
    const values = evidence[id] ??= new Set();
    const fresh = !values.has(branch);
    values.add(branch);
    store(id, branch);
    api?.unlock(id, { silent: !fresh });
    api?.refresh?.();
    return fresh;
  }

  function snapshot() {
    return Object.fromEntries(Object.entries(evidence).map(([id, values]) => [id, [...values].sort()]));
  }

  const changed = event => {
    if (event.key === null || event.key?.startsWith(PREFIX)) sync();
  };
  const restored = () => sync();
  const visible = () => { if (!document.hidden) sync(); };
  window.addEventListener('storage', changed);
  window.addEventListener('pageshow', restored);
  document.addEventListener('visibilitychange', visible);
  sync();
  return {
    record, sync, evidence: snapshot,
    detail(id) { readFacts(storage, allowed, evidence); return describe(id, evidence); },
    dispose() {
      window.removeEventListener('storage', changed);
      window.removeEventListener('pageshow', restored);
      document.removeEventListener('visibilitychange', visible);
    },
  };
}
