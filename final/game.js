/* ==========================================================
   第七夜 · 出生证明

   六件东西摊在桌上。桌上有一张纸。
   纸上有一栏是空的，有一栏已经填好了。

   这一篇不发信物。这一篇只结账。
   ========================================================== */
(function () {
  'use strict';

  /* ---------------- 常量 ---------------- */
  var SKEY = 'h5_final_v1';
  var DEF_NAME = '阿原';
  var BIRTH = '农历七月十五 · 子时';

  /* ---------------- 小工具 ---------------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  }
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function nowMs() { return Date.now(); }

  /* ==========================================================
     主线层（可缺席）
     ========================================================== */
  var C = (typeof window !== 'undefined' && window.CANON) ? window.CANON : null;

  function cName(v) {
    if (!C) return '';
    try { return C.name(v) || ''; } catch (e) { return ''; }
  }
  function cItems() {
    if (!C) return null;          /* null = 没有主线，按全有处理 */
    try { return C.items() || []; } catch (e) { return []; }
  }
  function cDeaths() {
    if (!C) return 0;
    try { return C.deaths() || 0; } catch (e) { return 0; }
  }
  function cPrev() {
    if (!C) return null;
    try { return C.previous(); } catch (e) { return null; }
  }
  function cScars() {
    if (!C) return 0;
    try { return C.scars() || 0; } catch (e) { return 0; }
  }
  function cLast(id) {
    if (!C) return null;
    try { return C.last(id) || null; } catch (e) { return null; }
  }
  function cDone() {
    if (!C) return 6;
    try { return C.done() || 0; } catch (e) { return 0; }
  }
  function cFinish(kind, code) {
    if (!C) return null;
    try { return C.finish('final', kind, code, {}) || null; } catch (e) { return null; }
  }

  /* ==========================================================
     六件信物
     ========================================================== */
  var RELICS = [
    {
      id: 'post', item: 'PARCEL', from: '邻驿',
      nm: '一张取件码',
      looks: '纸条上是六位数字：404404。纸是驿站那种热敏纸，字已经在褪了。',
      lines: [
        '你把纸条翻过来。背面有一行圆珠笔字，很轻。',
        '“这次别退了。”',
        '你把纸条对着灯看。热敏纸的涂层下面还有一层字，是压出来的，没有被打印过——',
        '那是寄件人写的时候，力气太大，透过来的。',
        '“给孩子。”'
      ],
      frag: '滞留四百零四天'
    },
    {
      id: 'bus', item: 'TICKET', from: '末班公交',
      nm: '一张车票',
      looks: '票面印着 7 路，票价两块。上车站是砖塔胡同，23:47。下车站那一栏是空的。',
      lines: [
        '你把票对着光。纸里有纤维，纤维在光下是亮的。',
        '票的背面印着一行小字，是那种印在票根上的免责条款：',
        '“本票仅限当日当次有效。过期作废，不退不换。”',
        '当日。当次。',
        '你没有下车站。所以这一张，一直有效。'
      ],
      frag: '环线不清车'
    },
    {
      id: 'ward', item: 'CHART', from: '夜班病房',
      nm: '一页病历',
      looks: '入院日期那一栏，写的是你出生那天。姓名那一栏，写的是你的名字。',
      lines: [
        '你把病历翻到第二页。第二页是护理记录，字迹很潦草。',
        '“03 床，夜间心率 0。已核对，患者自主呼吸。嘱继续观察。”',
        '心率 0。自主呼吸。',
        '你翻到最后一页。最后一页只有一行，是交班时写的：',
        '“本床患者自入院起未离床。查房 404 次，均在床。”'
      ],
      frag: '入院即未离床'
    },
    {
      id: 'radio', item: 'TAPE', from: '午夜电台',
      nm: '一盘磁带',
      looks: '带盒上贴着一张标签，写着 99.7 和日期。日期是明天。',
      lines: [
        '你把带盒打开。带子绕得很整齐，是有人认真收过的。',
        '磁带的引带上有一小段被剪掉过，又接回去了。接的地方用手摸能摸到一个结。',
        '结的位置大概在开头四十秒。',
        '你想起来，你每次听这段录音，开头四十秒都是空的。',
        '你一直以为是带子老化。'
      ],
      frag: '录制时间在明天'
    },
    {
      id: 'lost', item: 'NOTICE', from: '寻人启事',
      nm: '一张寻人启事',
      looks: '编号 0417。照片上是一个小孩，五六岁，穿着蓝色毛衣。',
      lines: [
        '你把启事翻过来。背面是空白的，只有一角被胶带粘过，粘掉了一小块纸。',
        '你把启事对着灯看。被粘掉的那一块，原来印着字。',
        '“失踪时衣着：蓝色毛衣，袖口有补。”',
        '你手里那张取件码的包裹里，就是这件毛衣。',
        '十九年前贴出去的启事，和四百零四天前寄出来的包裹，是同一件东西的两头。'
      ],
      frag: '自出生起即在册'
    },
    {
      id: 'lift', item: 'RECEIPT', from: '电梯日志',
      nm: '一张小票',
      looks: '小票上印着时间 04:44，楼层 19。你没坐过那部电梯。',
      lines: [
        '小票的纸是那种一卷一卷的，撕口是斜的。',
        '你把小票展开。背面还有一行，被压在折痕里，几乎看不清：',
        '“上行。载客 1。目的层 19。到达后未开门。”',
        '未开门。',
        '也就是说，有一个人上去了，到了十九层，门没开。',
        '那个人没有下来。'
      ],
      frag: '上行未开'
    }
  ];

  function relicOf(id) {
    for (var i = 0; i < RELICS.length; i++) if (RELICS[i].id === id) return RELICS[i];
    return null;
  }

  /* 你手上到底有几件 */
  function has(id) {
    var r = relicOf(id);
    if (!r) return false;
    var list = cItems();
    if (list === null) return true;       /* 无主线：全给 */
    return list.indexOf(r.id) >= 0;
  }
  function countHave() {
    var n = 0;
    RELICS.forEach(function (r) { if (has(r.id)) n++; });
    return n;
  }

  /* 出生证明本体：整页逐栏抄下来。这一篇的长文档。 */
  var CERT_ROWS = [
    { k: '编号', v: '0417-404-19' },
    { k: '签发机关', v: '市第一人民医院 · 产科' },
    { k: '省份', v: '本省' },
    { k: '市', v: '本市' },
    { k: '县（区）', v: '城西区' },
    { k: '姓名', v: '#NAME#' },
    { k: '性别', v: '男' },
    { k: '民族', v: '汉' },
    { k: '出生地点', v: '市第一人民医院 · 三楼产科 · 二号产房' },
    { k: '出生日期', v: '农历七月十五' },
    { k: '出生时间', v: '＿ ＿ ＿ ＿ ＿ ＿' },
    { k: '出生体重', v: '未称' },
    { k: '出生身长', v: '未量' },
    { k: '胎次', v: '第一胎' },
    { k: '母亲姓名', v: '沈玉兰' },
    { k: '母亲年龄', v: '二十九' },
    { k: '母亲职业', v: '纺织厂挡车工' },
    { k: '母亲住址', v: '城西区西环路 404 号 · 三单元 402' },
    { k: '父亲姓名', v: '（空）' },
    { k: '父亲年龄', v: '（空）' },
    { k: '接生者', v: '——' },
    { k: '助产士', v: '——' },
    { k: '出生情形', v: '自然产' },
    { k: '阿氏评分', v: '未评' },
    { k: '备注', v: '产妇入院时已无胎心，产程中死亡' },
    { k: '死亡时间', v: '农历七月十五 · 子时' },
    { k: '死亡原因', v: '——' },
    { k: '死亡地点', v: '——' },
    { k: '经办人', v: '（空）' },
    { k: '签发日期', v: '（空）' },
    { k: '附记一', v: '本证一式三联。第一联存根，第二联户籍，第三联家属。' },
    { k: '附记二', v: '第三联自签发之日起十九年内无人领取。' },
    { k: '附记三', v: '依据档案管理办法，逾期未领取者转入长期保存。' },
    { k: '勘误', v: '出生时间一栏有涂擦痕迹，原件字迹已不可辨。' },
    { k: '勘误', v: '出生时间一栏未补录。' }
  ];

  /* 自述：另起一份长文档 */
  var ME_ROWS = [
    { k: '姓名', v: '#NAME#' },
    { k: '生辰', v: '农历七月十五 · 子时' },
    { k: '母亲', v: '沈玉兰（已故，难产）' },
    { k: '父亲', v: '不详' },
    { k: '出生地', v: '市第一人民医院' },
    { k: '户籍', v: '城西区西环路 404 号' },
    { k: '现住', v: '城西区 · 出租屋 · 无编号' },
    { k: '职业', v: '夜里打零工' },
    { k: '做过的事', v: '驿站分拣、公交售票、病房看护、电台值机、派出所录入、电梯检修' },
    { k: '体质', v: '阴' },
    { k: '表现一', v: '能看见没有影子的东西' },
    { k: '表现二', v: '能听见没有来源的敲击' },
    { k: '表现三', v: '走过的地方会凉一会儿' },
    { k: '表现四', v: '镜子里的动作偶尔慢半拍' },
    { k: '表现五', v: '睡着时有人替他呼吸' },
    { k: '习惯一', v: '进门前敲三下' },
    { k: '习惯二', v: '不回头' },
    { k: '习惯三', v: '不在夜里说自己的名字' },
    { k: '习惯四', v: '不在别人家里照镜子' },
    { k: '习惯五', v: '天亮之前一定回到有人的地方' },
    { k: '备注一', v: '以上习惯形成于七岁，原因不明。' },
    { k: '备注二', v: '本人从未就医，无既往病史记录。' },
    { k: '备注三', v: '本人无身份证。补办三次，均查无出生记录。' },
    { k: '备注四', v: '派出所答复：系统内无此人。' },
    { k: '备注五', v: '本人姓名系母亲生前所取，取字于一本旧历书。' },
    { k: '备注六', v: '历书上那一页被撕去了。' }
  ];

  /* ==========================================================
     结局表
     ========================================================== */
  var ENDINGS = {
    /* ---------------- 死 ---------------- */
    filldeath: {
      kind: 'd',
      seal: '已 注 销',
      kicker: '死 局 之 一',
      title: '你在死亡时间那一栏，写下了今天的日子',
      lines: [
        '笔尖落在纸上，纸吸墨吸得很慢。',
        '你把今天的日子写了上去。写的时候你没有犹豫——你觉得，反正总有一天要写。',
        '',
        '写完最后一笔，屋里安静了一下。',
        '那种安静不是没有声音，是所有声音同时停了半拍，然后又一起接上。',
        '',
        '你抬起头。桌上那六件东西还在，但它们的位置变了——',
        '它们围成一个圈，圈的正中间是那张纸。',
        '圈是给活人站的。你站在圈外面。',
        '',
        '第二天，有人在城南一间出租屋里发现一张出生证明。',
        '纸是旧的，字是新的。',
        '姓名栏是你的名字。出生时间那一栏空着，死亡时间那一栏填得整整齐齐。',
        '经办人栏是空的。',
        '',
        '这张纸后来被归进档案。归进去的时候，管理员在封皮上写了一个字：',
        '“销”。'
      ]
    },
    abandon: {
      kind: 'd',
      seal: '无 据',
      kicker: '死 局 之 二',
      title: '你把六件东西一起烧了',
      lines: [
        '你找不到理由留着它们。',
        '你把这六件东西堆在铁盆里，点了火。',
        '',
        '热敏纸先卷起来，缩成一个小球，然后没了。',
        '车票烧得最快，纸里有纤维，火顺着纤维爬。',
        '病历烧的时候有一股消毒水的味道。',
        '磁带最慢。塑料壳化了，带子散开，黑色的丝在火里扭，像活的。',
        '',
        '最后是一张寻人启事。它烧到最后，火停在照片上，怎么也不肯往前。',
        '你拿棍子拨了一下。照片上那个小孩的眼睛，被火烤得皱了起来。',
        '',
        '火灭了以后，屋里很静。',
        '你忽然发现自己想不起来自己叫什么了。',
        '你想不起来自己哪天生的，想不起来母亲的名字，想不起来这六件东西是从哪儿来的。',
        '你想不起来自己为什么要烧它们。',
        '',
        '你坐在那儿想了很久。',
        '天亮的时候，有人推门进来，问你：你是谁。',
        '你张开嘴，发现自己答不上来。',
        '',
        '你没有死。',
        '但从那天起，没有任何一样东西能证明你来过。'
      ]
    },
    enroll: {
      kind: 'd',
      seal: '已 入 队',
      kicker: '死 局 之 三',
      title: '你在纸的背面写下了十九',
      lines: [
        '翻过来，纸的背面是空的。',
        '你不知道为什么要写这个数字。你只是觉得，那个数字应该是要写在什么地方的。',
        '',
        '你写下“19”。',
        '',
        '笔尖抬起来的时候，你听见了一声很轻的“叮”。',
        '是电梯到了。',
        '',
        '你抬头。屋里没有电梯。',
        '但门开着，门外是一片很亮的白，白得看不见边界。',
        '白里排着队。队很长，看不见头。',
        '队里的人都低着头，没有人说话。他们都很年轻，年轻得不像活过。',
        '',
        '你走过去，排在队尾。',
        '你前面那个人回头看了你一眼。',
        '“你也是？”他问。',
        '“我也是。”你说。',
        '',
        '“那你排错队了。”他说，“这队是往回走的。”',
        '',
        '你没有听懂。',
        '但你也没有走。',
        '你站了很久。你后来发现，这个队往前走一步，你身上的东西就少一样。',
        '先是名字，然后是生日，然后是母亲，然后是那六件。',
        '最后什么也没剩。',
        '这时候队终于动了，你往前走了一步。'
      ]
    },
    swap: {
      kind: 'd',
      seal: '代 填',
      kicker: '死 局 之 四',
      title: '你把母亲的名字写进了死亡那一栏',
      lines: [
        '你想到一个办法。',
        '纸上写着一个人死了。那就得有人真的死。',
        '你已经死了十九年了，再死一次也没什么。',
        '但如果这一栏写的不是你呢。',
        '',
        '你划掉了原来那行字，写上“沈玉兰”。',
        '写得很慢，一笔一笔。你怕写错。',
        '',
        '写完，屋里那盏灯灭了。',
        '不是坏了，是被什么东西挡住了——你听见有人在灯罩后面呼吸。',
        '',
        '“这个不行。”有人说。',
        '声音很近，就在你耳朵边上，可是你没有回头。',
        '“她替你死过一次了。”',
        '“一个人只能替一次。”',
        '',
        '你手里的笔自己动了。它划掉了“沈玉兰”，写回你原来的那行。',
        '然后它自己往下走，在“经办人”那一栏，写下了你的名字。',
        '',
        '你签了字。',
        '',
        '这一回是真的。',
        '你签的字，是你自己认的账。'
      ]
    },

    /* ---------------- 活 ---------------- */
    birth: {
      kind: 's',
      seal: '补 录',
      kicker: '活 局 之 一',
      title: '你在出生时间那一栏，写下了子时',
      lines: [
        '你把那一栏补上了。',
        '“农历七月十五，子时。”',
        '',
        '写完，纸上其它字都淡了一点，像松了一口气。',
        '只有一行没有淡——是死亡时间那一栏，它还是很黑，黑得像刚写上去的。',
        '',
        '你看了很久。你明白了：这张纸不是要你选一个。',
        '它只是要你把欠的那一栏补上。',
        '它不负责让你活着，它只负责把账记全。',
        '',
        '你把纸折起来，塞进口袋。',
        '走出门的时候，天正在亮。你很久没有见过天亮了。',
        '',
        '后来你照常上班，照常值夜，照常进门前敲三下。',
        '只是从那以后，你口袋里一直有一张纸。',
        '它有时候是热的。',
        '',
        '你活下来了。',
        '你只是从那天起，知道自己是怎么活的。'
      ]
    },
    blank: {
      kind: 's',
      seal: '空 白',
      kicker: '活 局 之 二',
      title: '你把纸撕了',
      lines: [
        '你没有填。',
        '你把那张纸对折，再对折，然后撕开。',
        '',
        '撕到第三下的时候，你听见有人在很远的地方喊了一声。',
        '那一声很短，像被谁捂住了嘴。',
        '你没有停。',
        '',
        '纸撕成碎条，碎条再撕成碎屑。你把它们扬了。',
        '屋里起了很小的一阵风，碎屑在空中停了一会儿，然后往下落。',
        '落到一半，它们不见了。',
        '',
        '桌上还剩下六件东西。你没有拿。',
        '你站起来，走出门。',
        '',
        '门外面是你住的那条街。有早点摊，有人在骂孩子，有电动车在充电。',
        '你在街口站了很久。',
        '',
        '你活下来了。',
        '但你心里清楚，那张纸只是被撕了，不是被烧了。',
        '纸是撕不掉的。它总会被谁重新拼起来，拼得毛毛糙糙，缺一角。',
        '缺的那一角，就是你现在站的地方。'
      ]
    },
    back: {
      kind: 's',
      seal: '归 位',
      kicker: '活 局 之 三',
      title: '你把六件东西放回它们来的地方',
      lines: [
        '你把这六件东西一件一件收好，装进一个纸袋。',
        '',
        '你没坐车，走过去。',
        '驿站的门还开着，你把取件码塞回 404 号格口的缝里。',
        '公交站台上没有人，你把车票压在站牌的螺丝底下。',
        '医院的护士站换了人，你把病历放进“待归档”那个格子。',
        '电台的门锁着，你把磁带从门缝下推了进去。',
        '派出所的便民栏前面站着一个老人，你把启事贴回原位，编号 0417。',
        '最后是那部电梯。你按了一楼，进去，把小票塞进出票口。',
        '',
        '六件都还回去了。',
        '你从电梯里出来，天已经亮了。',
        '',
        '你以为会有什么不一样。什么也没有。',
        '',
        '但从那天起，你进门前不再敲三下了。',
        '不是因为你忘了。',
        '是因为有一回你抬手要敲，门里先敲了。',
        '你知道那不是回音。',
        '你也知道，那东西站的地方，原来是你站的地方。'
      ]
    },

    /* ---------------- 真相 ---------------- */
    both: {
      kind: 't',
      seal: '同 时',
      kicker: '真 相',
      title: '你把两个时间写成了同一个',
      lines: [
        '你在出生时间那一栏，写下了死亡时间那一栏里的字。',
        '一模一样的六个字：农历七月十五 · 子时。',
        '',
        '写完，纸没有反应。',
        '你等了一会儿。屋里很静。',
        '',
        '然后纸上所有的字开始往中间走。',
        '姓名走过来，母亲走过来，日期走过来，六件东西的名字走过来。',
        '它们走到中间，撞在一起，叠成一个点。',
        '那个点很小，小得几乎看不见。',
        '',
        '你伸手去碰。',
        '指尖是热的。',
        '',
        '——',
        '',
        '你知道你是谁了。',
        '',
        '你不是死胎。',
        '你不是活人。',
        '你是那道缝。',
        '',
        '十九年前的那个夜里，产房里的灯灭了一盏，是因为有一样东西要从这道缝里过去。',
        '那个东西过去了。',
        '过去的时候，它把门撑开了。',
        '从此这道缝一直在，你一直站在缝上。',
        '',
        '你能看见他们，是因为你站在两边中间。',
        '他们能看见你，是因为你还没有站到任何一边。',
        '',
        '六个夜里，六个人，六件东西——',
        '他们不是在给你线索。',
        '他们是在给你秤砣。',
        '一个人身上的东西越重，站得越稳。',
        '你现在有六件了。',
        '',
        '你终于站住了。',
        '',
        '天亮了。屋里什么都没有了，只有一张纸，和一支笔。',
        '纸上没有字。',
        '因为你已经把字都收进自己身上了。'
      ]
    }
  };

  var IMPORTANT = { both: 1, swap: 1, birth: 1, filldeath: 1 };

  /* ==========================================================
     状态
     ========================================================== */
  function fresh() {
    return {
      v: 1,
      name: '',
      looked: {},        /* relic id -> 1 */
      readAll: false,    /* 六件都看过了 */
      assembled: false,  /* 拼起来了 */
      inked: '',         /* 落笔记录 */
      ending: '',
      safe: false,
      audio: false,
      entered: nowMs(),
      turns: 0
    };
  }
  var S = fresh();

  function load() {
    try {
      var raw = window.localStorage.getItem(SKEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      Object.keys(fresh()).forEach(function (k) {
        if (o[k] !== undefined) S[k] = o[k];
      });
      if (!S.looked || typeof S.looked !== 'object') S.looked = {};
    } catch (e) { }
  }
  function save() {
    try { window.localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { }
  }
  function reset() {
    S = fresh();
    S.name = cName();
    try { window.localStorage.removeItem(SKEY); } catch (e) { }
    applyLv();
    go('#/');
  }

  /* ==========================================================
     音效
     ========================================================== */
  var actx = null;
  function audioOn() { return S.audio && !S.safe; }
  function ac() {
    if (!actx) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      try { actx = new A(); } catch (e) { actx = null; }
    }
    return actx;
  }
  function tone(f, dur, type, vol) {
    if (!audioOn()) return;
    var a = ac(); if (!a) return;
    try {
      var o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine';
      o.frequency.value = f;
      g.gain.value = vol == null ? 0.045 : vol;
      o.connect(g); g.connect(a.destination);
      var t = a.currentTime;
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { }
  }
  function sfx(k) {
    if (!audioOn()) return;
    if (k === 'tap') tone(620, 0.05, 'square', 0.028);
    else if (k === 'ok') { tone(760, 0.1, 'sine', 0.04); setTimeout(function () { tone(1010, 0.13, 'sine', 0.032); }, 90); }
    else if (k === 'no') tone(180, 0.18, 'sawtooth', 0.05);
    else if (k === 'deep') tone(48, 1.4, 'sine', 0.09);
    else if (k === 'ink') { tone(300, 0.3, 'triangle', 0.05); setTimeout(function () { tone(240, 0.5, 'sine', 0.04); }, 180); }
    else if (k === 'rise') {
      [196, 233, 277, 330, 392].forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.6, 'sine', 0.032); }, i * 170);
      });
    }
  }

  /* ==========================================================
     阶段
     ========================================================== */
  function stage() {
    var n = countHave();
    if (S.ending) return 4;
    if (S.assembled) return 3;
    if (S.readAll) return 2;
    if (n === 0) return 0;
    return 1;
  }
  function applyLv() {
    var b = document.body;
    if (!b) return;
    var st = stage();
    b.className = b.className
      .replace(/\blv[0-4]\b/g, '').replace(/\bsafe\b/g, '').replace(/\s+/g, ' ').trim();
    b.className = (b.className + ' lv' + st).trim();
    if (S.safe) b.className = (b.className + ' safe').trim();
  }
  function onStageUp(n) {
    if (n === 2) { sfx('deep'); fx('breath'); }
    if (n === 3) { sfx('ink'); fx('veil'); }
  }
  var lastStage = -1;

  /* ---------------- 特效 ---------------- */
  function fx(kind) {
    if (S.safe) return;
    var box = $('#fx'); if (!box) return;
    var el = document.createElement('div');
    el.className = kind;
    box.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2000);
  }
  function toast(msg, ms) {
    var t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () {
      if (t.parentNode) t.parentNode.removeChild(t);
    }, ms || 2200);
  }
  function sheet(html, opts) {
    opts = opts || {};
    var mask = $('#mask'), s = $('#sheet');
    if (!mask || !s) return;
    s.innerHTML = '<button class="sheet-x" type="button" aria-label="关闭">×</button>' + html;
    mask.className = 'on';
    var x = s.querySelector('.sheet-x');
    if (x) x.addEventListener('click', function () { closeSheet(); });
    if (opts.onMount) opts.onMount(s);
  }
  function closeSheet() {
    var mask = $('#mask');
    if (mask) mask.className = '';
  }

  /* ==========================================================
     路由
     ========================================================== */
  var lastRouted = '';

  function parseHash() {
    var h = String(location.hash || '').replace(/^#/, '');
    if (!h) return { key: '/', q: {} };
    var parts = h.split('?');
    var key = parts[0] || '/';
    if (key.charAt(0) !== '/') key = '/' + key;
    var q = {};
    if (parts[1]) {
      parts[1].split('&').forEach(function (kv) {
        var a = kv.split('=');
        if (a[0]) q[decodeURIComponent(a[0])] = decodeURIComponent(a[1] || '');
      });
    }
    return { key: key, q: q };
  }

  function go(hash) {
    location.hash = hash;
    route(true);
  }

  function route(force) {
    var r = parseHash();
    var key = r.key;

    if (key === '/safe') {
      S.safe = true;
      save();
      key = '/';
    }
    applyLv();
    renderTop();

    if (!force && lastRouted === key) return;
    lastRouted = key;

    var v = $('#view');
    if (!v) return;

    if (key === '/table') v.innerHTML = viewTable();
    else if (key === '/cert') v.innerHTML = viewCert();
    else if (key === '/me') v.innerHTML = viewMe();
    else if (key === '/end') v.innerHTML = viewEnding(S.ending || r.q.k || 'blank');
    else v.innerHTML = viewHome();

    renderFoot(key);
    bindView(key);
    applyLv();

    var st = stage();
    if (st > lastStage) { if (lastStage >= 0) onStageUp(st); lastStage = st; }

    save();
  }

  function renderTop() {
    var sub = $('#topSub');
    if (sub) {
      var st = stage();
      sub.textContent = [
        '一个没有日期的夜里',
        '桌上摊着六件东西',
        '你把它们看完了',
        '六件东西拼成了一张纸',
        '你落笔了'
      ][clamp(st, 0, 4)];
    }
    var cl = $('#clock');
    if (cl) cl.textContent = S.ending ? '——:——' : '——:——';

    var a = $('#audioBtn');
    if (a) {
      a.className = 'ic' + (S.audio ? ' on' : '');
      a.setAttribute('aria-pressed', S.audio ? 'true' : 'false');
    }
    var sf = $('#safeBtn');
    if (sf) {
      sf.className = 'ic' + (S.safe ? ' on' : '');
      sf.setAttribute('aria-pressed', S.safe ? 'true' : 'false');
    }
  }

  function renderFoot(key) {
    var f = $('#foot');
    if (!f) return;
    var items = [
      ['/', '桌子'],
      ['/table', '六件东西'],
      ['/cert', '那张纸'],
      ['/me', '你自己']
    ];
    f.innerHTML = items.map(function (it) {
      var on = (it[0] === key) ? ' class="on"' : '';
      return '<a href="#' + it[0] + '"' + on + '>' + it[1] + '</a>';
    }).join('');
  }

  /* ==========================================================
     视图 · 首页
     ========================================================== */
  function viewHome() {
    var nm = S.name || cName() || DEF_NAME;
    var n = countHave();
    var out = [];

    out.push('<div class="hd">');
    out.push('<div class="hd-k">第 七 夜 · ——:——　·　第一幕 / 3 幕</div>');
    out.push('<div class="hd-t">你醒过来的时候，面前有一张桌子。</div>');
    out.push('<div class="hd-line"></div>');
    out.push('</div>');

    out.push('<div class="card">');
    out.push('<div class="card-p">' +
      '桌子是那种老式的木桌，漆掉了一半，露出底下的白茬。<br>' +
      '桌上摆着东西。<br>' +
      '你数了一遍。是六件。<br>' +
      '你又数了一遍。是七件。' +
      '</div></div>');

    out.push('<div class="card">');
    out.push('<div class="card-t">第七件</div>');
    out.push('<div class="card-p">' +
      '第七件不是东西，是一张纸。<br>' +
      '它一直就在桌上，只是你刚才没看见。<br>' +
      '纸上印着一个表格，表格里有很多栏。<br>' +
      '有一栏是空的。<br>' +
      '有一栏已经填好了。' +
      '</div>');
    out.push('</div>');

    /* 本篇专属阴体 */
    out.push('<div class="card">');
    out.push('<div class="card-t">你自己清楚的事</div>');
    out.push('<div class="card-p">' +
      '你出生那天屋里停过一次电，全院只有产科那一层黑了，别的地方都亮着。<br>' +
      '接生的护士后来跟人说过一句话，说这孩子哭之前，先睁眼看了一眼窗户。<br>' +
      '你身上那道缝一直在，没关严。你能看见他们，他们也能看见你。<br>' +
      '你现在坐的这把椅子是热的。你没有坐下多久。<br>' +
      '这屋里只有一把椅子。' +
      '</div>');
    out.push('</div>');

    /* 阴体第二处：别人看不见你看得见 */
    out.push('<div class="card dim">');
    out.push('<div class="card-p">' +
      '屋子角落里有个人站着。<br>' +
      '他没有影子，也没有脸。他不出声。<br>' +
      '你看了他一眼。他往后退了半步，退到墙里去了。' +
      '</div>');
    out.push('</div>');

    /* 名字 */
    if (!S.name && !cName()) {
      out.push('<div class="card">');
      out.push('<div class="card-t">纸上姓名那一栏，是空的</div>');
      out.push('<div class="card-p">笔就在旁边。</div>');
      out.push('<div class="inputrow"><input id="nmIn" maxlength="12" placeholder="写下你的名字"></div>');
      out.push('<div class="btnrow"><button class="btn" data-x="setname" type="button">写上去</button></div>');
      out.push('</div>');
    } else {
      out.push('<div class="card dim">');
      out.push('<div class="card-meta"><span>纸上姓名栏</span><b>' + esc(nm) + '</b></div>');
      out.push('</div>');
    }

    /* 主线：前情 */
    var pre = cPrev();
    var sc = cScars();
    if (pre || sc) {
      out.push('<div class="card">');
      out.push('<div class="card-t">你身上还带着的东西</div>');
      out.push('<div class="card-p">');
      if (pre) {
        out.push('你上一回是从' + esc(pre.name) + '出来的。<br>' +
          '你身上还有那儿的味道，你自己闻不到。<br>');
      }
      if (sc) {
        out.push('你死过 ' + sc + ' 次。这个数字你记得，别人不记得。<br>' +
          '所以你坐下的时候，先摸了一下自己的胸口。');
      }
      out.push('</div></div>');
    }

    /* 信物不足的提示 */
    if (n < 6) {
      out.push('<div class="card" style="border-color:var(--red-dim)">');
      out.push('<div class="card-t" style="color:var(--red)">桌上只有 ' + n + ' 件</div>');
      out.push('<div class="card-p">' +
        '你把六夜走过来，桌上就该有六件东西。<br>' +
        '现在只有 ' + n + ' 件。<br>' +
        '缺的那几件，纸上是空着的。空着也认，只是认不全。' +
        '</div>');
      out.push('</div>');
    } else {
      out.push('<div class="card" style="border-color:var(--gold-dim)">');
      out.push('<div class="card-t" style="color:var(--gold)">六件都在</div>');
      out.push('<div class="card-p">' +
        '你把它们摆开，一件一件看。<br>' +
        '每一件都是别人给你的。你一直不知道它们有什么用。<br>' +
        '现在它们摆在一张桌子上了。这张桌子不属于你。' +
        '</div>');
      out.push('</div>');
    }

    out.push('<div class="btnrow" style="margin-top:20px">');
    out.push('<a class="btn" href="#/table">看桌上的东西</a>');
    if (n === 0) {
      out.push('<a class="btn ghost" href="#/cert">看那张纸</a>');
    }
    out.push('</div>');

    return out.join('');
  }

  /* ==========================================================
     视图 · 六件东西
     ========================================================== */
  function viewTable() {
    var out = [];
    var n = countHave();

    out.push('<div class="hd">');
    out.push('<div class="hd-k">第一幕 / 3 幕 · 桌 上 · ' + n + ' / 6</div>');
    out.push('<div class="hd-t">摆得不整齐。<br>像是有人一件一件放上去的。</div>');
    out.push('<div class="hd-line"></div>');
    out.push('</div>');

    out.push('<div class="relics">');
    RELICS.forEach(function (r) {
      if (!has(r.id)) {
        out.push('<div class="relic miss">');
        out.push('<div class="relic-h"><span class="relic-n">—</span><span class="relic-t">' +
          esc(r.from) + '</span></div>');
        out.push('<div class="relic-b">这一件你没带回来。</div>');
        out.push('</div>');
        return;
      }
      var seen = !!S.looked[r.id];
      out.push('<div class="relic' + (seen ? ' seen' : '') + ' tap" data-relic="' + r.id + '">');
      out.push('<div class="relic-h"><span class="relic-n">' + (seen ? '■' : '□') +
        '</span><span class="relic-t">' + esc(r.from) + '</span></div>');
      out.push('<div class="relic-b">' + esc(r.nm) + '</div>');
      out.push('<div class="card-p relic-l">' + esc(r.looks) + '</div>');
      out.push('</div>');
    });
    out.push('</div>');

    if (S.readAll) {
      out.push('<div class="card" style="border-color:var(--gold-dim);margin-top:20px">');
      out.push('<div class="card-t" style="color:var(--gold)">六件都看完了</div>');
      out.push('<div class="card-p">' +
        '你把它们按原来的位置摆回去。<br>' +
        '摆完，你发现它们围成一个圈。<br>' +
        '圈中间是空着的。空着的地方正好能放一张纸。' +
        '</div>');
      out.push('<div class="btnrow">');
      out.push('<button class="btn" data-x="assemble" type="button">把那张纸放进去</button>');
      out.push('</div>');
      out.push('</div>');
    } else {
      out.push('<div class="card-p" style="font-size:12.5px;color:var(--mute);margin-top:16px">' +
        '还有 ' + (n - Object.keys(S.looked).length) + ' 件没看过。<br>' +
        '看完六件，你才能把它们摆成那个圈。</div>');
    }

    return out.join('');
  }

  /* ==========================================================
     视图 · 那张纸
     ========================================================== */
  function viewCert() {
    var out = [];
    var nm = S.name || cName() || DEF_NAME;
    var n = countHave();
    var ready = S.assembled;

    out.push('<div class="hd">');
    out.push('<div class="hd-k">第三幕 / 3 幕 · 那 张 纸</div>');
    out.push('<div class="hd-t">出生证明</div>');
    out.push('<div class="hd-s">纸是旧的。字是新的。</div>');
    out.push('<div class="hd-line"></div>');
    out.push('</div>');

    /* 长文档：出生证明本身 */
    out.push('<div class="doc cert">');
    out.push('<div class="doc-h"><span>出 生 医 学 证 明</span><span>省 · 市 · 县</span></div>');
    out.push('<div class="doc-b">');
    CERT_ROWS.forEach(function (r) {
      var cls = 'row';
      if (r.k === '出生时间') cls += ' blank';
      if (r.k === '死亡时间') cls += ' red';
      if (r.k === '姓名') cls += '';
      var v = esc(r.v.replace(/#NAME#/g, nm));
      if (r.k === '姓名') v = '<span class="ink">' + v + '</span>';
      out.push('<div class="' + cls + '"><i>' + esc(r.k) + '</i><span>' + v + '</span></div>');
    });
    out.push('</div></div>');

    out.push('<div class="card">');
    out.push('<div class="card-t">你看懂了两件事</div>');
    out.push('<div class="card-p">' +
      '第一，死亡时间那一栏填的是<b>你出生那一刻</b>。<br>' +
      '不是你后来死的。是你一出生，这张纸就认为你死了。<br><br>' +
      '第二，出生时间那一栏是空的。<br>' +
      '不是没填，是被人擦了。纸上有擦过的痕，擦得很用力，纸都起毛了。<br><br>' +
      '所以这张纸的意思是：' +
      '</div>');
    out.push('<div class="log" style="margin-top:10px">' +
      '此人无出生记录。\n此人死亡记录：与其出生同一刻。\n据此，此人从未出生。\n（档案保留十九年）</div>');
    out.push('</div>');

    if (!ready) {
      out.push('<div class="card" style="border-color:var(--red-dim)">');
      out.push('<div class="card-t" style="color:var(--red)">纸是散的</div>');
      out.push('<div class="card-p">' +
        '纸在你手里是散的。碎成六块，缺了几块就拼不全。<br>' +
        '你现在拼到了 ' + n + ' / 6 块。<br>' +
        '要落笔，得先把它拼起来。' +
        '</div>');
      out.push('<div class="btnrow"><a class="btn ghost" href="#/table">回去看那六件</a></div>');
      out.push('</div>');
      return out.join('');
    }

    /* 落笔区 */
    out.push('<div class="card" style="border-color:var(--gold-dim)">');
    out.push('<div class="card-t" style="color:var(--gold)">笔在你手里</div>');
    out.push('<div class="card-p">' +
      '纸拼起来了。六个信物压在六个角上。<br>' +
      '墨就在旁边，是干的，但你一吹就能用。<br><br>' +
      '你可以做的事不多。' +
      '</div>');

    out.push('<div class="choices">');

    out.push('<button class="choice" data-x="ink-birth" type="button">');
    out.push('<b>在出生时间那一栏，写下“子时”</b>');
    out.push('<i>你把欠的那一栏补上。纸上其它字会淡一点。</i>');
    out.push('</button>');

    out.push('<button class="choice" data-x="ink-death" type="button">');
    out.push('<b>在死亡时间那一栏，写下今天的日子</b>');
    out.push('<i>那一栏已经填好了。你要做的是把它改成今天。</i>');
    out.push('</button>');

    out.push('<button class="choice" data-x="ink-both" type="button">');
    out.push('<b>把两个时间写成同一个</b>');
    out.push('<i>出生时间写成死亡时间那样。让它自相矛盾。</i>');
    out.push('</button>');

    out.push('<button class="choice" data-x="ink-swap" type="button">');
    out.push('<b>把母亲的名字写进死亡那一栏</b>');
    out.push('<i>划掉原来的，写上“沈玉兰”。让死的是别人。</i>');
    out.push('</button>');

    out.push('<button class="choice" data-x="ink-enroll" type="button">');
    out.push('<b>在纸的背面写下“19”</b>');
    out.push('<i>你不知道为什么。你只是觉得那个数字应该写在什么地方。</i>');
    out.push('</button>');

    out.push('<button class="choice" data-x="ink-blank" type="button">');
    out.push('<b>什么都不写，把纸撕了</b>');
    out.push('<i>撕开它。撕成碎屑。扬了。</i>');
    out.push('</button>');

    out.push('<button class="choice" data-x="ink-back" type="button">');
    out.push('<b>把六件东西收起来，还给它们来的地方</b>');
    out.push('<i>驿站、车站、医院、电台、派出所、电梯。</i>');
    out.push('</button>');

    out.push('<button class="choice" data-x="ink-burn" type="button">');
    out.push('<b>把六件东西一起烧了</b>');
    out.push('<i>没有东西能证明你来过，那就干脆不留。</i>');
    out.push('</button>');

    out.push('</div>');
    out.push('</div>');

    /* 提示：某些选项要六件齐 */
    if (n < 6) {
      out.push('<div class="card dim">');
      out.push('<div class="card-p" style="font-size:12px">' +
        '你数了一下压在角上的东西。只有 ' + n + ' 件。<br>' +
        '角和角之间空着的地方，纸是软的，一按就塌。' +
        '</div>');
      out.push('</div>');
    }

    return out.join('');
  }

  /* ==========================================================
     视图 · 你自己
     ========================================================== */
  function viewMe() {
    var nm = S.name || cName() || DEF_NAME;
    var out = [];
    var n = countHave();

    out.push('<div class="hd">');
    out.push('<div class="hd-k">第二幕 / 3 幕 · 你 自 己</div>');
    out.push('<div class="hd-t">' + esc(nm) + '</div>');
    out.push('<div class="hd-s">这一栏不是纸上写的。是你自己知道的。</div>');
    out.push('<div class="hd-line"></div>');
    out.push('</div>');

    out.push('<div class="doc">');
    out.push('<div class="doc-h"><span>自 述</span><span>十九年</span></div>');
    out.push('<div class="doc-b">');
    ME_ROWS.forEach(function (r) {
      out.push('<div class="row' + (r.k === '体质' ? ' hi' : '') + '"><i>' + esc(r.k) +
        '</i><span>' + esc(r.v.replace(/#NAME#/g, nm)) + '</span></div>');
    });
    out.push('<div class="row"><i>死过</i><span>' + cDeaths() + ' 次</span></div>');
    out.push('<div class="row"><i>信物</i><span>' + n + ' / 6</span></div>');
    out.push('</div></div>');

    out.push('<div class="card">');
    out.push('<div class="card-t">关于那道缝</div>');
    out.push('<div class="card-p">' +
      '母亲入院那天已经没有胎心了。产程拖了九个小时，天亮之前她死了。<br>' +
      '你被抱出来的时候是活的。这一点没有人解释得通。<br>' +
      '护士的记录上写着：产房照明故障，约四十秒。原因：不明。<br><br>' +
      '这十九年里你替很多人开过门。<br>' +
      '你从来没有问过，为什么门开在你身上。<br>' +
      '——现在你知道了一点：门不是开在你身上。<br>' +
      '你就是那扇门。' +
      '</div>');
    out.push('</div>');

    out.push('<div class="card">');
    out.push('<div class="card-t">六个夜里，你遇见了什么</div>');
    out.push('<div class="card-p" style="font-size:12.5px">');
    RELICS.forEach(function (r) {
      var got = has(r.id);
      out.push((got ? '· ' : '◦ ') + esc(r.from) + '　—　' +
        (got ? esc(r.nm) : '你没走完这一夜') + '<br>');
    });
    out.push('</div>');
    out.push('</div>');

    var pre = cPrev();
    if (pre) {
      out.push('<div class="card dim">');
      out.push('<div class="card-t" style="font-size:13px">你上一回是从哪儿出来的</div>');
      out.push('<div class="log">' + esc(pre.name) + '　·　' +
        (pre.kind === 'd' ? '已注销' : (pre.kind === 't' ? '看懂了' : '已结')) +
        '　·　第 ' + (pre.n || 1) + ' 次</div>');
      out.push('</div>');
    }

    out.push('<div class="btnrow">');
    out.push('<button class="btn ghost" data-x="clr" type="button">擦掉这一夜</button>');
    out.push('</div>');

    return out.join('');
  }

  /* ==========================================================
     视图 · 结局
     ========================================================== */
  function viewEnding(k) {
    var e = ENDINGS[k] || ENDINGS.blank;
    var nm = S.name || cName() || DEF_NAME;
    var out = [];

    out.push('<div class="ending">');
    out.push('<div class="seal">' + esc(e.seal) + '</div>');
    out.push('<div class="hd-k" style="margin-bottom:10px">' + esc(e.kicker) + '</div>');
    out.push('<h1>' + esc(e.title) + '</h1>');
    e.lines.forEach(function (ln) {
      if (ln === '') { out.push('<p style="height:8px"></p>'); return; }
      out.push('<p>' + esc(ln.replace(/#NAME#/g, nm)) + '</p>');
    });

    out.push('<div class="stat">');
    out.push('<span>结局　<b>' + esc(k) + '</b></span>');
    out.push('<span>类别　<b>' + (e.kind === 'd' ? '死亡' : (e.kind === 's' ? '存活' : '真相')) + '</b></span>');
    out.push('<span>你死过　<b>' + cDeaths() + ' 次</b></span>');
    out.push('<span>信物　<b>' + countHave() + ' / 6</b></span>');
    out.push('</div>');

    out.push('<div class="foot-note">');
    out.push('第七夜 / 出生证明<br>');
    out.push('六夜到此为止。');
    out.push('</div>');

    out.push('<div class="btnrow" style="margin-top:26px">');
    out.push('<a class="btn" href="../index.html">回到六夜</a>');
    out.push('<button class="btn ghost" data-x="again" type="button">重新摆一次</button>');
    out.push('</div>');
    out.push('</div>');

    return out.join('');
  }

  /* ==========================================================
     结局
     ========================================================== */
  function end(k) {
    var e = ENDINGS[k] || ENDINGS.blank;
    if (S.ending) return;
    S.ending = k;
    save();
    cFinish(e.kind, k);
    if (e.kind === 'd') { sfx('deep'); shake(); }
    else if (e.kind === 't') { sfx('rise'); fx('veil'); }
    else { sfx('ok'); }
    go('#/end?k=' + k);
  }

  function shake() {
    if (S.safe) return;
    var b = document.body; if (!b) return;
    b.className = (b.className + ' shake').trim();
    setTimeout(function () {
      b.className = b.className.replace(/\bshake\b/g, '').replace(/\s+/g, ' ').trim();
    }, 420);
  }

  /* ==========================================================
     交互
     ========================================================== */
  function bindView(key) {
    var v = $('#view');
    if (!v) return;

    $$('[data-x]', v).forEach(function (el) {
      el.addEventListener('click', function (ev) {
        ev.preventDefault && ev.preventDefault();
        onAction(el.getAttribute('data-x'));
      });
    });

    $$('[data-relic]', v).forEach(function (el) {
      el.addEventListener('click', function () {
        look(el.getAttribute('data-relic'));
      });
    });

    var nm = $('#nmIn');
    if (nm) {
      nm.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') setname();
      });
    }
  }

  function setname() {
    var el = $('#nmIn');
    var v = el ? String(el.value || '').trim().slice(0, 12) : '';
    if (!v) { toast('总得有个名字。'); sfx('no'); return; }
    S.name = v;
    cName(v);
    sfx('ok');
    toast('写上去了。');
    save();
    route(true);
  }

  /* ---------- 看一件 ---------- */
  function look(id) {
    var r = relicOf(id);
    if (!r || !has(id)) return;
    if (S.looked[id]) {
      sheet(
        '<h3>' + esc(r.from) + '　·　' + esc(r.nm) + '</h3>' +
        '<div class="log">' + r.lines.map(esc).join('\n') + '</div>' +
        '<div class="btnrow"><button class="btn" data-close="1" type="button">放下</button></div>',
        { onMount: function (s) { wireClose(s); } }
      );
      sfx('tap');
      return;
    }

    S.looked[id] = 1;
    S.turns++;
    save();
    sfx('ok');

    sheet(
      '<h3>' + esc(r.from) + '　·　' + esc(r.nm) + '</h3>' +
      '<p>' + esc(r.looks) + '</p>' +
      '<div class="log">' + r.lines.map(esc).join('\n') + '</div>' +
      '<div class="btnrow"><button class="btn" data-close="1" type="button">放下</button></div>',
      { onMount: function (s) { wireClose(s); } }
    );

    var got = 0;
    RELICS.forEach(function (x) { if (has(x.id) && S.looked[x.id]) got++; });
    if (got >= countHave()) {
      S.readAll = true;
      save();
      setTimeout(function () {
        closeSheet();
        sfx('deep');
        toast('六件都看完了。它们围成一个圈。');
        route(true);
      }, 700);
    } else {
      route(true);
    }
  }

  function wireClose(s) {
    var b = s.querySelector('[data-close]');
    if (b) b.addEventListener('click', function () { closeSheet(); route(true); });
  }

  /* ---------- 拼合 ---------- */
  function assemble() {
    if (!S.readAll) { toast('还没看完。'); sfx('no'); return; }
    if (S.assembled) { go('#/cert'); return; }
    S.assembled = true;
    save();
    sfx('ink');
    fx('veil');
    sheet(
      '<h3>拼合</h3>' +
      '<p>你把六件东西一件一件压在纸的六个角上。</p>' +
      '<div class="log">' +
      '第一角：取件码。纸往下沉了一点。\n' +
      '第二角：车票。纸的边对齐了。\n' +
      '第三角：病历。纸变厚了。\n' +
      '第四角：磁带。纸开始有字。\n' +
      '第五角：寻人启事。字开始有颜色。\n' +
      '第六角：小票。纸平了。</div>' +
      '<p style="margin-top:14px">六块拼在一起，是一张完整的纸。<br>' +
      '你低头看，纸上有一个表格。</p>' +
      '<div class="btnrow"><button class="btn" data-go="1" type="button">看那张纸</button></div>',
      {
        onMount: function (s) {
          var b = s.querySelector('[data-go]');
          if (b) b.addEventListener('click', function () {
            closeSheet();
            go('#/cert');
          });
        }
      }
    );
    setTimeout(function () { route(true); }, 100);
  }

  /* ---------- 落笔 ---------- */
  function onAction(x) {
    sfx('tap');

    if (x === 'again') { reset(); return; }
    if (x === 'setname') { setname(); return; }
    if (x === 'assemble') { assemble(); return; }

    if (x === 'ink-birth') { inkBirth(); return; }
    if (x === 'ink-death') { inkDeath(); return; }
    if (x === 'ink-both') { inkBoth(); return; }
    if (x === 'ink-swap') { inkSwap(); return; }
    if (x === 'ink-enroll') { inkEnroll(); return; }
    if (x === 'ink-blank') { inkBlank(); return; }
    if (x === 'ink-back') { inkBack(); return; }
    if (x === 'ink-burn') { inkBurn(); return; }

    if (x === 'clr') {
      sheet(
        '<h3>擦掉这一夜</h3>' +
        '<p>纸上会重新变空。你的六件东西不动。</p>' +
        '<div class="btnrow">' +
        '<button class="btn" data-yes="1" type="button">擦掉</button>' +
        '<button class="btn ghost" data-no="1" type="button">算了</button>' +
        '</div>',
        {
          onMount: function (s) {
            var y = s.querySelector('[data-yes]');
            var n2 = s.querySelector('[data-no]');
            if (y) y.addEventListener('click', function () { closeSheet(); reset(); });
            if (n2) n2.addEventListener('click', function () { closeSheet(); });
          }
        }
      );
      return;
    }
  }

  function inkBirth() {
    if (countHave() < 4) { toast('纸压不住。'); sfx('no'); return; }
    S.inked = 'birth';
    save();
    sfx('ink');
    sheet(
      '<h3>补录</h3>' +
      '<p>你把笔尖放进“出生时间”那一栏。</p>' +
      '<div class="log">' +
      '农历七月十五　子时\n' +
      '（笔迹很稳。稳得不像在写自己的事。）</div>' +
      '<p style="margin-top:14px">写完，纸上的其它字都淡了一点。<br>' +
      '只有“死亡时间”那一栏没有淡。</p>' +
      '<div class="btnrow">' +
      '<button class="btn" data-e="birth" type="button">把纸折起来</button></div>',
      {
        onMount: function (s) {
          var b = s.querySelector('[data-e]');
          if (b) b.addEventListener('click', function () { closeSheet(); end('birth'); });
        }
      }
    );
  }

  function inkDeath() {
    S.inked = 'death';
    save();
    sfx('ink');
    sheet(
      '<h3>改写</h3>' +
      '<p>你把笔尖放在“死亡时间”那一栏。<br>' +
      '那一栏已经填好了，是“农历七月十五 · 子时”。</p>' +
      '<p>你要做的是划掉它，写上今天。</p>' +
      '<div class="log" style="color:var(--red)">' +
      '划掉……写完……\n' +
      '（你的手很稳。）</div>' +
      '<p style="margin-top:14px">屋里安静了一下。<br>' +
      '那种安静不是没有声音，是所有声音同时停了半拍，然后又一起接上。</p>' +
      '<div class="btnrow">' +
      '<button class="btn" data-e="filldeath" type="button" style="border-color:var(--red)">放下笔</button>' +
      '<button class="btn ghost" data-back="1" type="button">写之前再想想</button></div>',
      {
        onMount: function (s) {
          var b = s.querySelector('[data-e]');
          var bk = s.querySelector('[data-back]');
          if (b) b.addEventListener('click', function () { closeSheet(); end('filldeath'); });
          if (bk) bk.addEventListener('click', function () { closeSheet(); S.inked = ''; save(); });
        }
      }
    );
  }

  function inkBoth() {
    if (countHave() < 6) {
      toast('缺了两件，纸撑不住。');
      sfx('no');
      return;
    }
    S.inked = 'both';
    save();
    sfx('ink');
    sheet(
      '<h3>同一个</h3>' +
      '<p>你在“出生时间”那一栏，写下了“农历七月十五 · 子时”。<br>' +
      '跟“死亡时间”一模一样。</p>' +
      '<p>写完，纸没有反应。<br>你等了一会儿。屋里很静。</p>' +
      '<p>然后纸上所有的字开始往中间走。</p>' +
      '<div class="btnrow">' +
      '<button class="btn" data-e="both" type="button">看着它们走</button></div>',
      {
        onMount: function (s) {
          var b = s.querySelector('[data-e]');
          if (b) b.addEventListener('click', function () { closeSheet(); end('both'); });
        }
      }
    );
  }

  function inkSwap() {
    if (countHave() < 6) { toast('你划不动它。'); sfx('no'); return; }
    S.inked = 'swap';
    save();
    sfx('ink');
    sheet(
      '<h3>划掉</h3>' +
      '<p>你划掉了原来那行字。<br>' +
      '纸被划破了。<br>' +
      '你在破口旁边写上“沈玉兰”。</p>' +
      '<div class="log" style="color:var(--red)">' +
      '沈 玉 兰\n' +
      '（一笔一笔。你怕写错。）</div>' +
      '<p style="margin-top:14px">写完，屋里那盏灯灭了。<br>' +
      '不是坏了，是被什么东西挡住了——你听见有人在灯罩后面呼吸。</p>' +
      '<p>“这个不行。”有人说。<br>声音就在你耳朵边上。你没有回头。</p>' +
      '<div class="btnrow">' +
      '<button class="btn" data-e="swap" type="button" style="border-color:var(--red)">不回头</button></div>',
      {
        onMount: function (s) {
          var b = s.querySelector('[data-e]');
          if (b) b.addEventListener('click', function () { closeSheet(); end('swap'); });
        }
      }
    );
  }

  function inkEnroll() {
    S.inked = 'enroll';
    save();
    sfx('ink');
    sheet(
      '<h3>19</h3>' +
      '<p>纸的背面是空的。<br>' +
      '你不知道为什么要写这个数字。你只是觉得，那个数字应该写在什么地方。</p>' +
      '<div class="log">' +
      '19\n' +
      '（写完，笔尖抬起来。）</div>' +
      '<p style="margin-top:14px">你听见了一声很轻的“叮”。<br>' +
      '是电梯到了。</p>' +
      '<div class="btnrow">' +
      '<button class="btn" data-e="enroll" type="button" style="border-color:var(--red)">抬头</button></div>',
      {
        onMount: function (s) {
          var b = s.querySelector('[data-e]');
          if (b) b.addEventListener('click', function () { closeSheet(); end('enroll'); });
        }
      }
    );
  }

  function inkBlank() {
    S.inked = 'blank';
    save();
    sfx('ink');
    sheet(
      '<h3>撕</h3>' +
      '<p>你没有填。<br>' +
      '你把那张纸对折，再对折，然后撕开。</p>' +
      '<p>撕到第三下的时候，你听见有人在很远的地方喊了一声。<br>' +
      '那一声很短，像被谁捂住了嘴。</p>' +
      '<p>你没有停。</p>' +
      '<div class="btnrow">' +
      '<button class="btn" data-e="blank" type="button">撕完</button>' +
      '<button class="btn ghost" data-back="1" type="button">停下</button></div>',
      {
        onMount: function (s) {
          var b = s.querySelector('[data-e]');
          var bk = s.querySelector('[data-back]');
          if (b) b.addEventListener('click', function () { closeSheet(); end('blank'); });
          if (bk) bk.addEventListener('click', function () { closeSheet(); S.inked = ''; save(); });
        }
      }
    );
  }

  function inkBack() {
    S.inked = 'back';
    save();
    sfx('ok');
    sheet(
      '<h3>归位</h3>' +
      '<p>你把这六件东西一件一件收好，装进一个纸袋。</p>' +
      '<p>驿站的门还开着。<br>' +
      '公交站台上没有人。<br>' +
      '医院的护士站换了人。<br>' +
      '电台的门锁着。<br>' +
      '派出所的便民栏前面站着一个老人。<br>' +
      '最后是那部电梯。</p>' +
      '<p>六件都还回去了。</p>' +
      '<div class="btnrow">' +
      '<button class="btn" data-e="back" type="button">走出电梯</button></div>',
      {
        onMount: function (s) {
          var b = s.querySelector('[data-e]');
          if (b) b.addEventListener('click', function () { closeSheet(); end('back'); });
        }
      }
    );
  }

  function inkBurn() {
    S.inked = 'burn';
    save();
    sfx('ink');
    sheet(
      '<h3>烧</h3>' +
      '<p>你把这六件东西堆在铁盆里，点了火。</p>' +
      '<div class="log" style="color:#8a6a3a">' +
      '热敏纸先卷起来，缩成一个小球。\n' +
      '车票烧得最快。\n' +
      '病历有一股消毒水的味道。\n' +
      '磁带最慢。带子散开，黑色的丝在火里扭。\n' +
      '最后是一张寻人启事。火停在照片上，不肯往前。</div>' +
      '<p style="margin-top:14px">你拿棍子拨了一下。<br>' +
      '照片上那个小孩的眼睛，被火烤得皱了起来。</p>' +
      '<div class="btnrow">' +
      '<button class="btn" data-e="abandon" type="button" style="border-color:var(--red)">等火灭</button>' +
      '<button class="btn ghost" data-back="1" type="button">踩灭它</button></div>',
      {
        onMount: function (s) {
          var b = s.querySelector('[data-e]');
          var bk = s.querySelector('[data-back]');
          if (b) b.addEventListener('click', function () { closeSheet(); end('abandon'); });
          if (bk) bk.addEventListener('click', function () { closeSheet(); S.inked = ''; save(); toast('你把火踩灭了。'); });
        }
      }
    );
  }

  /* ==========================================================
     调试台
     ========================================================== */
  var dbgOn = false;
  function toggleDbg() {
    dbgOn = !dbgOn;
    var d = document.getElementById('dbg');
    if (!d) {
      d = document.createElement('div');
      d.id = 'dbg';
      document.body.appendChild(d);
    }
    d.className = dbgOn ? 'on' : '';
    if (!dbgOn) return;
    var rows = [
      ['canon', C ? 'on' : 'off'],
      ['name', S.name || cName() || '—'],
      ['have', countHave() + '/6'],
      ['looked', Object.keys(S.looked).length],
      ['readAll', S.readAll ? 1 : 0],
      ['assembled', S.assembled ? 1 : 0],
      ['inked', S.inked || '—'],
      ['ending', S.ending || '—'],
      ['deaths', cDeaths()],
      ['safe', S.safe ? 1 : 0]
    ];
    var h = rows.map(function (r) {
      return '<div class="dr"><span>' + r[0] + '</span><b>' + String(r[1]) + '</b></div>';
    }).join('');
    h += '<div class="dbtns">';
    h += '<button data-d="lookall" type="button">看完</button>';
    h += '<button data-d="assem" type="button">拼合</button>';
    h += '<button data-d="ends" type="button">结局</button>';
    h += '<button data-d="clr" type="button">清档</button>';
    h += '</div>';
    d.innerHTML = h;
    $$('[data-d]', d).forEach(function (b) {
      b.addEventListener('click', function () { dbgAct(b.getAttribute('data-d')); });
    });
  }
  function dbgAct(k) {
    if (k === 'clr') {
      reset(); dbgOn = false;
      var d = $('#dbg'); if (d) d.className = '';
      return;
    }
    if (k === 'lookall') {
      var c = 0;
      RELICS.forEach(function (r) { if (has(r.id)) { S.looked[r.id] = 1; c++; } });
      S.readAll = true;
    } else if (k === 'assem') {
      S.readAll = true;
      S.assembled = true;
      go('#/cert');
    } else if (k === 'ends') {
      sheet(
        '<h3>结局一览</h3>' +
        '<div class="log">' + Object.keys(ENDINGS).map(function (k2) {
          return '<em>' + k2 + '</em>　' + ENDINGS[k2].kind + '　' + ENDINGS[k2].seal;
        }).join('\n') + '</div>' +
        '<div class="btnrow">' + Object.keys(ENDINGS).map(function (k2) {
          return '<button class="btn ghost" data-e="' + k2 + '" type="button">' + k2 + '</button>';
        }).join('') + '</div>',
        {
          onMount: function (s) {
            $$('[data-e]', s).forEach(function (b2) {
              b2.addEventListener('click', function () {
                closeSheet();
                S.ending = '';
                S.assembled = true;
                S.readAll = true;
                RELICS.forEach(function (r) { S.looked[r.id] = 1; });
                end(b2.getAttribute('data-e'));
              });
            });
          }
        }
      );
      return;
    }
    save();
    renderDbg();
    route(true);
  }
  function renderDbg() { }

  /* ==========================================================
     启动
     ========================================================== */
  function boot() {
    load();
    S.name = S.name || cName();

    var a = $('#audioBtn');
    if (a) a.addEventListener('click', function () {
      S.audio = !S.audio;
      save();
      renderTop();
      if (S.audio) { sfx('ok'); toast('音效开'); }
    });

    var sf = $('#safeBtn');
    if (sf) sf.addEventListener('click', function () {
      S.safe = !S.safe;
      save();
      applyLv();
      renderTop();
      toast(S.safe ? '安全模式' : '安全模式关');
      route(true);
    });

    var mask = $('#mask');
    if (mask) mask.addEventListener('click', function (ev) {
      if (ev.target === mask) closeSheet();
    });

    var q = new URLSearchParams(location.search);
    if (q.get('c') === '1') toggleDbg();

    document.addEventListener('keydown', function (ev) {
      if (ev.ctrlKey && ev.shiftKey && (ev.key === 'D' || ev.key === 'd')) {
        ev.preventDefault && ev.preventDefault();
        toggleDbg();
      }
      if (ev.key === 'Escape') closeSheet();
    });

    window.addEventListener('hashchange', function () { route(true); });

    applyLv();
    route(true);
  }

  window.__FINAL__ = {
    get S() { return S; },
    ENDINGS: ENDINGS,
    RELICS: RELICS,
    BIRTH: BIRTH,
    countHave: countHave,
    has: has,
    stage: stage,
    route: route,
    go: go,
    end: end,
    look: look,
    assemble: assemble,
    setname: setname,
    onAction: onAction,
    reset: reset,
    applyLv: applyLv,
    parseHash: parseHash,
    canon: {
      name: cName, items: cItems, deaths: cDeaths, prev: cPrev,
      scars: cScars, last: cLast, done: cDone, finish: cFinish
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
