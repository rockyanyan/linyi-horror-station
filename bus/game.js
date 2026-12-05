/* 末班公交 —— 环线
   23:47。你是这趟车上唯一还在数人的人。

   三幕：数人 / 报站 / 终点
   零依赖、零网络请求、无外部资源。
*/
(function () {
  'use strict';

  /* ==========================================================
     0 · 数据
     ========================================================== */

  var SKEY = 'h5_bus_v1';
  var SAFE_KEY = 'h5_bus_safe';
  var AUD_KEY  = 'h5_bus_audio';

  var EXTRA_STOP = '西柳营';

  /* 时刻表 18 站。t = 到站时刻（23:47 发车，每站约 2-3 分） */
  var STOPS = [
    { no: 1,  nm: '砖塔胡同',   t: '23:47', on: 2, off: 0, note: '起点' },
    { no: 2,  nm: '西四路口',   t: '23:50', on: 1, off: 0, note: '路口施工' },
    { no: 3,  nm: '白塔寺',     t: '23:53', on: 0, off: 0, note: '无人上下' },
    { no: 4,  nm: '阜成门内',   t: '23:56', on: 0, off: 1, note: '' },
    { no: 5,  nm: '月坛北街',   t: '23:59', on: 1, off: 0, note: '' },
    { no: 6,  nm: '复兴门',     t: '00:02', on: 0, off: 0, note: '无人上下' },
    { no: 7,  nm: '长椿街',     t: '00:05', on: 3, off: 0, note: '夜间班次' },
    { no: 8,  nm: '宣武门',     t: '00:08', on: 0, off: 2, note: '' },
    { no: 9,  nm: '菜市口',     t: '00:11', on: 1, off: 0, note: '' },
    { no: 10, nm: '牛街',       t: '00:14', on: 0, off: 0, note: '无人上下' },
    { no: 11, nm: '广安门内',   t: '00:17', on: 0, off: 1, note: '' },
    { no: 12, nm: '达官营',     t: '00:20', on: 1, off: 0, note: '' },
    { no: 13, nm: '小马厂',     t: '00:23', on: 0, off: 0, note: '无人上下' },
    { no: 14, nm: '北京西站',   t: '00:26', on: 2, off: 0, note: '大钟' },
    { no: 15, nm: '会城门',     t: '00:29', on: 0, off: 1, note: '' },
    { no: 16, nm: '公主坟东',   t: '00:32', on: 0, off: 0, note: '无人上下' },
    { no: 17, nm: '军事博物馆', t: '00:35', on: 0, off: 1, note: '' },
    { no: 18, nm: '白堆子',     t: '00:38', on: 0, off: 0, note: '终点 · 清车' }
  ];

  /* 18 个座位。p=乘客 e=空 me=你
     s1 一眼 / s2 再看一眼 / t3 第三眼（只看特定的人会解锁）
     board 上车点（关键）/ off 下车点 */
  var SEATS = [
    { no: 1, kind: 'e' },
    { no: 2, kind: 'p', nm: '戴安全帽的男人',
      s1: '安全帽放在膝盖上，双手扶着帽檐。帽壳是新的。',
      s2: '帽壳上的水泥没干透，蹭在你这边座位的扶手上。他没有擦。',
      s3: '你问他从哪站上来的。他说：' + EXTRA_STOP + '。然后他补了一句——「你们那站是后加的。」',
      board: EXTRA_STOP, off: '—', tag: 'hat', ask: '你从哪站上来的？' },
    { no: 3, kind: 'p', nm: '抱孩子的女人',
      s1: '孩子睡着了，脸朝里侧，用纱巾盖着。',
      s2: '纱巾一动不动。孩子的脚垂在外面，鞋是干的。她换了个姿势，孩子没跟着动。',
      s3: '「他今天没闹。」她说，「他一直很乖。」她把纱巾往上拉了拉，盖住了孩子的头顶。',
      board: '菜市口', off: '白堆子', tag: 'baby' },
    { no: 4, kind: 'e' },
    { no: 5, kind: 'p', nm: '数零钱的老人',
      s1: '一沓一块的纸币。数完一遍，又数一遍。',
      s2: '他每次数到第八张就重来。你已经听他数了七遍。每一遍都停在八。',
      s3: '你问他一共多少。他抬头看你，说：差两块。然后继续数，还是停在八。',
      board: '西四路口', off: '白堆子', tag: 'coin' },
    { no: 6, kind: 'p', nm: '戴耳机的高中生',
      s1: '校服外套拉链拉到最上面。耳机线垂在胸前。',
      s2: '耳机线没有插头。线的末端是齐的，像被剪过。他随着拍子点头，点得很准。',
      s3: '你摘下他一只耳机。里面没有声音。他还是在点头，跟着的是你的脚步声。',
      board: '长椿街', off: '公主坟东', tag: 'ear' },
    { no: 7, kind: 'e' },
    { no: 8, kind: 'p', nm: '提塑料袋的女人',
      s1: '袋子里是青菜，还有一盒没拆的豆腐。',
      s2: '豆腐盒上的日期是你出生那年的。她一直把袋子往怀里拢，怕你看见。',
      s3: '你问她今天几号。她说了一个日期。那是你上小学的第一天的前一天。',
      board: '月坛北街', off: '小马厂', tag: 'tofu' },
    { no: 9, kind: 'e' },
    { no: 10, kind: 'p', nm: '拿公文包的男人',
      s1: '西装，皮鞋擦过，但鞋帮有灰。',
      s2: '公文包拉链开着一条缝。缝里露出车票，一叠，全都是这一趟的。',
      s3: '你数了一下那叠票。十八张。每一张的日期都是同一天，时间都是 23:47。',
      board: '北京西站', off: '白堆子', tag: 'bag' },
    { no: 11, kind: 'e' },
    { no: 12, kind: 'p', nm: '穿校服的女孩',
      s1: '抱着书包，双手压在书包上。',
      s2: '书包拉链上挂着学生证。照片上的人和她很像，但眼睛不是。',
      s3: '你问她的名字。她说了。那是你的名字。',
      board: '达官营', off: '会城门', tag: 'id' },
    { no: 13, kind: 'me', nm: '你',
      s1: '你坐在这个位置上。座面有一点黏。',
      s2: '你坐在这个位置上。座位上还坐着一个人。',
      s3: '你不记得自己是坐下来的，还是本来就坐在这里。', board: '砖塔胡同', off: '—', tag: 'me' },
    { no: 14, kind: 'e' },
    { no: 15, kind: 'p', nm: '穿白外套的女人',
      s1: '白色外套。袖口有一圈洗不掉的黄。',
      s2: '她在看窗外。玻璃上映出来的方向是反的——她其实在看你。',
      s3: '你问她在看什么。她说：看你什么时候发现。',
      board: '菜市口', off: '白堆子', tag: 'white' },
    { no: 16, kind: 'e' },
    { no: 17, kind: 'p', nm: '打瞌睡的中年男人',
      s1: '头靠在窗上，随着车晃。',
      s2: '车窗在震，他的头没有跟着震。他是贴在玻璃上的，不是靠着的。',
      s3: '你拍了拍他的肩。他睁开眼睛，眼睛是干的。他说：我下一站就下。他已经说了六站。',
      board: '广安门内', off: '军事博物馆', tag: 'sleep' },
    { no: 18, kind: 'e' }
  ];

  /* 报数：每次都多一个人。第 n 次报数 = 11 + n-1 */
  var COUNT_BASE = 11;

  /* 每站的后门状况。right 是正解，rule 指向《环线乘务须知》的条款号——
     这一幕不是猜，是查：把「此刻」的文字对上手册里的一条，就得出开或不开。
     事后弹窗会把条款原文念给你听，让你知道自己错在哪一行。 */
  var DOOR_EVENT = {
    1:  { q: '后门有人按铃。铃响了两下，一直没有停。', a: '开门', b: '不开', right: 'b', rule: 9,
          ok: '车没有停。铃又响了一下，然后安静了。', bad: '后门开了。没有人下去。车厢里少了一个人。' },
    2:  { q: '站台上站着一个人，举着手，没有往车门走。', a: '开门', b: '不开', right: 'b', rule: 10,
          ok: '车滑过去了。那个人的手一直举着，头没动。', bad: '门开了。举着手的人没有上来。他站在门外，看着你。' },
    3:  { q: '报站屏显示：无人上下。可后门自己开了半扇。', a: '开门', b: '不开', right: 'b', rule: 12,
          ok: '你把门推回去，等它关全，才起步。', bad: '你让它开着。门就这么开了一路。' },
    4:  { q: '一个男人从座位上站起来，走到后门边，伸手扶着扶手。', a: '开门', b: '不开', right: 'a', rule: 11,
          ok: '一个男人下去了。路灯把影子拉得很长——影子朝车的方向。', bad: '门没开。那个人在门口站了很久，然后回到座位上。你的 13 号座。' },
    5:  { q: '车外站牌写着「白塔寺」。塑封时刻表上，这一站是第 3 站，你已经开过去了。', a: '开门', b: '不开', right: 'b', rule: 14,
          ok: '你没有开门。你看了三遍站牌。它一直是白塔寺。', bad: '门开了。站牌上的字在你关门的时候变成了「月坛北街」。' },
    6:  { q: '车厢里的灯灭了一下。亮起来时，报站屏是空的，一个字也没有。', a: '开门', b: '不开', right: 'b', rule: 18,
          ok: '你等着。屏上慢慢浮出一个数字，还是 6。', bad: '门开了。灯亮起来的时候，多了一个人站在过道上。' },
    7:  { q: '三个人从前门上来了。你数了他们的脚步：只有两个人的。', a: '开门', b: '不开', right: 'a', rule: 4,
          ok: '三个人都上了车。名册上多了两行。你数他们的影子：只有两个。', bad: '你没有开门。报站屏跳到下一站：白塔寺。你回到了第 3 站。' },
    8:  { q: '后门有人按铃。铃声一直没停，你数不清是响了两下还是更多。', a: '开门', b: '不开', right: 'b', rule: 9,
          ok: '你没有动。铃在你抬手之前自己停了。', bad: '门开了。下车的人没有影子。' },
    9:  { q: '车外站牌两面都有字。这一面写「菜市口」，另一面糊着纸。报站屏显示「达官营」。', a: '开门', b: '不开', right: 'b', rule: 18,
          ok: '车开走了。你没能看到糊着纸的那一面。', bad: '门开了。糊着纸的那一面，写着空白。' },
    10: { q: '报站屏上的站号跳到了 14。现在应该是第 10 站。', a: '开门', b: '不开', right: 'b', rule: 18,
          ok: '你按了「不开」。屏上又跳回站号 10，像什么都没发生。', bad: '门开了。这一站的站名叫「14」。' },
    11: { q: '车门自己开了一半，停在半途。报站屏显示：无人上下。', a: '开门', b: '不开', right: 'b', rule: 12,
          ok: '你把门推回去。它没有再动。', bad: '你让它开完了。没有人上车，也没有人下车。车厢里冷了一点。' },
    12: { q: '后门自己开了。前门没有开，站台上也没有人。报站屏显示：本站无人上下。', a: '开门', b: '不开', right: 'b', rule: 12,
          ok: '你把后门推回去，等它关全，才起步。附表里空着的「异常班次」那一栏，你自己心里填了第一笔。', bad: '门开着，一直没有关。这一趟没有上人，可你听见有人上来了。' },
    13: { q: '报站屏跳了一下，站号显示「19」。站名那一栏是空的。车正在减速。', a: '开门', b: '不开', right: 'b', rule: 15,
          ok: '你没有开。车又加速了。屏上的站号跳回 13，像刚才那一格是别人按的。', bad: '门开了。站名那一栏慢慢浮出三个字，你没看清，门就关上了。座位空了一个。' },
    14: { q: '北京西站。一个男人从座位上站起来，走到后门边，按了铃。', a: '开门', b: '不开', right: 'a', rule: 11,
          ok: '门开了。他下去了。站台上的大钟还是 23:47。你已经走了 27 分钟。', bad: '你没有开门。他站在门边，一直没有回头，也一直没有坐下。' },
    15: { q: '8 号座的女人站起来，走到后门边，一只手按在铃上，另一只手抱着塑料袋。她没有回头。', a: '开门', b: '不开', right: 'a', rule: 11,
          ok: '门开了。她下去了。你没有回头看。你的后背感觉到车厢里少了一个人的温度。', bad: '门没有开。她一直按着铃。铃声越来越轻，最后变成了从她怀里的袋子里传出来的。' },
    16: { q: '报站屏显示：本站上车 5 人。可车外一个人也没有。', a: '开门', b: '不开', right: 'b', rule: 4,
          ok: '你重新数了一遍座位：19 个。而名册上还是 10 行。', bad: '你开了门。现在有 20 个座位。' },
    17: { q: '你听见自己刚才说过的话，从车头那边传过来。报站屏显示：本站无人上下。', a: '开门', b: '不开', right: 'b', rule: 12,
          ok: '你没有开门。那句话说完了。是「我知道了」。你没有说过这句。', bad: '门开了。车头的声音停了。现在它在车厢里。' },
    18: { q: '白堆子。终点站。报站屏显示：清车。车外没有车场，没有灯，也看不见人。', a: '开门', b: '不开', right: 'b', rule: 19,
          ok: '你没有开门。清车没有开始。车也没有停。', bad: '门开了。外面是空的。你听见车厢里有人站起来。' }
  };

  /* 行车记录：每站一行的「上车 / 下车」。这是第二幕交路单的唯一依据，
     全程累计从 10 开始，到第 16 站正好 19 —— 和「座位计数 19」对上。 */
  var LOG = [
    null,
    { t: '23:47', txt: '白堆子方向 发出',        on: 0, off: 0, note: '载客 10' },
    { t: '23:50', txt: '西四路口',              on: 1, off: 0, note: '' },
    { t: '23:53', txt: '白塔寺',                on: 0, off: 0, note: '报站屏闪烁一次' },
    { t: '23:56', txt: '阜成门内',              on: 0, off: 1, note: '' },
    { t: '23:59', txt: '月坛北街',              on: 2, off: 0, note: '' },
    { t: '00:02', txt: '复兴门',                on: 0, off: 1, note: '照明中断 1.4 秒' },
    { t: '00:05', txt: '长椿街',                on: 3, off: 0, note: '脚步声计数 2' },
    { t: '00:08', txt: '宣武门',                on: 0, off: 2, note: '' },
    { t: '00:11', txt: '菜市口',                on: 1, off: 0, note: '' },
    { t: '00:14', txt: '牛街',                  on: 0, off: 0, note: '屏显非站号内容「14」' },
    { t: '00:17', txt: '广安门内',              on: 0, off: 1, note: '后门自行开启' },
    { t: '00:20', txt: '达官营',                on: 2, off: 0, note: '' },
    { t: '00:23', txt: '小马厂',                on: 1, off: 0, note: '' },
    { t: '00:26', txt: '北京西站',              on: 0, off: 0, note: '站钟 23:47' },
    { t: '00:29', txt: '会城门',                on: 0, off: 1, note: '' },
    { t: '00:32', txt: '公主坟东',              on: 5, off: 0, note: '座位计数 19' },
    { t: '00:35', txt: '军事博物馆',            on: 0, off: 0, note: '出现前次对话录音' },
    { t: '00:38', txt: '白堆子',                on: 0, off: 0, note: '未停靠' }
  ];
  /* 交路单上留着的三个格子：第 8 / 12 / 16 站开出时车上人数 */
  var LEDGER_ASK = [8, 12, 16];

  /* 行车记录是第二幕的唯一事实来源：站表上的「上 / 下」由它反写，
     免得玩家在两处看见打架的数字。 */
  (function syncStops() {
    STOPS.forEach(function (s) {
      var L = LOG[s.no];
      if (!L) return;
      s.on = L.on;
      s.off = L.off;
      if (s.no === 16) s.note = '屏显上车 5 人 / 车外无人';
      if (s.no === 13) s.note = '屏显站号 19';
    });
  })();

  /* 乘务员手册（长文档，可滚动） */
  var MANUAL = [
    { h: '环线乘务须知 · 第七版' },
    { h: '一、总则' },
    { t: '1. 本线为环线，起讫同为砖塔胡同，全程十八站，单程不晚于五十二分钟。' },
    { t: '2. 末班车次号 京A·0741。此车次号不参与日常调度，遇雨雪不停开。' },
    { t: '3. 乘务员每班需报数不少于两次，报数须当面，声音须使全车能闻。' },
    { t: '4. 报数以名册为准。名册以外的乘客，不计入车内。' },
    { h: '二、报数' },
    { t: '5. 报数先报，后数。报与数不符者，以报为准。' },
    { t: '6. 第一次报数若与自查之数不符，不必重数，直接报第二次。' },
    { t: '7. 连续三次以上不符者，视为该班次载客正常，无须上报。' },
    { t: '8. 报数中途闻到烧焦气味，可免报一次。此条不记入记录。' },
    { h: '三、开门' },
    { t: '9. 有铃必开。但铃响两下而不停者，非本车之铃。' },
    { t: '10. 站台有人举手而未上车者，可不开。他多半不在这条线上。' },
    { t: '11. 有人下车而车门未开者，应立即补开，并不得回头看。' },
    { t: '12. 无人上下而门自开者，请等门关全，再行起步。' },
    { t: '13. 后门先开、前门上人的班次，均为异常班次，应记入附表。' },
    { h: '四、站名' },
    { t: '14. 本线站名以塑封时刻表为准，表上十八站。' },
    { t: '15. 如遇第十九站，请按「不开」，并不必记录站名。' },
    { t: '16. 第十九站不售票。已售票不退。' },
    { t: '17. 站名以车厢内报站屏为准；报站屏与车外站牌不符时，以报站屏为准。' },
    { t: '18. 若报站屏显示的站号不在表内，请勿报站。' },
    { h: '五、终点' },
    { t: '19. 白堆子为终点站。到站后清车。' },
    { t: '20. 清车后如仍有乘客，请勿催促。他听得见。' },
    { t: '21. 如有乘客询问「哪一站没有下车」，可答「都不下车」。' },
    { t: '22. 如有乘客要求报数，请照报。不必核对。' },
    { t: '23. 如乘客要求入册，可以准许。入册者当日不得离车。' },
    { h: '六、附' },
    { t: '24. 本手册共二十六条。' },
    { t: '25. 第二十四条应为「本手册共二十五条」。' },
    { t: '26. 以上各条如有冲突，以乘客所见为准。' }
  ];

  /* 结局表。kind 决定这一夜在主线里记成什么：
     d 死亡 / s 存活 / t 真相。三样都得有，而且数量要撑得起六个结局。 */
  var ENDINGS = {
    off: {
      kind: 's',
      seal: '已 下 车', title: '你按了铃。',
      lines: [
        '你按了下车铃。铃响得很正常，正常得像一直在等这一下。',
        '车门开了。你走下车，站在没有灯的人行道上。',
        '车没有关门。你在等你回头。',
        '你回头了。车厢里是空的。',
        '你刚才坐的 13 号座位上，还坐着一个人。',
        '他没有看你。他在数人。',
        '第二天你在自己的床上醒过来，胳膊上有硬塑料座椅压出的红印。',
        '你照常上班，照常吃饭。只是从那以后，你坐公交永远坐最后一排。'
      ],
      foot: '你下了车。你没有回头第二次。'
    },
    ride: {
      kind: 'd',
      seal: '未 下 车', title: '你坐着没动。',
      lines: [
        '你决定坐到终点。终点是白堆子。',
        '车停了。报站屏显示：下一站，砖塔胡同。',
        '环线不清车。手册第二十条写着，清车后如仍有乘客，请勿催促。',
        '第二圈开始的时候，车厢里的人都还在原来的座位上。',
        '第三圈，他们开始和你说话。说的都是你第一圈听过的话。',
        '有一个瞬间你想站起来。你发现站起来这个动作，你已经想不起来该怎么做。',
        '天亮以前这趟车还要开三圈。你一直坐在那儿，没有人来叫你。',
        '报数的人念到最后一个名字，停了一下。他念的是你的名字。'
      ],
      foot: '报数的人换了一个。他数得很好，一次也没错。'
    },
    count: {
      kind: 'd',
      seal: '已 入 册', title: '你把自己数了进去。',
      lines: [
        '你走到车头，对着名册说：还有我。',
        '名册上多了一行。字迹是你的。',
        '姓名：{NAME}。上车站：23:47 砖塔胡同。下车站：—。',
        '下车站是空的。手册第二十三条写着：入册者当日不得离车。',
        '你回到 13 号座位。座位上已经有人了。',
        '他抬起头，把安全帽扶正，对你说：往后走，中间空。',
        '你往后走。中间确实空。你站进去，车厢里就满了。',
        '从那以后这趟车每站都停。你每次都站在同一个位置，手扶着同一根立柱。'
      ],
      foot: '你没有下车。你今天没有下车。'
    },
    wrong: {
      kind: 't',
      seal: '记 录 有 误', title: '你指错了人。',
      lines: [
        '你指向了 {SEAT} 号座位。',
        '那个人转过头。他的脸上什么也没有。',
        '报站屏跳了一下：本车乘客 {N} 人。',
        '你刚才数的是 {M}。',
        '车厢里安静了两秒。然后所有人一起开始报数。',
        '他们数的数字，你一个也听不懂。',
        '你终于把两件事对上了：屏上的数永远比车厢里的人多一个。',
        '多出来的那一个，还没上车。他在等有人下车，好坐上那个位置。',
        '这条环线不载客。它收容今晚没地方去的人，一站一站地收到天亮。',
        '你看懂了。看懂不等于下得去。手册第一条写着：全程十八站，单程不晚于五十二分钟。'
      ],
      foot: '名册上的最后一个名字，是你。'
    },
    /* 存活之二：第四站跟着那个下车的人走。门是开着的，你也有腿。 */
    loop: {
      kind: 's',
      seal: '提 前 下 车', title: '你跟着他下了车。',
      lines: [
        '第四站，阜成门内。门开了，那个男人下去了。你跟在他后面。',
        '他没有回头。他走的方向和路灯相反，可路灯一盏一盏亮起来，跟着他的背走。',
        '你跟着他走了四百米。前面出现一家便利店的灯，白得刺眼。',
        '他进去买了一瓶水。收银员问他要不要吸管。他说要。',
        '你站在门口的塑料垫上，忽然发现身上那股车厢味没有了。',
        '第二天你还在。你还是那个数得比旁人多的你，只是不再跟人提这件事。',
        '你进门之前还是敲三下。敲完你会停半秒，听门里有没有人回。'
      ],
      foot: '你把那趟车的十八站背下来了。你没有再坐过末班。'
    },
    /* 死亡之三：不该按的站按了铃。门照着规矩开了，外面没有站台。 */
    bell: {
      kind: 'd',
      seal: '非 停 靠 站', title: '你按了下车铃。',
      lines: [
        '你在报站屏上没有名字的这一站按了下车铃。',
        '铃响了一声，很短。门开了，开得很顺，像等这一下等了很多年。',
        '门外没有站台。有台阶，但没有台阶落地的那一声。',
        '你迈出去。脚没有踩到东西，也没有踩空——底下没有东西可以踩。',
        '门在你身后关上。车厢里没有人回头，也没有人往下看。',
        '报站屏跳回原来的数字，少了一个。没有人报数，也没有人下来找你。',
        '天亮以后清车，清车的人在车厢里数了三遍。数出来的数和昨天一样。'
      ],
      foot: '这一站不售票。已售票不退。'
    }
  };

  /* 结局代号 → kind。自测与结局页都要用它。 */
  var KIND_OF = {};
  Object.keys(ENDINGS).forEach(function (k) { KIND_OF[k] = ENDINGS[k].kind; });

  /* 结局代号 → 给人看的短名（结局页「本篇结局」那一行） */
  var END_NAME = {
    off: '下车', ride: '坐到底', count: '入册',
    wrong: '指错', loop: '提前下车', bell: '非停靠站'
  };
  function enName(k) { return END_NAME[k] || k; }

  /* ==========================================================
     1 · 状态
     ========================================================== */

  function fresh() {
    return {
      act: 1,
      asked: false,
      name: '',
      reports: 0,
      lastCount: null,
      seen: {},          // seat -> 1|2|3
      door: {},          // stopNo -> 'a'|'b'
      stopAt: 1,
      tickets: {},       // 收集到的车票站名
      ledger: {},        // 交路单：站号 -> 填的数字
      ledgerBad: 0,
      ledgerOk: false,
      lv: 0,
      ending: null,
      canonDone: 0,      // 主线只落一次记录
      started: Date.now(),
      suspect: null,
      flags: {}
    };
  }

  var S = fresh();
  var audioOn = false;
  var safeMode = false;
  var timers = [];
  var clockT = null;

  /* ==========================================================
     2 · 工具
     ========================================================== */

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function hhmm(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }

  function later(fn, ms) {
    var t = setTimeout(function () {
      var i = timers.indexOf(t);
      if (i >= 0) timers.splice(i, 1);
      fn();
    }, ms);
    timers.push(t);
    return t;
  }
  function clearTimers() {
    timers.forEach(function (t) { clearTimeout(t); });
    timers = [];
    if (clockT) { clearInterval(clockT); clockT = null; }
  }

  function save() {
    try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) {}
  }
  function load() {
    try {
      var raw = localStorage.getItem(SKEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      var d = fresh();
      Object.keys(d).forEach(function (k) {
        if (o[k] !== undefined && o[k] !== null) S[k] = o[k];
      });
      if (!S.seen || typeof S.seen !== 'object') S.seen = {};
      if (!S.door || typeof S.door !== 'object') S.door = {};
      if (!S.tickets || typeof S.tickets !== 'object') S.tickets = {};
      if (!S.flags || typeof S.flags !== 'object') S.flags = {};
    } catch (e) {}
  }
  function wipe() {
    clearTimers();
    S = fresh();
    try { localStorage.removeItem(SKEY); } catch (e) {}
    safeMode = false;
    try { localStorage.removeItem(SAFE_KEY); } catch (e) {}
    document.body.classList.remove('safe');
    closeModal();
    boot();
  }

  function realNow() {
    var d = new Date();
    return { d: d, hm: hhmm(d), h: d.getHours(), m: d.getMinutes() };
  }

  /* ==========================================================
     2b · 主线层（CANON）
     五篇共用一个存档。下面每一个取值都兜底：canon.js 没被引进来
     的时候，整篇照常可玩，只是那两栏数字显示成「—」。
     ========================================================== */

  var C = (typeof window !== 'undefined' && window.CANON) ? window.CANON : null;

  function canonName(v) { if (!C) return ''; try { return C.name(v) || ''; } catch (e) { return ''; } }
  function canonPrev() { if (!C) return null; try { return C.previous(); } catch (e) { return null; } }
  function canonScars() { if (!C) return 0; try { return C.scars() || 0; } catch (e) { return 0; } }
  function canonDeaths() { if (!C) return 0; try { return C.deaths() || 0; } catch (e) { return 0; } }
  function canonItems() { if (!C) return []; try { return C.items() || []; } catch (e) { return []; } }
  function canonFinish(kind, code) {
    if (!C) return null;
    try { return C.finish('bus', kind, code, { item: 'TICKET' }) || null; } catch (e) { return null; }
  }
  /* 结局类别：死亡 / 存活 / 真相。结局页要用它写字。 */
  function canonKindName(k) { return k === 'd' ? '死亡' : (k === 's' ? '存活' : '真相'); }

  /* ==========================================================
     3 · 音效（WebAudio 合成，无文件）
     ========================================================== */

  var AC = null;
  function ac() {
    if (!AC) {
      try {
        var C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        AC = new C();
      } catch (e) { return null; }
    }
    if (AC.state === 'suspended') { try { AC.resume(); } catch (e) {} }
    return AC;
  }
  function env(g, t, a, d, pk) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(pk, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function sfxChime() {
    var c = ac(); if (!c || !audioOn) return;
    var t = c.currentTime;
    [783.99, 987.77].forEach(function (f, i) {
      var o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      o.connect(g); g.connect(c.destination);
      env(g, t + i * 0.17, 0.01, 0.6, 0.10);
      o.start(t + i * 0.17); o.stop(t + i * 0.17 + 0.8);
    });
  }
  function sfxBell() {
    var c = ac(); if (!c || !audioOn) return;
    var t = c.currentTime;
    var o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = 1568;
    o.connect(g); g.connect(c.destination);
    env(g, t, 0.004, 0.36, 0.13);
    o.start(t); o.stop(t + 0.42);
  }
  function sfxDoor() {
    var c = ac(); if (!c || !audioOn) return;
    var t = c.currentTime;
    var len = Math.floor(c.sampleRate * 0.55);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var ch = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2) * 0.5;
    }
    var src = c.createBufferSource(); src.buffer = buf;
    var f = c.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 820; f.Q.value = 0.7;
    var g = c.createGain(); g.gain.value = 0.09;
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start(t);
  }
  var humNode = null;
  function hum(on) {
    var c = ac(); if (!c) return;
    if (on && audioOn) {
      if (humNode) return;
      var o = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = 46;
      lp.type = 'lowpass'; lp.frequency.value = 175;
      g.gain.value = 0.05;
      o.connect(lp); lp.connect(g); g.connect(c.destination);
      o.start();
      humNode = { o: o, g: g };
    } else if (!on && humNode) {
      try {
        humNode.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.12);
        humNode.o.stop(c.currentTime + 0.45);
      } catch (e) {}
      humNode = null;
    }
  }
  function setAudio(v) {
    audioOn = !!v;
    try { localStorage.setItem(AUD_KEY, audioOn ? '1' : '0'); } catch (e) {}
    renderBar();
    if (audioOn) { ac(); hum(true); } else { hum(false); }
  }

  /* ==========================================================
     4 · 特效
     ========================================================== */

  function fxFlash() {
    if (safeMode) return;
    var b = $('#fx'); if (!b) return;
    var e = document.createElement('div');
    e.className = 'fl';
    b.appendChild(e);
    later(function () { e.remove(); }, 240);
  }
  function fxDim(ms) {
    var b = $('#fx'); if (!b) return;
    var e = document.createElement('div');
    e.className = 'dim';
    e.style.animationDuration = (ms || 1100) + 'ms';
    b.appendChild(e);
    later(function () { e.remove(); }, (ms || 1100) + 80);
  }
  function fxStatic(ms) {
    if (safeMode) return;
    var b = $('#fx'); if (!b) return;
    var e = document.createElement('div');
    e.className = 'sc';
    for (var i = 0; i < 14; i++) {
      var ln = document.createElement('i');
      ln.style.top = (Math.random() * 100) + '%';
      ln.style.animationDelay = (Math.random() * 0.4) + 's';
      e.appendChild(ln);
    }
    b.appendChild(e);
    later(function () { e.remove(); }, ms || 520);
  }
  function shake() {
    if (safeMode) return;
    document.body.classList.add('shake');
    later(function () { document.body.classList.remove('shake'); }, 470);
  }

  /* ==========================================================
     5 · 弹层
     ========================================================== */

  function modal(html, o) {
    o = o || {};
    var m = $('#modal'), b = $('#modalBody');
    if (!m || !b) return;
    b.innerHTML = html;
    m.hidden = false;
    if (o.after) o.after(b);
    if (o.ms) later(closeModal, o.ms);
  }
  function closeModal() {
    var m = $('#modal'); if (m) m.hidden = true;
  }

  /* ==========================================================
     6 · 顶栏 / 页脚
     ========================================================== */

  function renderBar() {
    var a = $('#audioBtn');
    if (a) { a.classList.toggle('on', audioOn); a.title = audioOn ? '音效开' : '音效关'; }
    var s = $('#safeBtn');
    if (s) { s.classList.toggle('on', safeMode); s.title = safeMode ? '安全模式开' : '安全模式关'; }
  }

  function renderFoot() {
    var f = $('#foot'); if (!f) return;
    var h = '';
    if (S.act === 1) {
      h = '<button class="btn primary" data-x="report">报 数</button>' +
          '<button class="btn ghost" data-x="manifest">乘 客 名 册</button>';
    } else if (S.act === 2) {
      h = '<button class="btn primary" data-x="next">下 一 站</button>' +
          '<button class="btn ghost" data-x="manual">乘 务 手 册</button>';
    } else if (S.act === 3) {
      h = '<button class="btn warn" data-x="bell">按 下 车 铃</button>' +
          '<button class="btn ghost" data-x="stay">坐 着 不 动</button>';
    } else {
      h = '<button class="btn primary" data-x="again">重 新 上 车</button>';
    }
    f.innerHTML = h;
    $$('[data-x]', f).forEach(function (b) {
      b.onclick = function () { onAction(b.getAttribute('data-x')); };
    });
  }

  /* ==========================================================
     7 · 第一幕 · 数人
     ========================================================== */

  function occupied() {
    var n = 0;
    SEATS.forEach(function (s) { if (s.kind === 'p' || s.kind === 'me') n++; });
    return n;
  }

  function seatCls(s) {
    var c = ['seat'];
    if (s.kind === 'p') c.push('occ');
    if (s.kind === 'me') c.push('mine');
    if ((S.seen[s.no] || 0) >= 1) c.push('seen');
    if (S.flags.oddSeat === s.no) c.push('odd');
    return c.join(' ');
  }

  function renderSeats(attr) {
    var out = '';
    SEATS.forEach(function (s) {
      out += '<button class="' + seatCls(s) + '" ' + (attr || 'data-seat') + '="' + s.no + '" type="button">' +
        '<span class="sn">' + pad(s.no) + '</span><span class="sd"></span></button>';
    });
    return out;
  }

  function renderAct1() {
    var n = occupied();
    var shown = S.lastCount == null ? '—' : String(S.lastCount);
    var sub;
    if (S.reports === 0) {
      sub = '按「报数」询问本车乘客人数。';
    } else if (S.lastCount === n) {
      sub = '这一次，它和你数的一样。';
    } else {
      sub = '你数的是 <b>' + n + '</b> 人。它说的是 <b>' + S.lastCount + '</b> 人。';
    }

    var h = '';
    h += '<div class="led"><div class="led-in">' +
      '<div class="led-k">本 车 乘 客</div>' +
      '<div class="led-v">' + shown + ' <span style="font-size:16px;letter-spacing:.3em">人</span></div>' +
      '<div class="led-sub">' + sub + '</div></div></div>';

    h += '<div class="cabin">' +
      '<div class="cabin-hd"><span>车 厢 俯 视 · 18 座</span><span class="dir">◀ 行 驶 方 向</span></div>' +
      '<div class="seats">' + renderSeats() + '</div></div>';

    h += '<div class="blk"><div class="blk-hd"><b>你注意到的</b><span>' +
      Object.keys(S.seen).length + ' / 18</span></div>';
    var notes = '';
    SEATS.forEach(function (s) {
      var c = S.seen[s.no] || 0;
      if (c >= 1 && s.kind !== 'me') {
        notes += '<div class="card"><h3>' + pad(s.no) + '　' + esc(s.nm) + '</h3>' +
          '<p>' + esc(c >= 3 ? s.s3 : (c === 2 ? s.s2 : s.s1)) + '</p>' +
          (c >= 2 && s.board ? '<div class="kv"><span>上车</span><b>' + esc(s.board) + '</b>' +
            '<span>下车</span><b>' + esc(s.off || '—') + '</b></div>' : '') +
          '</div>';
      }
    });
    if (!notes) notes = '<p class="tiny">你还没看过任何一个座位。点座位看人，看第二遍、第三遍会不一样。</p>';
    h += notes + '</div>';

    if (S.reports >= 2) {
      h += '<div class="blk"><div class="blk-hd"><b>关于人数</b><span>你的笔记</span></div>' +
        '<p class="tiny">你数了三遍，都是 ' + n + ' 人。名册上有 ' + n + ' 行。报数是 ' + S.lastCount + '。</p></div>';
    }

    return h;
  }

  function seatBy(no) {
    var r = null;
    SEATS.forEach(function (x) { if (x.no === no) r = x; });
    return r;
  }

  function clickSeat(no) {
    var s = seatBy(no);
    if (!s) return;

    var c = S.seen[no] || 0;

    if (s.kind === 'e') {
      S.seen[no] = c === 0 ? 1 : 2;
      save();
      modal('<h2>' + pad(no) + ' 号座</h2>' +
        '<p>' + (c === 0
          ? '空座。座面上有一层薄灰，中间有一块干净的印子，形状像有人坐过。'
          : '还是空的。但你记得刚才它不该是空的。') + '</p>' +
        '<div class="acts" style="margin-top:14px"><button class="btn" data-close>知道了</button></div>');
      render();
      return;
    }

    if (s.kind === 'me') {
      c = Math.min(3, c + 1);
      S.seen[no] = c;
      save();
      modal('<h2>13 号座 · 你</h2><p>' + esc(c >= 3 ? s.s3 : (c === 2 ? s.s2 : s.s1)) + '</p>' +
        '<div class="acts" style="margin-top:14px"><button class="btn" data-close>知道了</button></div>');
      render();
      return;
    }

    c = Math.min(3, c + 1);
    S.seen[no] = c;
    if (c === 2 && s.board) S.tickets[s.board] = (S.tickets[s.board] || 0) + 1;
    save();

    if (c === 1) {
      modal('<h2>' + pad(no) + ' 号座</h2><p>' + esc(s.s1) + '</p>' +
        '<p class="tiny">再看一眼会看得更清楚。点同一个座位。</p>' +
        '<div class="acts" style="margin-top:14px"><button class="btn" data-close>知道了</button></div>');
    } else if (c === 2) {
      modal('<h2>' + pad(no) + ' 号座 · ' + esc(s.nm) + '</h2>' +
        '<p>' + esc(s.s2) + '</p>' +
        '<div class="kv" style="display:flex;gap:12px;font-size:12px;color:#7d90a3;margin:12px 0 0;padding-top:10px;border-top:1px dotted #1c2a3a">' +
        '<span>上车</span><b style="color:#cfd8e3;font-weight:400">' + esc(s.board) + '</b>' +
        '<span>下车</span><b style="color:#cfd8e3;font-weight:400">' + esc(s.off) + '</b></div>' +
        '<p class="tiny" style="margin-top:10px">（车票已记入你的票夹）</p>' +
        '<div class="acts" style="margin-top:14px"><button class="btn" data-close>知道了</button></div>');
    } else {
      modal('<h2>' + pad(no) + ' 号座 · ' + esc(s.nm) + '</h2>' +
        '<p>' + esc(s.s3) + '</p>' +
        '<div class="acts" style="margin-top:14px"><button class="btn" data-close>知道了</button></div>');
    }
    render();
  }

  function doReport() {
    var n = occupied();
    var said = COUNT_BASE + S.reports;
    S.reports++;
    S.lastCount = said;
    save();
    sfxChime();

    if (S.reports === 1) {
      modal('<h2>报数</h2><p>「本车乘客 ' + said + ' 人。」</p>' +
        '<p>你数了一遍：' + n + ' 人。你数了两遍：' + n + ' 人。你数了三遍：' + n + ' 人。</p>' +
        '<p class="tiny">可能是你数错了。手册第五条：报与数不符者，以报为准。</p>' +
        '<div class="acts" style="margin-top:14px"><button class="btn" data-close>再报一次</button></div>');
    } else if (S.reports === 2) {
      modal('<h2>报数</h2><p>「本车乘客 ' + said + ' 人。」</p>' +
        '<p>比上一次多一个。你数出来还是 ' + n + '。</p>' +
        '<p class="tiny">手册第六条：第一次不符，不必重数，直接报第二次。</p>' +
        '<div class="acts" style="margin-top:14px"><button class="btn" data-close>……</button></div>');
      fxStatic(360);
    } else if (S.reports === 3) {
      modal('<h2>报数</h2><p>「本车乘客 ' + said + ' 人。」</p>' +
        '<p>这一次你没有数。你直接报了。报完才发现自己报得那么顺。</p>' +
        '<div class="acts" style="margin-top:14px"><button class="btn" data-close>……</button></div>');
    } else if (S.reports >= 5) {
      S.flags.oddSeat = 7;
      modal('<h2>报数</h2><p>「本车乘客 ' + said + ' 人。」</p>' +
        '<p>你数到 7 号座的时候停了。</p>' +
        '<p>那里坐着一个人。你现在看得见他，但回想不起来他长什么样。</p>' +
        '<p class="tiny">多出来的那些都站在过道里。你刚才从他们中间走过来，是穿过去的。</p>' +
        '<div class="acts" style="margin-top:14px"><button class="btn" data-close>站起来</button></div>');
      shake();
      fxDim(820);
    } else {
      modal('<h2>报数</h2><p>「本车乘客 ' + said + ' 人。」</p>' +
        '<p>你只数出 ' + n + ' 人。差 ' + (said - n) + ' 个。</p>' +
        '<div class="acts" style="margin-top:14px"><button class="btn" data-close>……</button></div>');
    }

    render();

    if (S.reports >= 2 && S.act === 1) {
      later(toAct2, 850);
    }
  }

  function openManifest() {
    var rows = '';
    SEATS.forEach(function (s) {
      if (s.kind === 'e') return;
      var nm = s.kind === 'me' ? (S.name || '你') : s.nm;
      var bd = s.board || '—';
      var off = s.off || '—';
      rows += '<div class="stop"><span class="no">' + pad(s.no) + '</span>' +
        '<span class="nm">' + esc(nm) + '</span>' +
        '<span style="font-size:11px;color:#5d6f82">' + esc(bd) + ' → ' + esc(off) + '</span></div>';
    });
    /* 名册最后那一栏「入册者」永远比你多一行——多的那几行是你在别的夜留下的。 */
    var sc = canonScars();
    var enrolled = '';
    enrolled = '<div class="lgrow" style="margin-top:9px"><span class="lgno">＋</span>' +
      '<span class="lgnm">入册者</span><span style="font-size:11px;color:#5d6f82">' +
      (C ? (sc + 1) + ' 行' : '—') + '</span></div>';
    modal('<h2>乘客名册</h2>' +
      '<p class="tiny">乘务员的册子。字是手写的，墨是新的。共 ' + occupied() + ' 行。</p>' +
      '<div style="margin:12px 0">' + rows + enrolled + '</div>' +
      (S.reports > 0
        ? '<p class="tiny">你刚才报的是 <b style="color:#ffb347">' + S.lastCount + '</b> 人。' +
          '册子上只有 ' + occupied() + ' 行。</p>'
        : '') +
      '<div class="acts" style="margin-top:14px"><button class="btn" data-close>合上</button></div>');
  }

  /* ==========================================================
     8 · 第二幕 · 报站
     ========================================================== */

  function toAct2() {
    if (S.act !== 1) return;
    S.act = 2;
    S.stopAt = 1;
    save();
    render();
    sfxDoor();
    modal('<h2>下一站</h2>' +
      '<p>你站起来，往车头走。</p>' +
      '<p>经过 7 号座的时候，你从那个人身上穿了过去。他没反应。你也没敢回头。</p>' +
      '<p>车头的报站屏亮着。你可以一站一站往下走。每一站都有一个要开门或者不开门的决定。</p>' +
      '<p class="tiny">正解不在你手上。手册在右边。</p>' +
      '<div class="acts" style="margin-top:14px"><button class="btn" data-close>好</button></div>');
  }

  function renderAct2() {
    var cur = STOPS[S.stopAt - 1] || STOPS[STOPS.length - 1];
    var nxt = S.stopAt < STOPS.length ? STOPS[S.stopAt] : null;
    var ev = DOOR_EVENT[S.stopAt];
    var done = S.door[S.stopAt];
    var over = S.stopAt >= STOPS.length && !!done;

    var h = '';
    h += '<div class="led"><div class="led-in">' +
      '<div class="led-k">当 前 站 · ' + pad(cur.no) + ' / 18</div>' +
      '<div class="led-v">' + esc(cur.nm) + '</div>' +
      '<div class="led-sub">' + (nxt
        ? '下一站　<b>' + esc(nxt.nm) + '</b>　' + esc(nxt.t) + '　' + esc(nxt.note || '')
        : '<b>终点站</b>　00:38　清车') + '</div></div></div>';

    if (ev && !done) {
      h += '<div class="blk"><div class="blk-hd"><b>此刻</b><span>需要决定</span></div>' +
        '<div class="quote">' + esc(ev.q) + '</div>' +
        '<div class="acts" style="margin-top:12px">' +
        '<button class="btn primary" data-door="a">' + esc(ev.a) + '</button>' +
        '<button class="btn ghost" data-door="b">' + esc(ev.b) + '</button></div></div>';
    } else if (done) {
      h += '<div class="blk"><div class="blk-hd"><b>刚才</b><span>' +
        (ev && ev.right === done ? '对的' : '错的') + '</span></div>' +
        '<div class="quote">' + esc(ev && ev.right === done ? ev.ok : ev.bad) + '</div></div>';
    }

    /* 第四站阜成门内有人下车。门正好开着，你也有腿。
       这是从玩法里真的能走到的第二条活路，不藏在调试台里。 */
    if (S.stopAt === 4) {
      h += '<div class="blk"><div class="blk-hd"><b>阜成门内</b><span>有人下车</span></div>' +
        '<p class="tiny">那个人站起来的时候扶了一下椅背。他往门口走，走得不快，' +
        '像是知道后面有人跟着也不会回头。</p>' +
        '<div class="acts"><button class="btn ghost" data-x2="follow">跟 他 下 车</button></div></div>';
    }

    /* 没有上下客的站按铃。手册没写这种站能不能开门，只写了一句「非停靠站不得开门」。 */
    if (cur.on === 0 && cur.off === 0) {
      h += '<div class="blk"><div class="blk-hd"><b>这一站没人</b><span>' + esc(cur.nm) + '</span></div>' +
        '<p class="tiny">站牌底下一个人也没有。铃就在扶手上，红色，按下去会响。</p>' +
        '<div class="acts"><button class="btn ghost" data-x2="bellpress">按 下 车 铃</button></div></div>';
    }

    /* 站表 */
    var list = '';
    STOPS.forEach(function (s) {
      var c = 'stop';
      if (s.no < S.stopAt) c += ' done';
      if (s.no === S.stopAt) c += ' now';
      list += '<li class="' + c + '"><span class="no">' + pad(s.no) + '</span>' +
        '<span class="nm">' + esc(s.nm) + '</span>' +
        '<span style="font-size:10px;color:#3b4d61;margin-left:auto">' + esc(s.t) + '</span></li>';
    });
    h += '<div class="blk"><div class="blk-hd"><b>时刻表</b><span>18 站</span></div>' +
      '<ul class="stops">' + list + '</ul></div>';

    /* 行车记录：只写已经过的站。只给「上 / 下」，不给剩余人数——
       剩余人数得自己一趟趟加，这是交路单要你做的事。 */
    var logs = '';
    for (var i = 1; i <= S.stopAt; i++) {
      var L = LOG[i];
      if (!L) continue;
      var mark = (L.on || L.off) ? ('+' + (L.on || 0) + ' / −' + (L.off || 0)) : '—';
      logs += '<div class="logrow' + (i === 10 ? ' pale' : '') + '">' +
        '<span class="logt">' + esc(L.t) + '</span>' +
        '<span class="logc">' + esc(L.txt) + (L.note ? '　' + esc(L.note) : '') + '</span>' +
        '<span class="logd">' + esc(mark) + '</span></div>';
    }
    h += '<div class="blk"><div class="blk-hd"><b>行车记录</b><span>' + S.stopAt + ' 条</span></div>' +
      '<div class="logbox">' + (logs || '<p class="tiny">还没写。</p>') + '</div>' +
      '<p class="tiny" style="margin-top:8px">记录由打印机打出来，一张一张掉在地上。' +
      (S.stopAt >= 10 ? '第十张的字比别的浅。' : '') + '</p></div>';

    /* 票夹 */
    var tk = Object.keys(S.tickets);
    h += '<div class="blk"><div class="blk-hd"><b>票夹</b><span>' + tk.length + ' 张</span></div>';
    if (!tk.length) {
      h += '<p class="tiny">空的。你还没问过任何人。</p>';
    } else {
      h += '<div class="card"><p>' + tk.map(function (k) {
        return esc(k) + (S.tickets[k] > 1 ? ' ×' + S.tickets[k] : '');
      }).join('　·　') + '</p></div>';
    }
    h += '</div>';

    /* 交路单：末栏「开出时车上人数」从第 5 站起被撕掉了。
       前四行印着，看得出算法；后面的得自己按「上/下」加。 */
    if (ev) {
      var lrun = 10, rows = '';
      var TEAR_FROM = 5;
      for (var j2 = 1; j2 <= S.stopAt; j2++) {
        var L2 = LOG[j2]; if (!L2) continue;
        lrun += (L2.on || 0) - (L2.off || 0);
        var valCell;
        if (j2 < TEAR_FROM) {
          valCell = '<span class="lgv">' + lrun + '</span>';
        } else if (LEDGER_ASK.indexOf(j2) >= 0) {
          var got = S.ledger[j2];
          var okc = (got !== undefined && got === lrun);
          valCell = '<input class="lgin' + (S.ledgerOk ? (okc ? ' ok' : ' no') : '') +
            '" data-lg="' + j2 + '" inputmode="numeric" maxlength="2" value="' +
            (got === undefined ? '' : got) + '" placeholder="··" aria-label="第' + j2 + '站开出人数">';
        } else {
          valCell = '<span class="lgv torn">▨</span>';
        }
        rows += '<div class="lgrow"><span class="lgno">' + pad(j2) + '</span>' +
          '<span class="lgnm">' + esc(L2.txt) + '</span>' +
          '<span class="lgon">+' + (L2.on || 0) + '</span>' +
          '<span class="lgoff">−' + (L2.off || 0) + '</span>' + valCell + '</div>';
      }
      /* 撕口：从第 5 行往下，末栏缺一条 */
      var torn = S.stopAt >= TEAR_FROM;
      var remain = LEDGER_ASK.filter(function (n) { return n <= S.stopAt && S.ledger[n] === undefined; }).length;
      h += '<div class="blk"><div class="blk-hd"><b>交 路 单</b><span data-lgstat>' +
        (S.ledgerOk ? '核对无误' : (remain ? '缺 ' + remain + ' 个' : '待核对')) + '</span></div>' +
        '<p class="tiny">车头挂一块夹板，上面夹着当班的交路单。' +
        '最后一栏「开出时车上人数」从第 5 站往下被撕掉了，撕口斜的，一直撕到纸边。</p>' +
        '<p class="tiny">前四行还留着数：10、11、11、10。你看了一会儿才明白他们怎么算的——' +
        '上一站的人数加上这一站的上客，减去下客。</p>' +
        '<div class="lgd' + (torn ? ' tornedge' : '') + '"><div class="lghead">' +
        '<span class="lgno">站</span><span class="lgnm">站名</span>' +
        '<span class="lgon">上</span><span class="lgoff">下</span><span class="lgv">人数</span></div>' +
        rows + '</div>' +
        '<div class="acts" style="margin-top:11px">' +
        '<button class="btn" data-lgok="1">核 对</button></div>';
      if (S.ledgerOk) {
        h += '<div class="quote" style="margin-top:11px">盖章：核对无误。<br>' +
          '第 16 站开出时，车上 19 人。<br>' +
          '你抬起头，数了一遍。车厢里坐着 10 个人。</div>' +
          '<p class="tiny">手册第七条：连续三次以上不符者，视为该班次载客正常，无须上报。</p>';
      } else if (S.ledgerBad) {
        h += '<p class="tiny" style="margin-top:9px;color:#ff7a55">章盖歪了，纸上洇开一小块。' +
          '你回头又看了一遍行车记录。（已核 ' + S.ledgerBad + ' 次）</p>';
      }
      h += '</div>';
    }

    if (over) {
      h += '<div class="blk"><div class="blk-hd"><b>终点</b><span>没有停车</span></div>' +
        '<div class="card"><h3>白堆子</h3>' +
        '<p>车没有停。门没开。报站屏上的字换了一次，换成：</p></div>' +
        '<div class="quote" style="color:#ff5a2b">下一站，' + esc(EXTRA_STOP) + '。</div>' +
        '<p class="tiny">你确认过三遍时刻表。没有这一站。手册第十五条：如遇第十九站，请按「不开」。</p>' +
        '<div class="acts" style="margin-top:12px">' +
        '<button class="btn primary" data-x2="ask">去问是谁</button></div></div>';
    }

    return h;
  }

  /* 交路单核对：三个空格必须全对。这是第二幕的真正门槛。 */
  function checkLedger() {
    var last = LEDGER_ASK[LEDGER_ASK.length - 1];
    if (S.stopAt < last) {
      modal('<h2>还核不了</h2>' +
        '<p>夹板下半截是空的。要等车开出第 ' + last + ' 站，单子才打全。</p>' +
        '<div class="acts" style="margin-top:12px"><button class="btn" data-close>好</button></div>');
      return;
    }
    var run = 10, want = {};
    for (var i = 1; i <= S.stopAt; i++) {
      var L = LOG[i]; if (!L) continue;
      run += (L.on || 0) - (L.off || 0);
      if (LEDGER_ASK.indexOf(i) >= 0) want[i] = run;
    }
    var keys = Object.keys(want);
    var filled = keys.filter(function (k) { return S.ledger[k] !== undefined; });
    if (filled.length < keys.length) {
      S.ledgerBad = 0;
      save(); render();
      modal('<h2>还没填完</h2>' +
        '<p>还有 ' + (keys.length - filled.length) + ' 个格子空着。' +
        '夹板下面压着一支铅笔，笔头是断的。</p>' +
        '<div class="acts" style="margin-top:12px"><button class="btn" data-close>好</button></div>');
      return;
    }
    var allOk = keys.every(function (k) { return S.ledger[k] === want[k]; });
    if (allOk) {
      S.ledgerOk = true;
      S.ledgerBad = 0;
      sfxChime();
      save(); render();
      return;
    }
    S.ledgerBad = (S.ledgerBad || 0) + 1;
    fxStatic(300); shake();
    save(); render();
    if (S.ledgerBad >= 3) {
      /* 手册第七条：连续三次以上不符，视为载客正常。这行字是给乘务员看的，也是给你看的。 */
      S.ledgerOk = true;
      sfxChime();
      save(); render();
    }
  }

  function setLedger(n, v) {
    if (S.ledgerOk) return;
    if (v === '' || v === null) { delete S.ledger[n]; }
    else {
      var num = parseInt(v, 10);
      if (isNaN(num)) { delete S.ledger[n]; } else { S.ledger[n] = num; }
    }
    save();
    var el = $('[data-lg="' + n + '"]');
    if (el) {
      el.classList.remove('ok'); el.classList.remove('no');
      if (S.ledger[n] !== undefined) el.value = S.ledger[n];
    }
    var remain = LEDGER_ASK.filter(function (x) { return S.ledger[x] === undefined; }).length;
    var st = $('[data-lgstat]');
    if (st) st.textContent = remain ? '缺 ' + remain + ' 个' : '待核对';
  }

  function pickDoor(v) {    if (S.door[S.stopAt]) return;
    S.door[S.stopAt] = v;
    save();
    sfxBell();
    var ev = DOOR_EVENT[S.stopAt];
    if (ev && ev.right !== v) {
      fxStatic(340);
      shake();
    } else {
      sfxChime();
    }
    render();
    later(function () {
      var ev2 = DOOR_EVENT[S.stopAt];
      var good = ev2 && ev2.right === v;
      var rt = ev2 && ev2.rule ? ruleText(ev2.rule) : null;
      modal('<h2>' + (good ? '车门' : '车门 · 不对') + '</h2>' +
        '<p>' + esc(ev2 && good ? ev2.ok : ev2.bad) + '</p>' +
        (rt
          ? '<div class="quote" style="margin-top:12px">须知第 ' + ev2.rule + ' 条<br>' +
            esc(rt.replace(/^\d+\.\s*/, '')) + '</div>' +
            '<p class="tiny">这一站的依据是第 ' + ev2.rule + ' 条。</p>'
          : '') +
        '<div class="acts" style="margin-top:14px"><button class="btn" data-close>继续</button></div>');
    }, 420);
  }

  /* 存活之二：第四站跟着下车的人走。这一步不需要看清这车是什么，
     只需要你还想回到有灯的地方。 */
  function followOff() {
    if (S.act !== 2 || S.stopAt !== 4) return;
    modal('<h2>阜成门内</h2>' +
      '<p>他跟你说：这站有人下。你下不下？</p>' +
      '<p>你没想清楚。你只是把外套拿起来，跟着他站到了门口。</p>' +
      '<p>台阶下面是人行道。人行道是硬的，踩下去有声。</p>' +
      '<div class="acts" style="margin-top:14px">' +
      '<button class="btn primary" data-end="loop">下 车</button>' +
      '<button class="btn ghost" data-close>再坐两站</button></div>');
  }

  /* 死亡之三：在没有上下客的站按铃。门会照着规矩开。 */
  function pressBellHere() {
    if (S.act !== 2) return;
    var cur = STOPS[S.stopAt - 1] || STOPS[0];
    if (!(cur.on === 0 && cur.off === 0)) return;
    modal('<h2>' + esc(cur.nm) + '</h2>' +
      '<p>你按了铃。铃很短，只响了一声，不像要停。</p>' +
      '<p>车门开了。开得比哪一站都顺。</p>' +
      '<p>站牌后面是空的。不是没有灯——是那块地方没有被铺过。</p>' +
      '<p class="tiny">手册第十九条：非停靠站不得开门。已开的，不得再关。</p>' +
      '<div class="acts" style="margin-top:14px">' +
      '<button class="btn warn" data-end="bell">迈 出 去</button>' +
      '<button class="btn ghost" data-close>按住门</button></div>');
  }

  function doNextStop() {
    /* 必须先处理当前站的开门决定 */
    if (!S.door[S.stopAt]) {
      modal('<h2>还没决定</h2>' +
        '<p>按「下 一 站」之前，先决定这一站开不开门。</p>' +
        '<div class="acts" style="margin-top:12px"><button class="btn" data-close>好</button></div>');
      return;
    }
    if (S.stopAt >= STOPS.length) {
      toAct3();
      return;
    }
    S.stopAt++;
    save();
    sfxChime();
    sfxDoor();
    if (S.stopAt === 7) fxStatic(300);
    if (S.stopAt === 14) { shake(); fxDim(680); }
    render();

    if (S.stopAt >= STOPS.length) {
      later(function () {
        modal('<h2>白堆子</h2>' +
          '<p>终点站到了。这是时刻表上的最后一站。</p>' +
          '<p>你按了「不开」。车没有停。</p>' +
          '<p>报站屏亮着：下一站，' + EXTRA_STOP + '。</p>' +
          '<p class="tiny">你确认过三遍时刻表。没有这一站。</p>' +
          '<div class="acts" style="margin-top:14px"><button class="btn" data-close>再看站表</button></div>');
      }, 640);
    }
  }

  /* 取手册里第 n 条的原文，用于事后对账 */
  function ruleText(n) {
    var hit = null;
    MANUAL.forEach(function (r) {
      if (!r.t) return;
      var m = /^(\d+)\./.exec(r.t);
      if (m && parseInt(m[1], 10) === n) hit = r.t;
    });
    return hit;
  }

  function openManual() {
    var body = '';
    MANUAL.forEach(function (r) {
      if (r.h) body += '<div style="margin:16px 0 6px;font-size:12px;letter-spacing:.14em;color:#ffb347">' + esc(r.h) + '</div>';
      else body += '<div style="font-size:12.5px;line-height:1.85;color:#9aabbd;margin:0 0 5px">' + esc(r.t) + '</div>';
    });
    modal('<h2>环线乘务须知</h2>' +
      '<p class="tiny">第七版 · 塑封 · 边角卷了 · 共 26 条</p>' +
      '<p class="tiny">第三节讲开门。每一站要做的决定，都能在某一节里找到一句话。</p>' +
      '<div style="max-height:52vh;overflow:auto;border:1px solid #1c2a3a;padding:12px;margin:12px 0">' +
      body + '</div>' +
      '<div class="acts"><button class="btn" data-close>合上</button></div>');
  }

  /* ==========================================================
     9 · 第三幕 · 终点
     ========================================================== */

  function toAct3() {
    S.act = 3;
    save();
    render();
    sfxChime();
    modal('<h2>谁没有下车</h2>' +
      '<p>车停在白堆子，门没开。报站屏写着下一站是 ' + EXTRA_STOP + '。</p>' +
      '<p>你手上有一叠车票。每一张上面都印着一个人在哪里上的车。</p>' +
      '<p>有一张票上的站名，不在时刻表里。</p>' +
      '<p class="tiny">把那张票找出来。这就是没有下车的人——他一直没在这条线上，所以也下不了车。</p>' +
      '<div class="acts" style="margin-top:14px"><button class="btn" data-close>我看看</button></div>');
  }

  function renderAct3() {
    var h = '';
    h += '<div class="led"><div class="led-in">' +
      '<div class="led-k">终 点 站</div>' +
      '<div class="led-v sm">白 堆 子</div>' +
      '<div class="led-sub">门未开启 · 请指出未下车乘客</div></div></div>';

    /* 票夹 = 玩家收集到的票。同时给全量兜底，避免玩家没集齐卡死 */
    var tickets = {};
    Object.keys(S.tickets).forEach(function (k) { tickets[k] = S.tickets[k]; });
    /* 兜底：至少给出所有乘客的上车站各一张 */
    SEATS.forEach(function (s) {
      if (s.kind === 'p' && s.board && !tickets[s.board]) tickets[s.board] = 1;
    });

    /* 票按站名字数+拼音序混排，避免「不在表里的那张」总是排在最后——
       这是第三幕唯一的破绽，不能白送。 */
    var names = Object.keys(tickets).sort(function (a, b) {
      if (a.length !== b.length) return a.length - b.length;
      return a < b ? -1 : (a > b ? 1 : 0);
    });

    h += '<div class="blk"><div class="blk-hd"><b>票 夹</b><span>' + names.length + ' 种</span></div>' +
      '<p class="tiny">票是按你上车问过的顺序收进来的。每张票的正面都印着上车站。' +
      '背面有些写着座位号，有些什么都没有。</p>' +
      '<div class="tk">';
    names.forEach(function (nm) {
      h += '<button class="tkitem" data-tk="' + esc(nm) + '" type="button">' +
        '<span class="tkn">' + esc(nm) + '</span>' +
        '<span class="tkd">上车 · 23:47 前后</span></button>';
    });
    h += '</div></div>';

    /* 提示 */
    h += '<div class="blk"><div class="blk-hd"><b>对照</b><span>时刻表 18 站</span></div>' +
      '<ul class="stops">';
    STOPS.forEach(function (s) {
      h += '<li class="stop' + (s.no === 18 ? ' now' : '') + '">' +
        '<span class="no">' + pad(s.no) + '</span><span class="nm">' + esc(s.nm) + '</span></li>';
    });
    h += '</ul><p class="tiny" style="margin-top:9px">上面那叠票里，有一张的站名不在这 18 个里面。</p></div>';

    h += '<div class="blk"><div class="blk-hd"><b>还有</b><span></span></div>' +
      '<div class="acts"><button class="btn ghost" data-x2="countme">把自己算进名册</button>' +
      '<button class="btn ghost" data-x2="manual3">乘务手册</button></div></div>';

    return h;
  }

  function pickTicket(nm) {
    if (S.act !== 3) return;
    var inTable = false;
    STOPS.forEach(function (s) { if (s.nm === nm) inTable = true; });

    if (nm === EXTRA_STOP && !inTable) {
      S.suspect = nm;
      S.lv = 3;
      save();
      sfxChime();
      var who = null;
      SEATS.forEach(function (s) { if (s.board === EXTRA_STOP) who = s; });
      var realNo = who ? who.no : 2;
      var tries = 0;

      var askSeat = function () {
        modal('<h2>这张票</h2>' +
          '<p>车票上的站名是：<b class="hl">' + esc(nm) + '</b>。</p>' +
          '<p>你翻了三遍时刻表。这一站不在上面。</p>' +
          '<p>票的背面有一行铅笔字，被反复摩挲得快看不见了。你凑到窗边借着站台的余光读，' +
          '读出来是一个两位数——座位号。</p>' +
          '<p class="tiny">你在车上见过他。他坐着，帽子放在膝盖上。</p>' +
          '<input class="inp" id="seatIn" inputmode="numeric" maxlength="2" placeholder="座位号" ' +
          'style="margin-top:12px;max-width:110px">' +
          '<div class="acts" style="margin-top:14px">' +
          '<button class="btn primary" id="seatOk">走 过 去</button></div>',
          {
            after: function (box) {
              var inp = $('#seatIn', box), b = $('#seatOk', box);
              if (inp) { try { inp.focus(); } catch (e) {} }
              var go = function () {
                var v = inp && inp.value ? inp.value.trim() : '';
                if (parseInt(v, 10) === realNo) { reveal(); return; }
                tries++;
                if (tries >= 3) { reveal(true); return; }
                if (inp) { inp.style.borderColor = '#7a2a12'; inp.value = ''; }
                var tip = $('#seatTip', box);
                if (!tip) {
                  tip = document.createElement('p');
                  tip.id = 'seatTip';
                  tip.className = 'tiny';
                  tip.style.color = '#ff7a55';
                  if (box) box.appendChild(tip);
                }
                tip.textContent = tries === 1
                  ? '不对。你从头往车厢后面数了一遍座位。'
                  : '还不对。他在靠前的位置。帽壳上的水泥蹭在了扶手上。';
              };
              if (b) b.onclick = go;
              if (inp) inp.onkeydown = function (e) { if (e && e.key === 'Enter') go(); };
            }
          });
      };

      var reveal = function (gaveUp) {
        modal('<h2>这张票</h2>' +
          '<p>票的背面写着：<b class="hl">' + pad(realNo) + '</b>。</p>' +
          (gaveUp ? '<p class="tiny">你数错了三次。最后还是看清了。</p>' : '') +
          '<p>你走过去问他：您是在哪一站上车的？</p>' +
          '<p>他说：' + esc(nm) + '。</p>' +
          '<p>你说：没有这一站。</p>' +
          '<p>他抬起头。安全帽上的水泥掉了一小块在地上，没有声音。</p>' +
          '<p>「有。」他说，「你们那站是后加的。」</p>' +
          '<p>他把票接过去，用指腹把背面那行铅笔字抹平了。' +
          '「这班车每天都要多开一站，」他说，「多出来的那一站，是给没下成车的人留的。」</p>' +
          '<p class="tiny">手册第十六条：第十九站不售票。已售票不退。</p>' +
          '<div class="acts" style="margin-top:16px">' +
          '<button class="btn primary" data-end="off">按铃下车</button>' +
          '<button class="btn ghost" data-end="ride">坐着不动</button></div>');
      };

      askSeat();
    } else {
      /* 注意：这里不能动 S.reports——那是第一幕「报数」的次数，
         和「指错人」是两件事。混用会让指错 8 次的阈值被第一幕的报数抵掉。 */
      S.wrongPicks = (S.wrongPicks || 0) + 1;
      S.lastCount = COUNT_BASE + S.reports + S.wrongPicks;
      save();
      fxStatic(460);
      shake();
      sfxDoor();
      var last = S.wrongPicks >= 8;
      modal('<h2>不是这张</h2>' +
        '<p>站名：' + esc(nm) + '。时刻表上第 ' +
        (function () { var n = 0; STOPS.forEach(function (s) { if (s.nm === nm) n = s.no; }); return n || '?'; })() +
        ' 站。</p>' +
        '<p>「他下车了。」有人说。</p>' +
        '<p>报站屏跳了一下：本车乘客 ' + S.lastCount + ' 人。</p>' +
        '<p class="tiny">你指错一次，车上就多一个人。</p>' +
        (last
          ? '<p>车厢里有人笑了一声。很短，像咳嗽。</p>' +
            '<p>你回头。所有座位都坐满了，一个空位也没有。</p>'
          : '') +
        '<div class="acts" style="margin-top:14px"><button class="btn" data-close>' +
        (last ? '……' : '再想') + '</button></div>');
      if (last) {
        later(function () { showEnding('wrong', { seat: 0, n: S.lastCount, m: occupied() }); }, 1400);
      }
      render();
    }
  }

  function countMeIn() {
    modal('<h2>把自己数进去</h2>' +
      '<p>车头的名册摊开着。最后一行的下车站是空的。</p>' +
      '<p>手册第二十三条：如乘客要求入册，可以准许。入册者当日不得离车。</p>' +
      '<p>你的名字：</p>' +
      '<input class="inp" id="nmIn" value="' + esc(S.name || '') + '" placeholder="写下你的名字" maxlength="10">' +
      '<p class="tiny" style="margin-top:9px">名册一旦写下，就擦不掉。</p>' +
      '<div class="acts" style="margin-top:14px">' +
      '<button class="btn primary" id="nmOk">写 上</button>' +
      '<button class="btn ghost" data-close>算了</button></div>',
      {
        after: function (box) {
          var ok = $('#nmOk', box);
          var inp = $('#nmIn', box);
          if (!ok) return;
          ok.onclick = function () {
            var v = inp && inp.value ? inp.value.trim().slice(0, 10) : '';
            if (!v) { if (inp) inp.style.borderColor = '#6b2a2a'; return; }
            S.name = v;
            /* 名册上写下的名字，也是主线里的那个名字 */
            try { canonName(S.name); } catch (e) {}
            save();
            closeModal();
            showEnding('count', {});
          };
        }
      });
  }

  /* ==========================================================
     10 · 结局
     ========================================================== */

  function showEnding(kind, ctx) {
    ctx = ctx || {};
    var e = ENDINGS[kind] || ENDINGS.off;
    /* 主线只许落一条记录：重开这一页（刷新、清完再看）不能再记一次。 */
    var first = !S.canonDone;
    /* 结局必须盖住一切：先收掉可能还开着的弹窗，
       否则「指错第八次」会在「不是这张」的小窗后面偷偷换掉整页。 */
    closeModal();
    S.act = 4;
    S.ending = kind;
    S.lv = 4;
    if (first) {
      S.canonDone = 1;
      canonFinish(e.kind, kind);
    }
    save();
    clearTimers();
    if (kind === 'ride') { sfxChime(); hum(true); }
    else { hum(false); sfxDoor(); }
    if (kind === 'wrong') fxStatic(700);

    var n = ctx.n != null ? ctx.n : S.lastCount;
    var m = ctx.m != null ? ctx.m : occupied();

    var lines = e.lines.map(function (l) {
      return l
        .replace(/\{NAME\}/g, S.name || '（空）')
        .replace(/\{SEAT\}/g, pad(ctx.seat || 0))
        .replace(/\{N\}/g, n == null ? '?' : n)
        .replace(/\{M\}/g, m);
    });

    var h = '<div class="led"><div class="led-in">' +
      '<div class="led-k">' + esc(e.seal) + '</div>' +
      '<div class="led-v sm">' + esc(e.title) + '</div></div></div>';

    h += '<div class="blk"><div class="blk-hd"><b>记录</b><span>' + hhmm(new Date()) + '</span></div>';
    lines.forEach(function (l, i) {
      h += '<p class="endline" style="animation-delay:' + (i * 0.5) + 's">' + esc(l) + '</p>';
    });
    h += '</div>';

    /* 主线两栏：没有 canon.js 的时候显示「—」，不报错，也不编数。 */
    var deaths = C ? canonDeaths() : null;
    var items = C ? canonItems() : null;

    h += '<div class="blk"><div class="blk-hd"><b>六夜</b><span>主线</span></div><div class="card"><p>' +
      '本篇结局　<b>' + esc(enName(kind)) + '</b><br>' +
      '类别　<b>' + esc(canonKindName(e.kind)) + '</b><br>' +
      '你死过 <b>' + (deaths == null ? '—' : deaths) + '</b> 次<br>' +
      '信物　<b>' + (items == null ? '—' : items.length + ' / 6') + '</b>' +
      '</p></div></div>';

    h += '<div class="blk"><div class="blk-hd"><b>统计</b><span></span></div><div class="card"><p>' +
      '你在车上待了 ' + Math.max(1, Math.round((Date.now() - S.started) / 1000)) + ' 秒。<br>' +
      '你报数 ' + S.reports + ' 次，最后一次报 ' + (S.lastCount == null ? '—' : S.lastCount) + ' 人。<br>' +
      '你看过 ' + Object.keys(S.seen).length + ' 个座位。<br>' +
      '你走过了 ' + S.stopAt + ' 站，做了 ' + Object.keys(S.door).length + ' 次开门决定。<br>' +
      '你身上有 ' + Object.keys(S.tickets).length + ' 种车票。' +
      (S.wrongPicks ? '<br>你认错了 ' + S.wrongPicks + ' 个人。' : '') +
      (kind === 'count' || kind === 'wrong' ? '<br>名册上的最后一个名字，是' + (S.name || '你') + '。' : '') +
      '</p></div></div>';

    h += '<p class="tiny" style="text-align:center;margin:22px 0 8px">' + esc(e.foot) + '</p>';

    $('#screen').innerHTML = h;
    renderFoot();
    renderBar();
    if (window.scrollTo) window.scrollTo(0, 0);
  }

  /* ==========================================================
     11 · 动作
     ========================================================== */

  function onAction(x) {
    if (x === 'report') { doReport(); return; }
    if (x === 'manifest') { openManifest(); return; }
    if (x === 'next') { doNextStop(); return; }
    if (x === 'manual') { openManual(); return; }
    if (x === 'bell') { sfxBell(); showEnding('off', {}); return; }
    if (x === 'stay') { showEnding('ride', {}); return; }
    if (x === 'again') { wipe(); return; }
  }

  /* ==========================================================
     12 · 渲染
     ========================================================== */

  function render() {
    var scr = $('#screen'); if (!scr) return;
    if (S.act === 4) return;
    if (!S.asked) return;

    var h = S.act === 1 ? renderAct1() : (S.act === 2 ? renderAct2() : renderAct3());
    scr.innerHTML = h;
    renderFoot();
    renderBar();

    $$('[data-seat]', scr).forEach(function (b) {
      b.onclick = function () { clickSeat(+b.getAttribute('data-seat')); };
    });
    $$('[data-door]', scr).forEach(function (b) {
      b.onclick = function () { pickDoor(b.getAttribute('data-door')); };
    });
    $$('[data-tk]', scr).forEach(function (b) {
      b.onclick = function () { pickTicket(b.getAttribute('data-tk')); };
    });
    $$('[data-x2]', scr).forEach(function (b) {
      b.onclick = function () {
        var x = b.getAttribute('data-x2');
        if (x === 'ask') {
          if (!S.ledgerOk) {
            modal('<h2>单子还没核</h2>' +
              '<p>你要站起来，夹板滑了一下。交路单还没核完，你把它按住。</p>' +
              '<p>乘务员说过：不问清楚数，别去问人。</p>' +
              '<div class="acts" style="margin-top:12px"><button class="btn" data-close>回去核</button></div>');
            return;
          }
          toAct3();
        }
        if (x === 'countme') countMeIn();
        if (x === 'manual3') openManual();
        if (x === 'follow') followOff();
        if (x === 'bellpress') pressBellHere();
      };
    });
    $$('[data-lg]', scr).forEach(function (b) {
      b.oninput = function () { setLedger(+b.getAttribute('data-lg'), b.value.trim()); };
      b.onchange = b.oninput;
      /* 只允许数字 */
      b.onkeydown = function (e) {
        var k = e && e.key;
        if (k && !/^[0-9]$/.test(k) && k !== 'Backspace' && k !== 'Delete' &&
            k !== 'Tab' && k !== 'ArrowLeft' && k !== 'ArrowRight') {
          e.preventDefault();
        }
      };
    });
    $$('[data-lgok]', scr).forEach(function (b) {
      b.onclick = function () { checkLedger(); };
    });
  }

  /* ==========================================================
     13 · 开场
     ========================================================== */

  function askName() {
    var now = realNow();
    /* 读取真实环境：当前时间写进开场 */
    var late = now.h >= 22 || now.h < 4;
    var envLine = late
      ? '现在是你那边的 ' + now.hm + '。这个时间还有末班，算是运气。'
      : '现在是 ' + now.hm + '。你不太确定自己为什么在这个时间等一趟末班。';

    /* 本篇专属的阴体开篇：子时生、七月十五、母亲、那道缝、敲门三下。
       只写这一篇用得上的，不解释。 */
    var yin =
      '<p>你是子时生的，农历七月十五。接生的护士后来调走了，档案上没写原因。</p>' +
      '<p>你母亲没从产房出来。你生下来没哭，是被人拍哭的。</p>' +
      '<p>你身上有一道缝，一直没关严。所以你能看见车上坐着几个人，' +
      '别人看见的比这个数少。</p>' +
      '<p>上车的时候，你在车门上敲了三下。</p>' +
      '<p>车里有人回敲了三下。你没回头。你进任何门之前都敲三下，这是习惯。</p>';

    /* 主线：前一篇是谁、死过几次。没有 canon.js 就整段不出现。 */
    var pre = canonPrev();
    var sc = canonScars();
    var preNm = canonPrevName(pre);
    var prevBlock = '';
    if (preNm || sc) {
      prevBlock = '<div class="quote">' +
        (preNm ? '你上一回是从' + esc(preNm) + '出来。<br>' +
          '你身上还有那儿的味道，你自己闻不到。<br>' : '') +
        (sc ? '你死过 ' + sc + ' 次。<br>' +
          '这个数字你记得，别人不记得。' : '') +
        '</div>';
    }

    modal('<h2>末班公交 · 环线</h2>' +
      '<p>' + esc(envLine) + '</p>' +
      yin +
      prevBlock +
      '<p>23:47 发车，18 站，单程 52 分钟。你在砖塔胡同上车，坐 13 号位。</p>' +
      '<p>今晚这一趟，你是唯一还在数人的人。</p>' +
      '<p class="tiny">上车前请留下名字。乘务员要登记。</p>' +
      '<input class="inp" id="fName" maxlength="10" placeholder="你的名字" ' +
      'value="' + esc(presetName()) + '" style="margin-top:12px">' +
      '<div class="acts" style="margin-top:16px">' +
      '<button class="btn primary" id="goBtn">上 车</button></div>',
      {
        after: function (box) {
          var inp = $('#fName', box), go = $('#goBtn', box);
          if (inp) { try { inp.focus(); } catch (e) {} }
          var submit = function () {
            var v = inp && inp.value ? inp.value.trim().slice(0, 10) : '';
            S.name = v || '乘客';
            S.asked = true;
            /* 玩家确认的名字写回主线，下一篇开场要读 */
            try { canonName(S.name); } catch (e) {}
            save();
            closeModal();
            sfxDoor();
            hum(true);
            render();
            later(function () {
              modal('<h2>车厢</h2>' +
                '<p>车厢里比你想的暖。座位是硬塑料的，有一点黏。</p>' +
                '<p>报站屏亮着，显示本车乘客人数。</p>' +
                /* 别人看不见你看得见：站台上多站着一个人，屏上多出一站。没有解释。 */
                '<p>车窗外站台上站着一个人，一动不动，也不看车。' +
                '你转头看别的乘客，没有一个人在往外看。</p>' +
                '<p>报站屏滚过一行站名，很快被下一行顶掉。那一行的字你记住了，' +
                '可你在时刻表上找不到它。</p>' +
                '<p class="tiny">——点座位看人，同一个座位点三次会看到三个层次。按「报数」问它车上有几个人。</p>' +
                '<div class="acts" style="margin-top:14px"><button class="btn" data-close>好</button></div>');
            }, 620);
          };
          if (go) go.onclick = submit;
          if (inp) inp.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.keyCode === 13) submit();
          });
        }
      });
  }

  /* 主线里上一篇的名字；bus 自己是上一篇的时候不重复报自己的名字 */
  function canonPrevName(pre) {
    if (!pre) return '';
    try {
      if (pre.id === 'bus') return '';
      return pre.name || pre.id || '';
    } catch (e) { return ''; }
  }

  /* 开场输入框的预填：主线里已经记过名字就用它 */
  function presetName() {
    if (S.name) return S.name;
    return canonName() || '';
  }


  /* ==========================================================
     14 · 调试台
     ========================================================== */

  function dbg() {
    modal('<h2>调试台</h2>' +
      '<p class="tiny">act=' + S.act + ' lv=' + S.lv + ' reports=' + S.reports +
      ' last=' + S.lastCount + ' stopAt=' + S.stopAt +
      ' seen=' + Object.keys(S.seen).length + ' tickets=' + Object.keys(S.tickets).length +
      ' ending=' + (S.ending || '—') + '</p>' +
      '<div class="acts" style="margin-top:12px">' +
      '<button class="btn" data-dbg="a1">第一幕</button>' +
      '<button class="btn" data-dbg="a2">第二幕</button>' +
      '<button class="btn" data-dbg="a3">第三幕</button></div>' +
      '<div class="acts" style="margin-top:9px">' +
      '<button class="btn" data-dbg="endoff">结局·下车</button>' +
      '<button class="btn" data-dbg="endride">结局·不动</button>' +
      '<button class="btn" data-dbg="endcount">结局·入册</button></div>' +
      '<div class="acts" style="margin-top:9px">' +
      '<button class="btn" data-dbg="endloop">结局·跟下车</button>' +
      '<button class="btn" data-dbg="endbell">结局·按铃站</button>' +
      '<button class="btn" data-dbg="endwrong">结局·指错人</button></div>' +
      '<div class="acts" style="margin-top:9px">' +
      '<button class="btn" data-dbg="reveal">全部看穿</button>' +
      '<button class="btn warn" data-dbg="reset">清空存档</button></div>' +
      '<div class="acts" style="margin-top:9px"><button class="btn ghost" data-close>关闭</button></div>',
      {
        after: function (box) {
          $$('[data-dbg]', box).forEach(function (b) {
            b.onclick = function () {
              var k = b.getAttribute('data-dbg');
              closeModal();
              if (k === 'a1') { S.asked = true; S.act = 1; save(); render(); }
              if (k === 'a2') { S.asked = true; S.act = 1; toAct2(); }
              if (k === 'a3') { S.asked = true; S.stopAt = STOPS.length; toAct3(); }
              if (k === 'endoff') showEnding('off', {});
              if (k === 'endride') showEnding('ride', {});
              if (k === 'endcount') { if (!S.name) S.name = '乘客'; showEnding('count', {}); }
              if (k === 'endloop') showEnding('loop', {});
              if (k === 'endbell') showEnding('bell', {});
              if (k === 'endwrong') showEnding('wrong', { seat: 0, n: S.lastCount, m: occupied() });
              if (k === 'reveal') {
                SEATS.forEach(function (s) { if (s.kind !== 'e') S.seen[s.no] = 3; if (s.board) S.tickets[s.board] = 1; });
                save(); render();
              }
              if (k === 'reset') wipe();
            };
          });
        }
      });
  }

  /* ==========================================================
     15 · 启动
     ========================================================== */

  function boot() {
    clearTimers();
    load();
    /* 主线里记过名字的话，这次开场先把它填上。没有 canon.js 就什么都不做。 */
    if (!S.name) {
      var pre0 = canonName();
      if (pre0) S.name = pre0;
    }
    try { audioOn = localStorage.getItem(AUD_KEY) === '1'; } catch (e) {}
    safeMode = (location.hash || '').indexOf('safe') >= 0;
    if (safeMode) document.body.classList.add('safe');

    var q = '';
    try { q = new URLSearchParams(location.search).get('c') || ''; } catch (e) {}

    document.addEventListener('keydown', function (e) {
      if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault(); dbg();
      }
    });

    var ab = $('#audioBtn');
    if (ab) ab.onclick = function () { setAudio(!audioOn); };
    var sb = $('#safeBtn');
    if (sb) sb.onclick = function () {
      safeMode = !safeMode;
      document.body.classList.toggle('safe', safeMode);
      try { localStorage.setItem(SAFE_KEY, safeMode ? '1' : '0'); } catch (e) {}
      renderBar();
      if (safeMode) {
        modal('<h2>安全模式</h2><p>已关闭闪烁、抖动与强对比切换。不影响任何玩法与结局。</p>' +
          '<div class="acts" style="margin-top:12px"><button class="btn" data-close>好</button></div>');
      }
    };

    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-close]') : null;
      if (t) { closeModal(); return; }
      var en = e.target && e.target.closest ? e.target.closest('[data-end]') : null;
      if (en) { closeModal(); showEnding(en.getAttribute('data-end'), {}); return; }
    });

    var m = $('#modal');
    if (m) m.addEventListener('click', function (e) { if (e.target === m) closeModal(); });

    renderBar();

    if (!S.asked) {
      askName();
    } else if (S.act === 4) {
      showEnding(S.ending || 'off', {});
    } else {
      hum(true);
      render();
    }

    if (q === '1') later(dbg, 320);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  /* 自测出口 */
  window.__bus = {
    getS: function () { return S; },
    reset: wipe,
    render: render,
    act1: function () { S.asked = true; S.act = 1; save(); render(); },
    act2: function () { S.asked = true; S.act = 1; toAct2(); },
    act3: function () { S.asked = true; S.stopAt = STOPS.length; toAct3(); },
    ending: showEnding,
    seats: SEATS, stops: STOPS, manual: MANUAL, doorEvents: DOOR_EVENT,
    clickSeat: clickSeat, pickDoor: pickDoor, pickTicket: pickTicket,
    doReport: doReport, doNextStop: doNextStop,
    checkLedger: checkLedger, setLedger: setLedger,
    ledgerAsk: LEDGER_ASK, log: LOG,
    extraStop: EXTRA_STOP, countBase: COUNT_BASE, occupied: occupied,
    endings: ENDINGS, kindOf: KIND_OF,
    followOff: followOff, pressBellHere: pressBellHere,
    manifest: openManifest,
    canon: {
      has: function () { return !!C; },
      name: canonName, prev: canonPrev, scars: canonScars,
      deaths: canonDeaths, items: canonItems, finish: canonFinish
    }
  };
})();
