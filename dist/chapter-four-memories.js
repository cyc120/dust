const PREFIX = 'dust.memory.evidence.v1.';

const DETAILS = {
  'ch4.window-years': {
    aftermath: ['窗框的旧漆翘起了一小片。窗外的树叶，已经换过几次。', '季节变化后，亲自查看走廊窗框。'],
  },
  'ch4.last-sheet': {
    seen: ['垂下来的床单先被托住。等上面的人下了梯子，布面才交回去。', '在宿舍看见最后一张床单的交接。'],
  },
  'ch4.empty-desks': {
    aftermath: ['四张桌子空下来了。窗光照着原来放书的地方。', '毕业整理后，进入宿舍查看空桌。'],
  },
  'ch4.open-window': {
    seen: ['窗扇被推开。袖口松开，屋里的空气慢慢通了。', '搬入时看见开窗与衣料松开，来到窗边。'],
  },
  'ch4.one-chair': {
    seen: ['纸箱坐塌了一角。两个人停了停，又接着吃手里的面包。', '在桌边看见搬入日的短暂歇息。'],
  },
  'ch4.new-key': {
    aftermath: ['家里的钥匙旁边，新添的钥匙穿在同一个圆环上。', '交接之后，亲自查看桌上的钥匙圈。'],
  },
  'ch4.paper-holes': {
    seen: ['旧钉被拆开，纸页换过，又重新核对了一遍。桌边留下弯了的钉。', '在工位看见拆钉、换页与复查。'],
    aftermath: ['纸角上留着几组针孔，拆弯的订书钉放在旁边。', '来到纸面上方，亲自查看针孔与废钉。'],
  },
  'ch4.half-bread': {
    seen: ['饼袋打开，又重新包起。里面还留着半个饼。', '午间在工位附近看见半个饼被包好。'],
  },
  'ch4.time-to-leave': {
    heard: ['“今天还有别的吗？”“今天这些做完就行。明早再来。”本子合上，放到桌角。', '在办公区听见交付后的问答，见到本子合上。'],
  },
  'ch4.tomorrow-meal': {
    seen: ['饭盛进盒子，盖扣好。冰箱里，留下一份明天的饭。', '在厨房看见分装和饭盒放入冰箱。'],
    aftermath: ['盒盖已经扣好，冰箱里放着一份明天的饭。', '亲自查看已收好的饭盒。'],
  },
  'ch4.came-back': {
    heard: ['门关上后，脚步又近了。“差点忘了。”冰箱门开了，又关上。', '次晨听见折回的脚步、说话与冰箱开合。'],
  },
  'ch4.room-familiar': {
    aftermath: ['书从桌面搬上了架子。折椅靠在门后，都有了常放的位置。', '添置之后，亲自查看书架与折椅。'],
  },
  'ch4.water-stops': {
    heard: ['最后一滴落进盆里。等了一会儿，水池没有再响。', '维修试水结束时，听见最后一滴和随后的安静。'],
  },
  'ch4.third-bowl': {
    heard: ['电话里商量好了来的日子。柜门打开，又取出一只碗。', '听见家人探访的安排。'],
    aftermath: ['原来的两只碗旁边，又放了一只。', '亲自查看为来访取出的第三只碗。'],
  },
  'ch4.wait-at-table': {
    seen: ['筷子拿起，又放下。“马上。”汤在桌角放稳，人终于坐齐。', '在饭桌边看见等待，直到汤放稳。'],
  },
  'ch4.tomorrow-guests': {
    closing: ['明早，桌边还有人来。', '在来访日的夜里，主动确认结章并读完旁白。'],
  },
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

// The shared book can describe fourth-chapter evidence from any chapter page.
export function readChapterFourDetail(id, storage = browserStorage()) {
  if (!Object.hasOwn(DETAILS, id)) return null;
  const evidence = Object.create(null);
  readFacts(storage, DEFAULT_BRANCHES, evidence);
  return describe(id, evidence);
}

export function createChapterFourMemories({ api, branches = DEFAULT_BRANCHES, storage = browserStorage() } = {}) {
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
