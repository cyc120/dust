// 第三章 · 远方。锚点与画面共享，事件按时间发生，观察不等于替人物行动。
import { ANCHORS } from './chapter-three-geometry.js?v=ch3-fix2-20261113';

export const HEART_LINE = '原来，远方也有这样的早晨。';
export const ENDING_LINE = '明天，还从这里出门。';
export const EXTRA_MEMORIES = {
  heart: { act: 1, title: HEART_LINE, quote: '停了一会儿，一口气才轻轻呼出来。' },
  ending: { act: 5, title: ENDING_LINE, quote: '光刚好移到这里。' },
};

const n = text => ({ text });
const y = text => ({ speaker: '青年', text });
const r = text => ({ speaker: '室友', text });
const f = text => ({ speaker: '家里人', text });
const p = text => ({ speaker: '电话那头', text });
function moment(act, id, at, phase, label, action, lines, detail) {
  const { anchor = id, quote, title = label, ...rest } = detail;
  return {
    id, ...ANCHORS[act][anchor], at, phase, label, action, lines,
    effects: {}, requires: [], ...rest,
    memory: { title, quote },
  };
}
const panel = (id, title, scene, lines) => ({ id, title, scene, lines });

export const ACTS = [
  {
    id: 'act1', kicker: '离家前夕', title: '箱子总差一点', place: '原来的家',
    time: '初秋 · 前夜至清晨', phase: 'night', dark: true, advanceAt: 138,
    initialEffects: { packed: false, morning: false, breakfastReady: false, homeKeyTaken: false, cuffReady: false, attached: false, leaving: false, callActive: false },
    start: ANCHORS[0].start,
    opening: [n('几个月前摊在饭桌上的学校资料收进了书架，报到通知压在手机下面。'), n('离家前一晚，行李箱摊开了。明早要坐的车次，已经看过好几遍。')],
    objective: '看看临走前，屋里还有什么没放好。',
    doneObjective: '外套还在椅背上。准备好后，再随行出发。',
    rest: null,
    close: '外套搭在臂弯里，钥匙已经收好。',
    transition: '门合上了。箱子提过楼梯转角，换了一只手。',
    ambient: [
      n('窗下的书桌空出了一小块。透明袋压在手机下面。'),
      n('旧课本还留在书架上，几张纸的边角已经卷了。'),
      n('门边的铅笔短线深浅不一，有几道已经很淡。'),
    ],
    moments: [
      moment(0, 'suitcase', 4, 'night', '箱子拐角', '靠近箱子', [
        n('有人抱着一条厚毯子进来。'),
        f('这个也带上。'), y('放不下了。那边能买。'), f('第一天就去找，来得及吗？'),
        n('毯子先放到床上。箱盖被压下去，拉链走到拐角，停住了。两只手又把箱子掀开。'),
      ], { quote: '放不下了。那边能买。', title: '箱子总差一点', afterText: '箱子的拐角还鼓着。厚毯子留在床上。' }),
      moment(0, 'blanket', 28, 'night', '床边的厚衣', '看看留下的衣服', [
        y('这几件先拿出来吧。天冷了再寄。'), f('寄过去也要钱。'), y('带不动也没办法。'),
        n('最厚的那件被抽出来，薄衣叠回箱里。'), f('先看那边什么天气。别一下全买了。'), y('知道。'),
      ], { quote: '带不动也没办法。', title: '先留下厚衣', requires: ['suitcase'], afterText: '厚衣折在毯子旁，箱盖比刚才平了一点。' }),
      moment(0, 'pack', 52, 'night', '合上的箱子', '在箱角停留', [
        n('压着箱盖的手伸向拉链。'), y('我来吧。'), n('那只手停了一下，松开了。'),
        n('箱子合上、竖起。提起来试了试，又换一只手。'),
      ], { quote: '我来吧。', title: '自己试着提起来', requires: ['blanket'], effects: { packed: true }, afterText: '拉链合好了，箱子立在门边。' }),
      moment(0, 'morning', 76, 'morning', '清晨的窗', '看看天色', [
        n('再醒来，尘埃仍在昨夜落定的地方。窗外还没亮透。'), n('厨房的灯先亮了，走廊里传来碗沿轻碰的声音。'),
      ], { quote: '厨房的灯先亮了，走廊里传来碗沿轻碰的声音。', title: '早起的灯', requires: ['pack'], restRequired: true, rest: { ...ANCHORS[0].rest, label: '衣柜顶', action: '落定，等天亮' }, effects: { morning: true }, afterText: '厨房的灯亮着，早餐已经盛好。' }),
      moment(0, 'marks', 82, 'morning', '门边的刻痕', '看看旧刻痕', [
        n('卧室门开着，门边的身高刻痕露在微明的光里。'), n('最后一道上面，没有再添新的。'),
      ], { quote: '最后一道上面，没有再添新的。', title: '最后一道刻痕', requires: ['morning'], afterText: '那几道旧痕仍留在门边，最高的一道已经很久没有变化。' }),
      moment(0, 'breakfast', 96, 'morning', '桌上的材料袋', '听清晨的提醒', [
        n('门外有碗沿轻碰的声音。材料袋递到桌边，外套仍搭在椅背上。'),
        f('证件呢？'), y('在包里。'), f('拿出来看一眼。'),
        n('透明袋抽出来一半，里面的卡片露出一个角，又放回去。'),
        f('面包放外面，别压在底下。'), y('车上有卖的。'), f('先带着。'),
      ], { quote: '先带着。', title: '面包在外面', requires: ['marks'], effects: { breakfastReady: true }, afterText: '透明材料袋和面包已收进背包，外套仍在椅背上。' }),
      moment(0, 'homeKey', 116, 'morning', '旧钥匙', '看看手里的钥匙', [
        n('门边的人摸了摸口袋，拿出家里的钥匙。'), y('这把还用带吗？'), f('带着。'), n('钥匙重新放回口袋。'),
      ], { quote: '带着。', title: '家里的钥匙', requires: ['breakfast'], effects: { homeKeyTaken: true }, afterText: '家里的那把钥匙已经收进口袋。' }),
      moment(0, 'cuff', 132, 'morning', '外套袖口', '在袖口边停一会儿', [
        n('有人回头检查了一遍灯。出门前的东西又点过一遍。'), n('外套仍搭在椅背上，拉杆已经升起来。'),
      ], { quote: '外套仍搭在椅背上，拉杆已经升起来。', title: '从这扇门出发', requires: ['homeKey'], effects: { cuffReady: true }, afterText: '外套还在椅背上，出门前的检查已经做完。' }),
    ],
    leave: {
      ...ANCHORS[0].cuff, label: '随衣角出发', action: '在袖口落定，随行出门',
      effects: { attached: true },
      lines: [n('袖口轻轻垂下，尘埃贴进一道折缝。'), y('走吧。'), n('手臂经过走廊，越过门槛。门在身后合上了。')],
    },
    outroPanels: [
      panel('home-station', '小镇车站 · 进站口', 'station', [
        n('箱轮过了一条地砖缝，停在进站口。家里人把扶着箱子的手收回去。'),
        f('就送到这儿了。到了说一声。'), y('嗯。'), f('中间换车，别只顾着看手机。'),
        y('不换。这趟一直坐到。'), f('……对，一直坐到。面包在外面，别忘了。'),
      ]),
      panel('hard-seat-night', '硬座车厢 · 夜里', 'train', [
        n('过了闸机和站台，箱子横放进座位下。旁边有人入座，青年收了收腿。'),
        n('面包袋打开，又折好。窗外一点点暗下去，车厢的灯整夜亮着。'),
        n('人靠着椅背断续打盹，把外套披到肩上。尘埃在袖口的折缝里落定。'),
      ]),
      panel('dawn-arrival', '次日清晨 · 出站', 'arrival', [
        n('天将亮时，列车抵达求学的城市。背包背好，箱子从座位下取出来。'),
        n('外套穿上身，青年带齐行李，经出站通道走到广场。'),
        n('公交牌上写着首班时间，车还没来。步道转过站房一角，视野忽然打开。'),
      ]),
    ],
  },
  {
    id: 'act2', kicker: '次日黎明 · 等首班公交', title: '先往哪边走', place: '站外公共步道',
    time: '初秋 · 日出前后', phase: 'dawn', dark: true, advanceAt: 68, gazeDuration: 64,
    initialEffects: { attached: true, leaving: false, dawnSeen: false, callActive: false },
    start: ANCHORS[1].start,
    opening: [n('箱轮停住了。隔着浅沟和牧场围栏，草地一直延伸到东方。')],
    objective: '站在这里，慢慢看一会儿。', doneObjective: '想再多看一会儿，也来得及。',
    rest: null, close: '', transition: '手重新握住拉杆，继续前往公交候车区。',
    ambient: [
      n('近处的草尖还带着露水，远处留着一层很浅的晨霭。'),
      n('身后有汽车低低的怠速声。保洁的扫帚轻轻擦过地面。'),
      n('围栏外缘仍有一点步道留在视野下方，箱子就在脚旁。'),
    ],
    moments: [
      moment(1, 'sheep', 5, 'dawn', '草浪里的羊', '停步看草浪', [
        n('风从草原深处过来，一道草浪慢慢展开。'), n('草叶俯下去，露出几团白色的羊背。'),
        n('两只羊挨着低头吃草，草重新立起，轻轻遮住它们的腿。'),
      ], { quote: '草叶俯下去，露出几团白色的羊背。', title: '草浪里的羊', afterText: '羊群还在围栏内，草叶随着风轻轻低伏。' }),
      moment(1, 'cows', 23, 'dawn', '缓坡上的牛', '看向远处的缓坡', [
        n('更远处，几头深褐色的牛散在缓坡上。'), n('原先像几块深色的石头，其中一头慢慢抬起头，耳朵动了动，又继续吃草。'),
      ], { quote: '更远处，几头深褐色的牛散在缓坡上。', title: '缓坡上的牛', requires: ['sheep'], afterText: '牛仍在更远的缓坡上，深色的轮廓偶尔动一下。' }),
      moment(1, 'herder', 35, 'dawn', '远处看羊的人', '看向圈栏附近', [
        n('远处的圈栏旁，一个看护羊群的人慢慢走着。'), n('牛羊在栏内分散活动，步道和车行道留在另一边。'),
      ], { quote: '远处的圈栏旁，一个看护羊群的人慢慢走着。', title: '这里也有普通的清晨', requires: ['cows'], afterText: '看护者慢慢跟着羊群，没有往步道这边来。' }),
      moment(1, 'sun', 48, 'dawn', '东方天际', '静静望向东方', [
        n('东方的天际亮了一线。'), n('太阳的上沿从草原尽头缓缓升起。'),
        n('草穗、牛背和羊毛的外缘先亮了，朝向这边的一面仍是柔和的暗色。'),
        n('露水接住一点金色，整片草地一点点暖起来。'),
      ], { quote: '太阳的上沿从草原尽头缓缓升起。', title: '草原日出', requires: ['herder'], effects: { dawnSeen: true }, afterText: '太阳仍贴着远处的地势，光只把草穗和动物的边缘照亮。' }),
    ],
    heart: {
      ...ANCHORS[1].heart, label: '再停留一会儿', action: '再看一会儿',
      lines: [n('视线停在那里。抓着背包带的手慢慢松开。'), n('停了一会儿，一口气才轻轻呼出来。')],
    },
    leave: {
      ...ANCHORS[1].leave, label: '继续去大学', action: '回到候车区',
      lines: [n('公交车从远处缓缓驶向候车区。'), n('手重新握住行李箱的拉杆。晨光落在袖口上。')],
    },
    outroPanels: [
      panel('city-bus', '首班公交 · 进城', 'bus', [
        y('去这所学校，是在这里坐车吗？'), n('同站的人看了看手机上的地图，指向路口对面。'),
        n('青年拉着箱子走到斑马线前，等绿灯亮起，再跟着几双陌生的鞋走过去。'),
        n('上车时，箱子的前轮卡在门槛接缝上，身后有人顺手托了一下。'),
        y('谢谢。'), n('手机扫码付款，箱子挪到不挡门的位置。窗外从草地变成住宅，又变成刚开门的店铺。'),
      ]),
      panel('new-student-checkin', '报到日 · 校门与值班处', 'checkin', [
        n('校门口有人拿着相似的材料袋。报到信息核对过，手里多了一张楼栋和床位指引单。'),
        y('宿舍从这边走？'), n('志愿者指向前面的楼。到了楼下值班处，登记、签字，再领到钥匙。'),
      ]),
      panel('third-floor', '宿舍楼 · 三楼', 'stairs', [
        n('楼里没有电梯。箱子提上台阶，到了平台放下来换手。'),
        n('等抱着被褥的人先过去，青年才继续往三楼走。钥匙碰了一下新门锁。'),
      ]),
    ],
  },
  {
    id: 'act3', kicker: '报到日', title: '先把床铺好', place: '四人宿舍 · 三楼',
    time: '上午至中午', phase: 'day', dark: false, advanceAt: 100,
    initialEffects: { attached: false, sheetPlaced: false, bedMade: false, firstMeal: false, chargerPlugged: false, firstCallDone: false, doorOpened: true, leaving: false, leavingForMeal: false, roommateAway: false, callActive: false, mealCollected: false },
    start: ANCHORS[2].start,
    opening: [n('门向里打开。四组上床下桌，地上有拆开的纸箱，椅背搭着床垫包装。'), n('外套放上椅背，袖口翻在外面。窗缝送来一阵风，尘埃离开了衣料。')],
    objective: '从桌沿到床架，看看新放下的东西。', doneObjective: '他们去吃饭了。可以在门框上沿歇一会儿。',
    rest: { ...ANCHORS[2].rest, label: '门框上沿', action: '在门框上沿歇一会儿' },
    close: '床铺好了，充电线也接上了。', transition: '门框上的光换了许多次方向。',
    ambient: [n('窗外是一面浅色的邻楼墙，院子里停着两辆自行车。'), n('书桌上的浅杯印还在，旁边逐件放上新的东西。'), n('走廊里有人拖箱经过，轮声一直响到楼梯口。')],
    moments: [
      moment(2, 'roommate', 3, 'day', '门口的室友', '在门边停留', [
        r('这边没人，床上也空着。'), r('你先放。我这个等会儿收。'), n('有人从门后挪出自己的箱子，给来人腾出位置。'),
      ], { quote: '你先放。我这个等会儿收。', title: '先把东西放下', afterText: '门后的箱子挪开了，入口留出一条通路。' }),
      moment(2, 'outlet', 20, 'day', '桌侧的插座', '靠近桌侧', [
        n('家里的钥匙被取出来，和刚领到的房门钥匙并排放下。'), r('插座在桌子旁边。'),
        y('看见了。线掉后面了。'), r('椅子往外拉一点，我帮你拿。'), n('充电线从椅背后递出来，插头终于接上。'),
      ], { quote: '家里的钥匙被取出来，和刚领到的房门钥匙并排放下。', title: '两把钥匙', requires: ['roommate'], effects: { chargerPlugged: true }, afterText: '充电线已经接好，椅子挪开了一点。床桌还在原处。' }),
      moment(2, 'bunk', 38, 'day', '床架横杆', '靠近床架', [
        n('床单在上方抖开，一角落到梯子外面，下面的人抬手托住。'), r('这头？'), y('对，再往上递一点。'),
        n('四个角压好，中间还鼓着一条长褶。'),
      ], { quote: '四个角压好，中间还鼓着一条长褶。', title: '先把床铺好', requires: ['outlet'], effects: { sheetPlaced: true, bedMade: true }, afterText: '床单已经铺好，床中央还留着一道长褶。' }),
      moment(2, 'call', 62, 'day', '床边的视频', '听这一端的通话', [
        n('青年在床沿接通视频，把手机举起来。'), p('到了？'), y('到了。刚在铺床。'), p('住的地方怎么样？'),
        y('就这样。四个人。'), n('手机朝着枕头，再转向桌面和窗户。'), p('床够长吗？'), y('够。'),
      ], { quote: '到了。刚在铺床。', title: '到了', requires: ['bunk'], effects: { firstCallDone: true }, afterText: '枕头和床单已经放好，床边的材料袋也收拢了。' }),
      moment(2, 'meal', 94, 'day', '有人等的门口', '看看门口', [
        p('吃饭了没有？'), r('有去食堂的吗？我也没去过。'), y('现在去。'), p('那你先去吃，东西慢慢收。'),
        n('通话挂断，青年朝门口应了一声。'), y('我也去，等我一下。'),
        n('门边的人等着别人找齐手机和钥匙。出门前，一只手又伸回来，取走桌上的新钥匙。'),
      ], { quote: '我也去，等我一下。', title: '第一顿饭一起去', requires: ['call'], effects: { firstMeal: true }, afterText: '桌上的新钥匙被拿走了。房间里留着尚未拆完的箱子。' }),
    ],
  },
  {
    id: 'act4', kicker: '入学两三周', title: '灯往里转一点', place: '同一间宿舍',
    time: '夜里、次晨与周末', phase: 'night', dark: true, advanceAt: 98,
    initialEffects: { doorOpened: false, lampAdjusted: false, firstMeal: false, callActive: false, leaving: false, leavingForMeal: false, cupSteady: false, rackMoved: false, alarmOnPillow: false, roommateAway: false },
    start: ANCHORS[3].start,
    opening: [n('课表贴上桌边，床帘合了一半。有人先睡，有人还在灯下写东西。')],
    objective: '把灯边、窗前和门口都走一遍。', doneObjective: '窗台内侧留着一处可以歇息的地方。',
    rest: { ...ANCHORS[3].rest, label: '窗台内侧', action: '在窗台内侧歇一会儿' },
    close: '窗前的路空出来了一点，床帘仍留着一条缝。', transition: '秋意渐深，又下过几场雨。',
    ambient: [n('床帘留着一道窄缝，布边轻轻动了一下。'), n('书架上的课本挨着几本旧书，书脊有高有低。'), n('靠近门口，能听见走廊里有人轻轻经过。')],
    moments: [
      moment(3, 'lamp', 5, 'night', '台灯', '在灯边停留', [
        r('灯能往里转一点吗？'), y('照着你了？'), r('有一点。'), n('灯颈向下弯了弯，桌面的亮处缩小。'),
        y('这样呢？'), r('行。'),
      ], { quote: '灯颈向下弯了弯，桌面的亮处缩小。', title: '灯往里转一点', effects: { lampAdjusted: true }, afterText: '灯头已经朝里，桌面上的亮处缩小，帘子仍合着一半。' }),
      moment(3, 'cup', 28, 'night', '邻桌的水杯', '靠近桌角', [
        n('青年起身去接水，衣角挂住邻桌的杯柄。另一张桌前的室友伸手扶住杯子。'),
        r('小心，刚放这儿的。'), y('哦，谢谢。'),
      ], { quote: '小心，刚放这儿的。', title: '顺手扶住', requires: ['lamp'], effects: { cupSteady: true }, afterText: '水杯被挪到桌角里面一点，杯底安稳地贴着桌面。' }),
      moment(3, 'rack', 44, 'night', '窗前的小衣架', '看看窗前', [
        n('窗前只挂着一两件临时未干的衣服。青年经过时避开垂下的衣袖。'),
        n('小衣架向角落挪了一点，通向窗前的路宽了些。'), n('夜深了，书架顶端留着一处安静的落点。'),
      ], { quote: '小衣架向角落挪了一点，通向窗前的路宽了些。', title: '给彼此留一点位置', requires: ['cup'], effects: { rackMoved: true }, afterText: '小衣架已经靠向角落，垂下的衣袖没有挡住通路。' }),
      moment(3, 'alarm', 70, 'morning', '枕边的闹钟', '听清晨的动静', [
        n('再醒来，窗边已经泛白。闹钟响了三遍，一只手才终于摸到手机。'),
        r('你几点的课？'), y('八点。'), r('我十点。你明天能不能放枕头边，响了就关？'),
        y('……行。我今天没听见。'), n('鞋带系到一半，青年又爬上去，把手机重新放好。'),
      ], { quote: '我十点。你明天能不能放枕头边，响了就关？', title: '闹钟响了三遍', requires: ['rack'], restRequired: true, rest: { ...ANCHORS[3].shelf, label: '书架顶端', action: '落定，等天亮' }, effects: { alarmOnPillow: true }, afterText: '手机已经挪到枕头旁，闹钟停了。窗外的天亮起来。' }),
      moment(3, 'door', 92, 'weekend', '门外的轻敲', '听门边的动静', [
        n('往后的几次苏醒，闹钟仍有忘记关的时候。灯也偶尔转回原来的方向，有人提醒，隔一会儿才又低下去。'),
        n('又一次落定后醒来，是个不用赶早课的周末。门外响起两下轻敲。'),
        r('帮我开一下，钥匙压在最底下了。'), n('一只手提着洗后脱水的衣服，另一只手拿着面包。'),
        y('面包别挨着衣服，还潮着。'), r('那你先帮我拿着。'), n('面包袋递过来，袋口露出一个咬过的缺角。'),
      ], { quote: '那你先帮我拿着。', title: '门边的一点照应', requires: ['alarm'], restRequired: true, rest: { ...ANCHORS[3].shelf, label: '书架顶端', action: '落定，歇到周末' }, effects: { doorOpened: true }, afterText: '衣服袋已经放下。面包袋折好留在桌边，门还留着一条通路。' }),
    ],
  },
  {
    id: 'act5', kicker: '秋意渐深的一场雨', title: '今天不太顺', place: '宿舍',
    time: '晚间 · 19:40', phase: 'evening', dark: true, advanceAt: 146,
    // The inward lamp survives this time jump; doors, calls and meals do not.
    initialEffects: { doorOpened: false, leaving: false, leavingForMeal: false, mealCollected: false, takeoutOrdered: false, callActive: false, laptopOpen: false, assignmentSent: false, assignmentLate: false, coatWet: true, roommateAway: false, homeCallDone: false },
    start: ANCHORS[4].start,
    opening: [n('一件从楼下晾晒区收回的外套，挂在窗前的小衣架上。袖口还是潮的。')],
    objective: '在这一端听见一个不太顺利的晚上。', doneObjective: '饭已经取回来，可以到书架顶端歇一会儿。',
    rest: { ...ANCHORS[4].rest, label: '书架顶端', action: '在书架顶端歇一会儿' },
    close: '电脑合上了。饭取回来，电话也说完了。', transition: '尘埃在书架顶端，睡过了几次降温。',
    ambient: [n('窗上留着雨痕，顶灯还亮着。邻桌的椅子收在桌下。'), n('从走廊传来脚步和雨伞收拢的轻响。'), n('窗前的小衣架只挂着那一件未干的外套。')],
    moments: [
      moment(4, 'coat', 3, 'evening', '未干的外套', '看看袖口', [
        n('室友临出门看见青年捏了捏袖口，又把外套挂回去。'), r('还没干？'),
        y('昨天下午忘收了。回来自己也淋了一身。'), r('我有伞，下次出门放门口，你拿。'), y('好。'),
        n('室友带着书出了门，房间里暂时只剩青年一人。'),
      ], { quote: '昨天下午忘收了。回来自己也淋了一身。', title: '衣服也没干', effects: { coatWet: true, roommateAway: true, laptopOpen: false, callActive: false }, afterText: '那件外套挂了回去，袖口还潮着。室友已经带书出门。' }),
      moment(4, 'laptop', 22, 'evening', '桌上的电脑', '在桌边停留', [
        n('电脑打开。青年看了一会儿屏幕，把手机贴到耳边。'), y('我以为是你交。'),
        y('那最后改的那份在哪儿？'), n('对面说了一阵，手指在触摸板上停住。'),
        y('先发给我吧。我看能不能补。'), n('键盘敲起来，停下，又敲起来。'),
      ], { quote: '先发给我吧。我看能不能补。', title: '先把眼前的事处理完', requires: ['coat'], effects: { laptopOpen: true, assignmentLate: true }, afterText: '电脑旁放着充电线和手机。刚才的消息没有再响。' }),
      moment(4, 'phone', 44, 'evening', '家里来电', '听这一端的电话', [
        n('文件补发出去。电脑合上，其他人还没有回来。青年拿起饭卡，看了一眼时间，又放回去。'),
        n('点餐页面划了几下，还没选好，家里打来电话。青年接通低音量的免提，把手机放在电脑旁。'),
        p('吃了没有？'), y('……正准备吃。'), p('这么晚？'), y('刚弄完一点东西。'), p('最近怎么样？'), y('挺好的。'),
        n('人侧过身看向窗边。电话那头有水流声，随后是碗碟轻碰。'),
        y('你们刚吃完？'), p('嗯。今天菜买多了，明天还得接着吃。'),
      ], { quote: '挺好的。', title: '起初还是这么回答', requires: ['laptop'], effects: { assignmentSent: true, laptopOpen: false, callActive: true }, afterText: '电脑已合上，手机放在旁边。窗上还有几滴雨水。' }),
      moment(4, 'confide', 68, 'evening', '没有马上结束的通话', '在桌边听一会儿', [
        n('人慢慢坐正，手指沿着手机壳边缘蹭了一圈。'), y('我今天有点烦。'), p('怎么了？'),
        y('有份东西没交上。我们都以为别人交了。'), p('那现在呢？'), y('补发了。还没回。'),
        y('衣服也没干。明天还要穿。'), p('还有别的能穿吗？'), y('有，就是厚一点。'),
        p('先穿那个吧。薄的等干了再穿。'), n('青年从椅背拿起另一件外套，搭到膝上。'),
      ], { quote: '我今天有点烦。', title: '把一件小事说出来', requires: ['phone'], afterText: '另一件厚一点的外套已经取出，未干的那件仍挂在窗边。' }),
      moment(4, 'meal', 100, 'evening', '点餐的手机', '在手机旁停留', [
        p('饭点好没有？'), y('还没。'), p('先点。要不你点完了，我们再说。'), y('不用挂，等一下。'),
        n('手机切回点餐页面。选了一份饭，付款，再放回桌上，通话一直开着。'),
        y('好了。你刚才说，买多了什么菜？'),
      ], { quote: '好了。你刚才说，买多了什么菜？', title: '电话没有马上挂断', requires: ['confide'], effects: { takeoutOrdered: true }, afterText: '饭已经点好。点餐页面收起，手机屏幕暗了下来。' }),
      moment(4, 'takeout', 120, 'evening', '取餐提醒', '听门边的动静', [
        n('电话说完后，手机亮起取餐通知。青年拿上手机和伞，下楼去宿舍区入口取饭。'),
        n('门开了又关，走廊里留下远去的脚步。'), n('电脑没有再打开。'),
      ], { quote: '电脑没有再打开。', title: '先去把饭取回来', requires: ['meal'], effects: { callActive: false, leavingForMeal: true }, afterText: '门已经合上。刚才的脚步沿着楼梯下去了。' }),
      moment(4, 'mealArrived', 140, 'evening', '取回来的饭', '看看桌边', [
        n('过了一会儿，脚步回到门口。外卖袋放到桌边，伞收在入口旁。'),
        n('袋口展开，盒盖打开，热气从桌边慢慢升起来。'),
      ], { anchor: 'takeout', quote: '过了一会儿，脚步回到门口。外卖袋放到桌边，伞收在入口旁。', title: '一顿晚饭', requires: ['takeout'], effects: { leavingForMeal: false, mealCollected: true }, afterText: '饭盒已经打开，外卖袋折在桌旁。书架顶端安静下来。' }),
    ],
  },
  {
    id: 'act6', kicker: '又过了一段时间', title: '明天从这里出门', place: '熟悉的宿舍',
    time: '清晨 · 07:40', phase: 'morning', dark: false, advanceAt: 98,
    initialEffects: { doorOpened: true, leavingForMeal: false, leaving: false, mealCollected: false, takeoutOrdered: false, callActive: false, umbrellaTaken: false, keysTogether: false, coatWet: false, roommateAway: false, homeCallDone: false },
    start: ANCHORS[5].start,
    opening: [n('窗缝小了一点。厚外套挂在门边，台灯底下垫着一本旧书。')],
    objective: '听听出门前的一通电话。', doneObjective: '他们要出门了。也可以留在这里，再歇一会儿。',
    rest: null, close: '', transition: '走廊的窗台。光刚好移到这里。',
    ambient: [n('窗外仍是邻楼。自行车挪了位置，车筐里积着昨夜的水。'), n('走廊尽头有窗，几扇门先后打开，脚步朝楼梯口去了。'), n('一件衬衫垂在走廊窗旁，窗缝里的风轻轻动着袖口。')],
    moments: [
      moment(5, 'call', 3, 'morning', '桌上的电话', '听清晨的通话', [
        n('青年收拾背包，把手机立在书桌上，声音放得很低。'), p('这么早？有事？'),
        y('没事，等会儿去上课。你们起来了吗？'), p('早起来了，正准备出去。'), y('去哪儿？'),
        p('买菜。顺便去街口取双鞋。'), y('别又买多了。'), p('知道了。'),
      ], { quote: '别又买多了。', title: '主动打来的电话', effects: { callActive: true, leaving: false }, afterText: '背包摊在桌侧，书和笔已经找齐。' }),
      moment(5, 'result', 26, 'morning', '说完的那件事', '在桌边停留', [
        y('我上回说的那个，后来收了。'), p('就是没交上的那个？'), y('嗯。让补了说明。'), p('那就好。'),
      ], { quote: '嗯。让补了说明。', title: '后来收了', requires: ['call'], afterText: '电脑仍合着，材料袋已收进背包。' }),
      moment(5, 'keys', 44, 'morning', '同一个圈上的钥匙', '看看桌上的钥匙', [
        n('门外响起两下轻敲。'), r('走吗？今天从东门过，南边修路。'), y('好，等我一下。'),
        p('你去吧，下次再说。'), y('嗯。你们过马路看着点。'), n('电话挂断。家里的钥匙和宿舍钥匙，已经挂在同一个圈上。'),
      ], { quote: '电话挂断。家里的钥匙和宿舍钥匙，已经挂在同一个圈上。', title: '两把钥匙，一个圈', requires: ['result'], effects: { keysTogether: true, callActive: false, homeCallDone: true }, afterText: '两把钥匙已经挂在同一个圈上，放在收好的书本旁。' }),
      moment(5, 'coat', 68, 'morning', '门边的外套和伞', '在门边停留', [
        r('这路你走过吗？'), y('走过。拐过去有一段没铺好，下过雨都是泥。'), r('那得绕？'),
        y('贴左边走就行，早餐也能在那儿买。'), n('青年穿上门边的厚外套，临出门前从墙钩取下折伞。'),
        r('今天有雨？'), y('下午。你也拿上吧。'),
      ], { quote: '下午。你也拿上吧。', title: '门边取下的伞', requires: ['keys'], effects: { umbrellaTaken: true }, afterText: '墙钩上的折伞取下来了，门边的厚外套也穿上了。' }),
      moment(5, 'window', 92, 'morning', '开着的房门', '听门口的回应', [
        n('里面的床帘动了一下，传来一声问话。'), r('回来帮我带个饭？'), y('想吃什么，等会儿发我。'),
        n('背包拉链合上。走廊窗边的衬衫轻轻动着，袖口还带着水。'),
      ], { quote: '想吃什么，等会儿发我。', title: '从这里出门', anchor: 'door', requires: ['coat'], afterText: '墙钩空了一处，背包的拉链已经合上。' }),
    ],
    leave: {
      ...ANCHORS[5].leave, label: '门口', action: '在门口停留，或留在屋里收束',
      effects: { leaving: true, callActive: false },
      lines: [n('门被拉开，走廊的气流掠过书架。'), y('走吧。'), n('两串脚步经过楼梯口，一前一后地下去了。'), n('光刚好移到这里。')],
    },
  },
];

export const ACT_MOMENT_IDS = ACTS.map(a => a.moments.map(m => m.id));
