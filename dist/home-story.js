// Story-only data: the player remains free to explore between nearby segments.
// `after` runs after the last line; it never moves the dust or opens a closed door.
export const ROOM_NAMES = {
  bedroom: '卧室', hall: '走廊', living: '客餐厅', kitchen: '厨房',
  balcony: '阳台', parents: '另一间卧室', bath: '无人使用的卫生间',
};

export const DEFAULT_ROOM_FOCUS = {
  bedroom: { x: 250, y: 260 }, hall: { x: 280, y: 230 },
  living: { x: 520, y: 275 }, kitchen: { x: 520, y: 260 },
  balcony: { x: 400, y: 240 }, parents: { x: 420, y: 290 }, bath: { x: 440, y: 260 },
};

export const ACTS = [
  {
    id: 'river', title: '床底下有一条河', age: '4岁', timeLabel: '春末 · 09:10',
    season: 'spring', startRoom: 'bedroom', night: false,
    objective: '从床边出发，看看走廊、饭桌和晾着衣服的阳台。',
    segments: [
      { id: 'little-stars', room: 'bedroom', x: 250, y: 260, radius: 150, action: '靠近那只小手', lines: [
        { text: '窗帘轻轻鼓起，你离开了床边的缝隙。' },
        { text: '你看，好多小星星。', speaker: '孩子' }, { text: '跑掉了。', speaker: '孩子' },
        { text: '手掌合拢，再慢慢摊开。光仍落在空空的手心里。' },
      ] },
      { id: 'blanket-river', room: 'bedroom', x: 430, y: 355, radius: 150, action: '停在薄毯旁', lines: [
        { text: '不能踩。这里是河。', speaker: '孩子' }, { text: '那我怎么去阳台？', speaker: '端衣服的人' },
        { text: '坐船。', speaker: '孩子' }, { text: '这船也太小了。', speaker: '端衣服的人' },
        { text: '一只拖鞋被推到毯边。端着衣服的人绕了一步，跨过去了。' },
      ] },
      { id: 'not-ashore', room: 'living', x: 520, y: 275, radius: 150, action: '停在饭桌附近', lines: [
        { text: '吃饭了。', speaker: '厨房里的人' }, { text: '等一下，还没到岸！', speaker: '孩子' },
        { text: '沙发垫后露出半张小脸。桌边的筷子被拿起，又放了下来。' },
      ] },
    ],
    ambient: {
      bedroom: ['床单上的褶皱很高，窗帘的影子从上面慢慢经过。', '薄毯斜放在地板上，门边还留着一条路。'],
      hall: ['衣角擦过门框，带来一小阵风。', '鞋柜合好以后，脚步又往阳台去了。'],
      living: ['沙发垫立了起来，后面传来轻轻挪动的声响。', '一只碗被移到桌子里侧。'],
      kitchen: ['水滴从碗沿滑下，落进水槽。', '擦过的台面上，还留着一条亮亮的水痕。'],
      balcony: ['衣服被抖开，袖口先动，衣身随后慢慢鼓起。', '衣夹碰在一起，响了一小下。'],
      parents: ['床单的一角被拉平，又塞进床垫下面。', '枕边留着一本合上的书。'],
      bath: ['这里暂时没有人，小凳收在盆边。', '最后一滴洗手水落下，房间重新安静。'],
    },
    closing: '家很大。一天也很长。', restLabel: '让光慢慢走过去',
  },
  {
    id: 'questions', title: '问不完的为什么', age: '8岁', timeLabel: '初夏 · 午后到灯下',
    season: 'summer', startRoom: 'bedroom', night: false,
    objective: '去看看窗外的天空，再到灯下停留。',
    segments: [
      { id: 'still-learning', room: 'bedroom', x: 250, y: 305, radius: 150, action: '靠近写字的地方', lines: [
        { text: '为什么每天都要上学？', speaker: '孩子' }, { text: '因为要学东西。', speaker: '厨房里的人' },
        { text: '那大人学完了吗？', speaker: '孩子' }, { text: '也没有。', speaker: '厨房里的人' },
        { text: '那你怎么不去？', speaker: '孩子' }, { text: '有些东西，上班也得学。', speaker: '厨房里的人' },
      ] },
      { id: 'daytime-stars', room: 'balcony', x: 400, y: 240, radius: 150, action: '靠近玻璃里的光', after: 'night', lines: [
        { text: '星星白天去哪儿了？', speaker: '孩子' }, { text: '还在天上。太阳太亮，看不见。', speaker: '身后的人' },
        { text: '脸贴近玻璃，手挡在额前。窗外只有一片很亮的天空。' },
        { text: '等天暗一点，再来看看。', speaker: '身后的人' },
      ] },
      { id: 'just-learned', room: 'living', x: 520, y: 275, radius: 150, action: '到灯下停留', lines: [
        { text: '找到了，来看看。', speaker: '翻书的人' }, { text: '原来是这样。', speaker: '孩子' },
        { text: '你也不知道啊？', speaker: '孩子' }, { text: '我也是刚知道。', speaker: '翻书的人' },
        { text: '两个凳位往一处挪了挪。翻页的风从灯下经过。' },
      ] },
    ],
    ambient: {
      bedroom: ['一小撮橡皮屑被手掌扫到纸边。', '柜门开着，薄毯整整齐齐叠在里面。'],
      hall: ['新添的铅笔刻痕，比从前高了一截。', '门口的小鞋换大了，柜门仍能合好。'],
      living: ['书摊在灯旁，两把凳子挨得很近。', '手指沿着一行字慢慢挪动。'],
      kitchen: ['水声停了一下，随后又响了起来。', '湿手在布上擦过，布角晃了两下。'],
      balcony: ['手掌贴着玻璃，留下一个很快变淡的印子。', '衣物的影子一会儿盖住地砖，一会儿移开。'],
      parents: ['一只袖口被反折，再重新展开。', '衣服叠好后，被轻轻拍平。'],
      bath: ['小凳还在盆边，只比从前更低了一点。', '镜面下沿停着几颗细小水珠。'],
    },
    closing: '有些答案，是一起找到的。', restLabel: '等另一阵风',
  },
  {
    // Three small glimpses compress several school days; no offscreen school scenes.
    id: 'unspoken', title: '没说出口的话', age: '12—13岁', timeLabel: '春天 · 几个放学以后',
    season: 'spring', startRoom: 'bedroom', night: false,
    objective: '经过书桌、走廊和饭桌，听几句没说完的话。',
    segments: [
      { id: 'tomorrow', room: 'bedroom', x: 250, y: 260, radius: 150, action: '停在桌边', lines: [
        { text: '明天还一起走吗？', speaker: '电话那头' }, { text: '嗯。', speaker: '桌前的人' },
        { text: '那我在楼下等你。', speaker: '电话那头' }, { text: '跟谁说话呢？', speaker: '门外的人' },
        { text: '同学。', speaker: '桌前的人' }, { text: '什么事？', speaker: '门外的人' },
        { text: '没什么。', speaker: '桌前的人' },
      ] },
      { id: 'collar', room: 'hall', x: 280, y: 230, radius: 150, action: '靠近走廊的窄镜', lines: [
        { text: '又一个早晨，镜前站着的人把衣领翻出来，又慢慢压回去。' },
        { text: '钥匙在手里碰了一下。人走了，镜中只剩下一角明亮的门框。' },
      ] },
      { id: 'some-friends', room: 'living', x: 520, y: 275, radius: 150, action: '在饭桌边停留', lines: [
        { text: '这两天怎么没一起回来？', speaker: '桌边的人' }, { text: '人家有别的朋友。', speaker: '少年' },
        { text: '我们上学那时候……', speaker: '桌边的人' }, { text: '我知道，你们那时候。', speaker: '少年' },
        { text: '我们那时候也吵架。', speaker: '桌边的人' }, { text: '后来呢？', speaker: '少年' },
        { text: '有的和好了。有的后来就没怎么来往了。', speaker: '桌边的人' },
        { text: '也不全知道为什么。', speaker: '桌边的人' },
      ] },
    ],
    ambient: {
      bedroom: ['书翻开很久，仍停在同一页。', '屏幕亮了一下，搁在书边的手没有动。'],
      hall: ['镜里只照见近处的衣领与手。', '门半掩着，脚步从窄窄的光里经过。'],
      living: ['筷子停在碗边，过了一会儿才被拿起。', '空碗送回厨房时，旁边的人让开了一点。'],
      kitchen: ['切好的菜堆在砧板一角，刀背已经擦干。', '水声停下以后，碗沿碰响了一声。'],
      balcony: ['一只衣夹从手里递到另一只手里。', '衣服的下摆轻轻擦过护栏。'],
      parents: ['针穿过松开的袖口，一针，又一针。', '眼镜摘下后，手在鼻梁上轻轻揉了一下。'],
      bath: ['两只刷杯并排放着，旧杯边缘更亮。', '无人使用的地面上，一点水慢慢收干。'],
    },
    closing: '有些话，说到一半，便留在了屋里。', restLabel: '在这里歇一会儿',
  },
  {
    id: 'knock', title: '先敲门', age: '15—16岁', timeLabel: '初秋 · 16:40',
    season: 'autumn', startRoom: 'bedroom', night: false,
    objective: '在屋里、门外和厨房，各停留片刻。',
    segments: [
      { id: 'my-papers', room: 'bedroom', x: 310, y: 270, radius: 150, action: '靠近桌边的纸', after: 'close-door', lines: [
        { text: '这个还要吗？', speaker: '收衣服的人' }, { text: '别动那个。', speaker: '少年' },
        { text: '我给你收一下，都堆成什么样了。', speaker: '收衣服的人' }, { text: '我自己会收。', speaker: '少年' },
        { text: '那你倒是收啊。', speaker: '收衣服的人' }, { text: '你进来之前，能不能先敲门？', speaker: '少年' },
      ] },
      { id: 'outside-door', room: 'hall', x: 280, y: 300, radius: 150, action: '在门外停留', lines: [
        { text: '门关着。走廊里，衣服被重新抱稳，脚步又往阳台去了。' },
        { text: '隔着门，音乐的声音轻了一些。' },
      ] },
      { id: 'cup-of-water', room: 'kitchen', x: 520, y: 260, radius: 150, action: '靠近杯子旁的风', lines: [
        { text: '水还烫。', speaker: '厨房里的人' }, { text: '嗯。', speaker: '拿杯子的人' },
        { text: '杯子先放在台边。两只手各做各的事，没有再提刚才的话。' },
      ] },
    ],
    ambient: {
      bedroom: ['三张手写纸停在桌面，纸角有轻轻折过的痕迹。', '窗帘半拉着，明暗落在纸面两侧。'],
      hall: ['门框上有一道擦亮的窄边，旁边仍留着铅笔短线。', '抱着衣服的人侧了侧身，给走廊留出一条路。'],
      living: ['电视只闪着柔和的明暗，没有清楚的人声。', '放下的衣服被重新理成一叠。'],
      kitchen: ['水壶停响后，锅垫被移到杯旁。', '拿杯子的人给另一双手留出了位置。'],
      balcony: ['同一条袖口仍被午后的光照亮。', '衣夹扣紧以后，手又沿着衣边抹了一下。'],
      parents: ['闹钟被拿近，又移远一点。', '底盖合好，指尖试着按了一下开关。'],
      bath: ['门开着，里面没有人。', '湿毛巾的下摆留着一道深一点的颜色。'],
    },
    closing: '门会关上。也会在有人拿杯水的时候，重新打开。', restLabel: '留在这一阵风里',
  },
  {
    id: 'choices', title: '这间屋子有点小', age: '17—18岁', timeLabel: '初夏 · 晚饭到深夜',
    season: 'summer', startRoom: 'living', night: false,
    objective: '在饭桌和厨房之间，看看夜里的家。',
    segments: [
      { id: 'farther-away', room: 'living', x: 520, y: 275, radius: 150, action: '停在资料旁', after: 'night', lines: [
        { text: '这几所离家近，周末也能回来。', speaker: '桌边的人' }, { text: '我还想看看外地的。', speaker: '少年' },
        { text: '那么远，有事谁照应你？', speaker: '桌边的人' }, { text: '别人也不都在家门口。', speaker: '少年' },
        { text: '我们是想让你少走点弯路。', speaker: '桌边的人' }, { text: '可你们都挑好了，还问我干什么？', speaker: '少年' },
        { text: '椅子被推开。碗里的饭还剩着，桌边的纸被另一只手按住。' },
      ] },
      { id: 'counting-costs', room: 'kitchen', x: 520, y: 260, radius: 150, action: '靠近厨房的灯', lines: [
        { text: '要真去那么远，路费、生活费，都得先算一算。', speaker: '厨房里的人' },
        { text: '明天再说吧。今天说不进去了。', speaker: '另一位住户' },
        { text: '锅盖轻轻盖回去。台边留了一只干净的碗。' },
      ] },
      { id: 'late-supper', room: 'kitchen', x: 520, y: 260, radius: 150, action: '在留下的饭旁停留', lines: [
        { text: '门开了一道缝。脚步穿过走廊，在锅前停了下来。' },
        { text: '热一下再吃。', speaker: '出来倒水的人' }, { text: '嗯。', speaker: '少年' },
        { text: '微波炉低低地响着。两个人各站在一边，谁也没再提饭桌上的话。' },
      ] },
    ],
    ambient: {
      bedroom: ['看过的资料与待看的资料分成两叠。', '椅子没有完全推回去，门边的路仍空着。'],
      hall: ['门底漏出的光，落在同一块地砖上。', '门打开时，一双脚在走廊停了一下。'],
      living: ['那张资料还在桌上，纸角轻轻卷起。', '碗被收走以后，杯子留在原来的位置。'],
      kitchen: ['锅里留着饭，锅柄已经转向台内。', '干布垫在碗底，手松开以后，碗才被移走。'],
      balcony: ['一角衣物还潮着，手摸过之后，把它继续留在杆上。', '晾衣杆的影子斜斜落在地砖上。'],
      parents: ['一本日常账本合在灯旁，纸页边缘稍稍翘起。', '杯垫被移开，桌面擦出一块干净的地方。'],
      bath: ['毛巾换了，挂钩仍在原来的位置。', '水滴的间隔很长，随后不再落下。'],
    },
    closing: '夜深了。厨房还有一盏灯亮着。', restLabel: '等天亮',
  },
  {
    id: 'crosswind', title: '风又穿过这个家', age: '17—18岁', timeLabel: '第二天 · 08:40',
    season: 'summer', startRoom: 'bedroom', night: false,
    objective: '随重新流动的风，走过这个家。',
    segments: [
      { id: 'sort-and-keep', room: 'bedroom', x: 250, y: 260, radius: 150, action: '经过整理好的桌边', lines: [
        { text: '有些纸留下，有些揉进了纸篓。桌上仍有两三件正在用的东西。' },
        { text: '资料被抱起来。门开着，脚步往客厅去了。' },
      ] },
      { id: 'sit-and-talk', room: 'living', x: 520, y: 275, radius: 150, action: '在腾出的椅子旁停留', lines: [
        { text: '昨天那个，我还没说完。', speaker: '少年' }, { text: '我想先把这几所看完。你们别替我划掉。', speaker: '少年' },
        { text: '我们也没说一定不行。', speaker: '桌边的人' }, { text: '那你们先听我说。', speaker: '少年' },
        { text: '坐下说。', speaker: '桌边的人' },
        { text: '椅子被腾出来。话说到一半被打断，又有人接着往下讲。谁也没有起身离开。' },
      ] },
      { id: 'through-the-house', room: 'balcony', x: 400, y: 240, radius: 150, action: '在衣物轻碰的地方停留', lines: [
        { text: '风从敞开的门间经过，衣物轻轻碰在一起。' },
        { text: '屋里的人还在说话。' }, { text: '风又穿过了这个家。' },
      ] },
    ],
    ambient: {
      bedroom: ['纸叠齐了，一支笔仍横放在书边。', '房门开着，窗帘只在有人经过时轻轻动。'],
      hall: ['入户门留了一道缝，平台上的风沿地面走进来。', '最高的一道铅笔刻痕，比从前深一点。'],
      living: ['刚拖过的地面慢慢变干，拖把已经靠到不挡路的地方。', '桌上的纸没有收走，杯子给它让出了一点地方。'],
      kitchen: ['昨夜用过的碗已经晾干。', '布被拧好，整齐挂回原来的钩上。'],
      balcony: ['衣夹扣住一角薄布，另一角轻轻扬起。', '护栏外，街口又有人推着车经过。'],
      parents: ['被褥摊平，书仍留在枕边。', '阳光照到帘边，床单上的明暗慢慢挪动。'],
      bath: ['这里暂时没有人。窗上的磨砂亮面照见一点水迹。', '镜边的毛巾晾开，水滴已经干了。'],
    },
    closing: '风又穿过了这个家。', restLabel: '留在家里，或继续往后走',
  },
];
