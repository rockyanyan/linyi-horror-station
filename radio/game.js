/* ============================================================
   午夜电台 · 长夜守夜
   radio/index.html 专用脚本。纯静态，零外部请求。
   三幕：调谐 / 比对 / 拨入
   ------------------------------------------------------------
   结构：
     §A 数据（电台、物件、稿件、磁带模板、问题）
     §B 状态与存档
     §C 小工具
     §D WebAudio 合成（白噪底噪 + 节目音）
     §E Canvas（VU 表 / 瀑布 / 波段条 / 刻度盘）
     §F 打字机
     §G 第一幕
     §H 第二幕
     §I 第三幕
     §J 结局
     §K 档案与文档面板
     §L 调试台 / 安全模式 / 启动
   ============================================================ */

(function () {
  'use strict';

  var SAVE_KEY = 'h5_radio_v1'; var PKEY_PRO = 'h5_radio_pro_v1'; var FREQ_MIN = 87.5; var FREQ_MAX = 108.0; var STEP = 0.1;
  var LOOP_MS = 12000; var TYPE_MS = 26;

  /* ==========================================================
     §A 数据
     ========================================================== */

  /* 频段上的台。kind 决定这个台说什么。
     107.9 在第三幕之前只有一个载波 —— 没有节目。 */
  var STATIONS = [
    { f: 87.9, name: '省台二套', kind: 'dead' },
    { f: 89.3, name: '戏曲欣赏', kind: 'opera' },
    { f: 91.5, name: '气象转发', kind: 'weather' },
    { f: 94.1, name: '交通路况', kind: 'traffic' },
    { f: 96.6, name: '重播中继', kind: 'relay' },
    { f: 99.7, name: '长夜守夜', kind: 'main' },
    { f: 101.3, name: '同频干扰', kind: 'ghost' },
    { f: 103.7, name: '无节目（有载波）', kind: 'silent' },
    { f: 106.4, name: '未登记', kind: 'unk' },
    { f: 107.9, name: '——', kind: 'self' }
  ];

  /* 调到副台时，节目窗口里出现的短稿 */
  var STATION_COPY = {
    '87.9': [
      '（载波稳定，没有节目。）',
      '你等了四十秒。四十一秒的时候，底噪里有一个呼吸声，',
      '吸进去，停住，没有呼出来。',
      '然后就没有了。'
    ],
    '89.3': [
      '……锣鼓经第三段，接下来请听《借东风》。',
      '（掌声。掌声比刚才短了两秒。台上的人好像少了一半。）',
      '……好，我们再来一遍《借东风》。'
    ],
    '91.5': [
      '省气象台，十一点发布：今夜有雨，雨量中到大。',
      '请注意，本台只发布到十一点。',
      '十一点以后的天气，没有预报。'
    ],
    '94.1': [
      '京广线 K107 公里处事故处理完毕，请绕行。',
      '重复：请绕行。',
      '（路况播报员停了一下。）',
      '……刚才那条，是去年的。'
    ],
    '96.6': [
      '以下为本台重播内容。',
      '（重播内容与原节目有一处不同，本台不负责说明。）'
    ],
    '101.3': [
      '（两个声音同时说话，相差半秒。）',
      '……我是邵平……我是邵平……',
      '……你在听……你在听……',
      '（后一个声音先把话说完了。）'
    ],
    '103.7': [
      '（有载波。载波很干净。）',
      '（没有节目。）',
      '（你把手放在喇叭上。喇叭是凉的。）'
    ],
    '106.4': [
      '（这里本来应该有一个台。）',
      '（登记表上写着：106.4，备用。备用到哪一年，表上没写。）'
    ]
  };

  /* ---- 16 件可读物件 ---- */
  /* doc 行前缀：H| 小标  P| 正文  M| 等宽  R| 分隔 */
  var INFO = [
    {
      id: 'schedule',
      kind: '播出单',
      name: '本周播出单（铅笔）',
      doc: [
        'H|长夜守夜 · 本周播出单 · 贴于机房门口',
        'M|00:00 — 03:00   长夜守夜（重播）',
        'M|03:00 — 05:00   （空）',
        'M|05:00 — 06:00   晨间预告（录音）',
        'M|06:00 — 23:00   （空）',
        'R|',
        'P|单子是铅笔写的，每一格后面留一个签字的位置。',
        'P|03:00 那一格的签字被擦过很多次，纸面起了毛。最后一次擦得很急，把格线也擦掉了。',
        'P|最下面多出一行，是圆珠笔，笔迹和上面的不是同一个人：',
        'M|03:00 以后不要关机。机器冷下来会有回声。',
        'P|这行字下面还压着铅笔的痕迹。侧着光看，痕迹里是一个名字，被擦过两遍。',
        'P|你认了半天，只认出最后一个字：平。'
      ]
    },
    {
      id: 'tapelog',
      kind: '录音目录',
      name: '磁带库 · 甲组目录',
      doc: [
        'H|磁带库 · 甲组 · 第 1 排至第 3 排',
        'M|编号   日期        时长     标签',
        'M|A-01   2004.03.11  03:00    长夜守夜 01',
        'M|A-02   2004.03.12  03:00    长夜守夜 02',
        'M|A-03   2004.03.13  03:00    长夜守夜 03',
        'M|A-04   2004.03.14  03:00    长夜守夜 04（重录）',
        'M|A-05   2004.03.15  03:00    长夜守夜 05',
        'M|A-06   2004.03.16  03:00    长夜守夜 06',
        'M|A-07   2004.03.17  03:00    长夜守夜 07',
        'M|A-08   2004.03.18  03:00    长夜守夜 08（重录）',
        'M|A-09   2004.03.19  03:00    长夜守夜 09（带壳裂）',
        'M|A-10   2004.03.20  03:00    长夜守夜 10',
        'M|A-11   2004.03.21  03:00    长夜守夜 11',
        'M|A-12   2004.03.22  03:00    长夜守夜 12',
        'M|A-13   2004.03.23  03:00    长夜守夜 13（重录）',
        'M|A-14   2004.03.24  03:00    长夜守夜 14',
        'R|',
        'P|每一盘都标着三小时。',
        'P|每一盘实际只剩十七分钟的内容，后面全是底噪。十七分钟很准，像有人把带子剪过。',
        'P|A-09 的带壳裂了一道口，裂口里塞着一张折了两次的纸条，字很小：',
        'M|不要在第七遍之后录。',
        'P|纸条背面还有半句话，被磨掉了：',
        'M|录到第七遍，带子上会多一个人。'
      ]
    },
    {
      id: 'letters',
      kind: '听众来信',
      name: '听众来信 · 三封',
      doc: [
        'H|听众来信 · 待播（装订在一起，共三封）',
        'P|第一封，信纸是横格的，折了四折：',
        'P|“邵老师：我家那台机器只能收到你们一个台。别的地方都是沙沙响。我儿子说是我天线没接好，他接了三回。我想问一句，你们台几点下班？我晚上起夜，两点多还能听见。谢谢。”',
        'P|落款：城西纺织厂宿舍 陈。没有日期。',
        'R|',
        'P|第二封，信封上没有邮戳，直接在门口信箱里：',
        'P|“请不要念我的名字。上个月十九号那一期，你念了我的名字，我妈第二天问我什么时候上过电台。我说没有。她说她听见了，还听见我说了话。”',
        'R|',
        'P|第三封只有一行，字很大，像是手不太稳：',
        'P|“第七遍不对。”',
        'P|背面用同样的笔补了三个字，笔画挤在一起：',
        'P|“我也不对。”'
      ]
    },
    {
      id: 'freqtable',
      kind: '频率表',
      name: '频率登记表（机房抄本）',
      doc: [
        'H|本台频率登记表 · 抄本',
        'M|频率     名称            功率     状态',
        'M| 87.9    省台二套        1 kW     正常',
        'M| 89.3    戏曲欣赏        1 kW     正常',
        'M| 91.5    气象转发        0.5 kW   定时',
        'M| 94.1    交通路况        1 kW     正常',
        'M| 96.6    重播中继        2 kW     正常',
        'M| 99.7    长夜守夜        2 kW     正常',
        'M|101.3    同频干扰        ——       未排除',
        'M|103.7    （无节目）      2 kW     载波',
        'M|106.4    备用            ——       停用',
        'M|107.9    ——              ——       ——',
        'R|',
        'P|107.9 那一行的四个字段全是横杠，连“停用”都懒得写。',
        'P|表是钢笔抄的，抄到 107.9 的时候，笔尖在纸上顿了一下，把纸戳破了。',
        'P|破洞的背面贴着一层胶带，胶带下面能看见一点蓝墨水，像是有人把原来的字盖掉了。'
      ]
    },
    {
      id: 'plate',
      kind: '机器铭牌',
      name: '发射机铭牌',
      doc: [
        'H|发 射 机 · 铭 牌',
        'M|型号        TX-3 型调频发射机',
        'M|出厂        1973 年 4 月',
        'M|厂号        0471',
        'M|额定功率    2 kW',
        'M|冷却        强制风冷',
        'M|铭牌编号    复刻（2）',
        'R|',
        'P|“出厂”那一栏的漆被刮开过，底下还有一层数字。',
        'P|你侧着光看：1973 下面压着的是 1993。',
        'P|“铭牌编号 复刻（2）”说明这块牌子是后来重新做的。原来的那块，不知道去了哪里。',
        'P|机器右下角有一个手刻的字母，刻在铁皮上，很深：',
        'M|平',
        'P|刻这个字的人显然刻了很多次才刻好。'
      ]
    },
    {
      id: 'repair',
      kind: '维修记录',
      name: '维修记录（长）',
      doc: [
        'H|TX-3 发射机 · 维修记录 · 第 7 册',
        'M|页 01  1993.11.02  更换电源变压器。正常。',
        'M|页 02  1993.11.09  更换电源变压器。正常。',
        'M|页 03  1993.11.16  更换电源变压器。原因同上。',
        'M|页 04  1993.11.23  变压器又坏了。这次没有换，只把它拆下来擦了擦，装回去就正常了。',
        'M|页 05  1993.11.30  正常。',
        'M|页 06  1993.12.07  正常。备注：夜里机器会自己升温，比白天高 6 度。',
        'M|页 07  1993.12.14  正常。备注：同上。',
        'M|页 08  1993.12.21  正常。备注：升温时间推迟了四分钟。',
        'M|页 09  1993.12.28  正常。备注：推迟了八分钟。',
        'M|页 10  1994.01.04  正常。备注：推迟了十一分钟。',
        'M|页 11  1994.01.11  正常。',
        'M|页 12  1994.01.18  机器在 02:47 自动开机。没有人按。值班员在楼下。',
        'M|页 13  1994.01.25  同上。02:53。',
        'M|页 14  1994.02.01  同上。03:01。',
        'M|页 15  1994.02.08  同上。03:08。',
        'M|页 16  1994.02.15  同上。03:14。',
        'M|页 17  1994.02.22  同上。03:21。',
        'M|页 18  1994.03.01  同上。03:29。',
        'M|页 19  1994.03.08  同上。03:36。',
        'M|页 20  1994.03.15  同上。03:44。',
        'M|页 21  1994.03.22  同上。03:51。',
        'M|页 22  1994.03.29  同上。03:58。',
        'M|页 23  1994.04.05  同上。04:06。备注：天已经亮了。',
        'M|页 24  1994.04.12  同上。04:13。备注：天亮以后播出去的声音是黑的。',
        'M|页 25  1994.04.19  同上。04:20。',
        'M|页 26  1994.04.26  同上。04:28。备注：值班员换了人。上一个没来。',
        'M|页 27  1994.05.03  同上。04:35。备注：新值班员说，机器会叫他名字。',
        'M|页 28  1994.05.10  同上。04:42。备注：他说叫的不是现在这个名字。',
        'M|页 29  1994.05.17  同上。04:50。',
        'M|页 30  1994.05.24  同上。04:57。备注：他只来了一天。',
        'M|页 31  1994.05.31  同上。05:04。',
        'M|页 32  1994.06.07  同上。05:12。备注：记录人一栏空着。没人签。',
        'M|页 33  1994.06.14  同上。05:19。备注：同上。',
        'M|页 34  1994.06.21  同上。05:26。备注：同上。',
        'M|页 35  1994.06.28  同上。05:34。备注：同上。',
        'M|页 36  1994.07.05  同上。05:41。备注：同上。',
        'M|页 37  1994.07.12  同上。05:48。备注：同上。',
        'M|页 38  1994.07.19  同上。05:56。备注：同上。',
        'M|页 39  1994.07.26  同上。06:03。备注：机器比天亮早了。',
        'M|页 40  1994.08.02  本册至此为止。下一页是空白。',
        'R|',
        'P|第 40 页之后还有三十几页，全是空白，只有最右下角有一个用铅笔写的页码，每个页码都不一样。',
        'P|最后一页的页码是 7。'
      ]
    },
    {
      id: 'duty',
      kind: '值班表',
      name: '夜间值班表',
      doc: [
        'H|夜间值班表 · 十月份',
        'M|日期      00:00-03:00      03:00-06:00',
        'M|10.01     邵  平           （空）',
        'M|10.02     邵  平           （空）',
        'M|10.03     邵  平           （空）',
        'M|10.04     邵  平           （空）',
        'M|10.05     邵  平           （空）',
        'M|10.06     邵  平           （空）',
        'M|10.07     （空）           （空）',
        'M|10.08     邵  平           （空）',
        'R|',
        'P|10.07 那一格的空白处有一道横线，像是原本写了名字，又被一条直线划掉，划得很用力。',
        'P|横线的两头都出了格，划到了 10.06 和 10.08 那两格里。',
        'P|值班表只排到十月八号。后面没有纸了，可表框还画着，一直画到纸边。'
      ]
    },
    {
      id: 'bill',
      kind: '电费单',
      name: '电费单（机房）',
      doc: [
        'H|电 费 通 知 单',
        'M|户名    市广播站 · 机房',
        'M|表号    B-0471',
        'M|上月读数   18 402',
        'M|本月读数   21 977',
        'M|用电量     3 575 度',
        'M|计费月份   十月',
        'R|',
        'P|机房只有一台发射机、一盏灯、一台风扇。',
        'P|上个月的单子上，用电量是 3 575 度。',
        'P|再上个月，3 575 度。',
        'P|手里这三张，都是 3 575 度，一位不差。',
        'P|单子背面有一行手写的小字，是抄表员的笔迹：',
        'M|这块表我抄了六年，一直是这个数。我没有再往上加。'
      ]
    },
    {
      id: 'review',
      kind: '审听意见',
      name: '节目审听意见表',
      doc: [
        'H|节 目 审 听 意 见 表',
        'M|节目    长夜守夜',
        'M|送审    第九期',
        'M|审听    三人（其中一人未到）',
        'R|',
        'P|意见一：语速偏慢，建议压缩。',
        'P|意见二：稿子重复率过高。同一段话在一期里出现七次，不合规范。',
        'P|意见三：主持人自称“邵平”，与登记表不符。登记表上这一栏写的是“播音员：一名”。',
        'R|',
        'P|三个审听人里，两个人签了字。',
        'P|第三个位置空着，旁边有人用铅笔画了一个很小的圈，圈里写了一个字：',
        'M|听',
        'P|这一页纸的右下角，有一处指印，不是墨，是汗。'
      ]
    },
    {
      id: 'labels',
      kind: '磁带标签',
      name: '一叠空白磁带标签',
      doc: [
        'H|空白标签 · 未使用 · 共 26 张',
        'P|标签是印好的，上面有“第＿遍”“日期＿”“录制人＿”三个空。',
        'P|大部分是空的。有三张写过了。',
        'M|第 一 遍   日期 03.11   录制人 邵',
        'M|第 二 遍   日期 03.12   录制人 邵',
        'M|第 三 遍   日期 （空）  录制人 （空）',
        'R|',
        'P|第三张的“第”字后面，原本写了一个数字，被涂掉了。涂改的墨很厚，纸都透了。',
        'P|对着灯看，涂改下面那个数字不是三。',
        'P|是三前面多了两笔，像“七”。'
      ]
    },
    {
      id: 'weather',
      kind: '气象稿',
      name: '气象台来稿（传真）',
      req: 91.5,
      doc: [
        'H|省 气 象 台 · 传 真 稿',
        'M|发：省气象台  收：市广播站',
        'M|时间：22:40',
        'M|主题：今夜天气预报（用于 23:00 前播出）',
        'R|',
        'P|今夜阴有雨，雨量中到大，局部暴雨。',
        'P|最低气温 11 度。',
        'P|请注意：本稿仅授权 23:00 前播出。23:00 后如需重播，须向值班预报员确认。',
        'P|值班预报员：',
        'P|（这一栏是空的。）',
        'P|传真纸的下半截断了。断口很齐，像被裁纸刀切过。',
        'P|断口下面还有一行字，只露出上半截：',
        'M|……雨不会停，因为它已经'
      ]
    },
    {
      id: 'found',
      kind: '招领',
      name: '失物招领（门卫室）',
      doc: [
        'H|失 物 招 领',
        'P|十月七日夜，在二楼楼梯口捡到耳机一副。',
        'P|黑色，线长一米二，插头是三段的，其中一段断了。',
        'P|耳机线绕成一个很整齐的圈，用皮筋扎着。',
        'P|没有人来领。',
        'P|门卫把它挂在窗边的钉子上，挂了两个月。',
        'P|十一月的一天，耳机不见了。钉子上还挂着皮筋。',
        'P|门卫说，那天晚上他听见有人在上面对着一个没插电的耳机说话。',
        'P|说了很久。'
      ]
    },
    {
      id: 'requests',
      kind: '点歌单',
      name: '点歌单（未播）',
      doc: [
        'H|点 歌 单 · 本周 · 未播',
        'M|序号  点播人        曲目            备注',
        'M|01    陈（纺织厂）   《送别》        给我儿子',
        'M|02    匿名           《送别》        给 107.9',
        'M|03    匿名           《送别》        给 107.9',
        'M|04    匿名           《送别》        给 107.9',
        'M|05    匿名           《送别》        给 107.9',
        'M|06    匿名           《送别》        给 107.9',
        'M|07    匿名           《送别》        给 107.9',
        'R|',
        'P|七张单子，六张字迹一样。',
        'P|第 07 张的“给 107.9”后面多加了一个字，很小：',
        'M|也',
        'P|“也给 107.9”。'
      ]
    },
    {
      id: 'apology',
      kind: '致歉声明',
      name: '致歉声明（存档）',
      doc: [
        'H|致 歉 声 明',
        'M|播出日期：上个月十九日',
        'M|节目：长夜守夜',
        'R|',
        'P|本台上月十九日 02:41 播出的节目中，主持人误将一位听众的姓名念出，',
        'P|并复述了该听众在来信中的一段话。该段话未获播出授权。',
        'P|本台已对该主持人作出处理，并向听众致歉。',
        'R|',
        'P|处理意见一栏，只有四个字：',
        'M|已停止播音',
        'P|日期一栏比正文的日子晚了三天。',
        'P|而 02:41 这个时间，节目单上 02:41 那一格是空的。',
        'P|声明贴出以后，19 号那期节目照常在第二天重播了。',
        'P|一个字没改。'
      ]
    },
    {
      id: 'tower',
      kind: '塔',
      name: '发射塔说明（施工图背面）',
      req: 103.7,
      doc: [
        'H|发 射 塔 · 说 明',
        'M|塔高        46 米',
        'M|建成        1973 年',
        'M|天线        三副（其中一副已拆）',
        'M|地网        十二根',
        'R|',
        'P|说明是油印的，字有点糊。',
        'P|“其中一副已拆”后面有人用铅笔补了一个括号：',
        'M|（拆下来的那副，装在了地下室的架子上。）',
        'P|地下室的架子是空的。',
        'P|架子上的灰，有一副天线的形状。'
      ]
    },
    {
      id: 'samefreq',
      kind: '干扰记录',
      name: '同频干扰记录',
      req: 105.2,
      doc: [
        'H|同 频 干 扰 记 录 · 101.3',
        'M|日期      现象',
        'M|10.01     与本报同频，内容相同，延迟半秒。',
        'M|10.02     同上。延迟一秒。',
        'M|10.03     同上。延迟一秒半。',
        'M|10.04     延迟两秒。对方先说完。',
        'M|10.05     对方先说完，且多说了半句。',
        'M|10.06     对方多说的半句里出现了本台值班员姓名。',
        'M|10.07     记录中断。',
        'R|',
        'P|10.07 那一行写到“中断”就没有了，后面的字被水浸开，只剩几个笔画。',
        'P|能认出的是一个“换”字，和一个“你”字。',
        'P|记录本最后一页夹着一张便条：',
        'M|延迟到零的时候，就不是干扰了。'
      ]
    },
    {
      id: 'handover',
      kind: '交接记录',
      name: '值班室交接记录',
      dyn: true,
      doc: [
        'H|值 班 室 交 接 记 录 · 每 班 一 行',
        'M|格式      前班 / 时刻 / 状态 / 交接人',
        'R|',
        'P|表格是油印的，一页二十行。今晚这一页只用了三行。',
        'P|第一行是印刷体，第二行开始是手写。字迹一直是同一个人的 —— ',
        'P|包括还没到的那一班。'
      ]
    },
    {
      id: 'chart',
      kind: '病历',
      name: '一页病历',
      drawer: true,
      doc: [
        'H|住 院 病 历 · 首 页',
        'M|姓名      ———',
        'M|性别      未填',
        'M|年龄      未填',
        'M|科别      夜班病房',
        'M|入院时间  02:00',
        'R|',
        'P|姓名那一栏空着，但纸背有压痕 —— 上一页写过字，力气很大，透了过来。',
        'P|压痕能认出两个笔画：一个横，一个竖钩。',
        'P|入院时间写着 02:00，可这一页的页眉是另一家医院的。',
        'P|这一页为什么会在这个抽屉里，记录上没有写。'
      ]
    }
  ];

  /* ---- 第一幕正文（含可漏标记）---- */
  var CUES = [
    {
      key: 'place',
      word: '城西',
      q: '信是哪儿寄来的？',
      opts: ['城西纺织厂宿舍', '城东纺织厂宿舍', '城北纺织厂宿舍', '城西钢铁厂宿舍'],
      ans: 0,
      extra: '城郊棉纺厂宿舍'
    },
    {
      key: 'count',
      word: '第七遍',
      q: '他说稿子念到第几遍会变？',
      opts: ['第七遍', '第三遍', '第九遍', '第五遍'],
      ans: 0,
      extra: '第二十遍'
    },
    {
      key: 'hosp',
      word: '第三医院',
      q: '哪条路积了水？',
      opts: ['第三医院后门那条路', '第二医院后门那条路', '第三医院正门那条路', '第四医院后门那条路'],
      ans: 0,
      extra: '卫生院后门那条路'
    },
    {
      key: 'unit',
      word: '四单元',
      q: '他住几单元？',
      opts: ['四单元', '二单元', '三单元', '五单元'],
      ans: 0,
      extra: '一单元'
    },
    {
      key: 'rain',
      word: '十一点',
      q: '雨是几点开始下的？',
      opts: ['十一点', '十点', '十一点半', '十二点'],
      ans: 0,
      extra: '半夜两点'
    }
  ];

  /* ---- 第二幕稿件模板 ---- */
  /* {slot} 会被 S.scriptVars 里的取值替换。每个含 slot 的行，独占一行，
     这样两盘带子并排时差异永远落在同一行上，逐行对齐才有意义。 */
  var SCRIPT_TPL = [
    '这里是《长夜守夜》，我是邵平。',
    '现在是凌晨{hh}点{mm}分。你在听。',
    '这封信是第二回念了。念错的地方我会改。',
    '写信的人姓{v_name}。',
    '他住在{v_addr}，纺织厂宿舍。',
    '三号楼，{v_unit}。',
    '雨从{v_rain}开始下，到现在没停。',
    '积水最深的地方在{v_hosp}后门。',
    '水有{v_dist}深，出租车不肯过去。',
    '他说那台收音机只能收到一个台。',
    '那个台每天晚上念同一份稿子。',
    '他说他数过，念到{v_count}，稿子会变。',
    '他把每一遍都录了下来，一共三盘带子。',
    '带子上的字，他抄在纸上。',
    '抄到第三遍，手就开始抖。',
    '他说变的只有一个地方。',
    '一个数字，或者一个地名，或者一个称呼。',
    '信到这里就完了。信封上没有邮戳。',
    '下面是一段空白。带子还在转。'
  ];

  var SCRIPT_SLOTS = {
    v_name: {
      label: '称呼',
      values: ['陈', '沈', '秦', '邹']
    },
    v_addr: {
      label: '地名',
      values: ['城西', '城东', '城南', '城北']
    },
    v_unit: {
      label: '单元',
      values: ['四单元', '二单元', '三单元', '五单元']
    },
    v_rain: {
      label: '时间',
      values: ['十一点', '十点', '十一点半', '十二点']
    },
    v_hosp: {
      label: '医院',
      values: ['第三医院', '第二医院', '第四医院', '卫生院']
    },
    v_dist: {
      label: '数字',
      values: ['半尺', '半米', '一尺', '两尺']
    },
    v_count: {
      label: '遍数',
      values: ['第七遍', '第九遍', '第五遍', '第十一遍']
    }
  };

  var SLOT_ORDER = ['v_name', 'v_addr', 'v_unit', 'v_rain', 'v_hosp', 'v_dist', 'v_count'];

  var NAME_ALT = [
    ['满', '漫'], ['明', '鸣'], ['静', '净'], ['青', '清'], ['雨', '宇'],
    ['木', '目'], ['林', '临'], ['安', '按'], ['江', '姜'], ['文', '闻'],
    ['小', '晓'], ['冬', '东'], ['秋', '丘'], ['晴', '情'], ['月', '悦']
  ];

  var FALLBACK_QS = [
    {
      key: 'fb1',
      q: '开场白里，我说了今天的天气。是什么？',
      opts: ['雨，从十一点开始', '晴，风大', '阴，没有雨', '雪'],
      ans: 0
    },
    {
      key: 'fb2',
      q: '写信的人家里那台收音机，能收到几个台？',
      opts: ['一个', '两个', '三个', '收不到'],
      ans: 0
    }
  ];

  /* ==========================================================
     §B 状态与存档
     ========================================================== */

  var S = {
    act: 0,                    // 0 未开始，1/2/3
    freq: 87.5,
    tuned: {},                 // '99.7': true
    readInfo: {},              // id -> 1
    missed: [],                // [{key, word}]
    cues: [],                  // 运行时计算的标记位置
    tw: null,                  // 打字机对象
    tapes: [],                 // [{round, vars, lines}]
    round: 1,
    scriptVars: {},
    marks: 0,                  // 勾对次数
    wrong: 0,                  // 勾错次数
    blanks: 5,                 // 空白磁带
    name: '',
    nameAltered: '',
    hung: false,
    ending: '',
    endingVariant: '',
    startH: 0,
    startM: 0,
    hour: 0,
    min: 0,
    act3step: 0,
    act3answered: [],          // 已答对的 cue key
    loopsHeard: 0,
    safe: false,
    sound: false,
    startedAt: 0,
    lastEnding: '',
    pre: null,                 // CANON.previous() 的快照；没有 CANON 就是 null
    scarsN: 0,                 // CANON.scars()
    chart: false,              // 抽屉里有没有那一页病历
    drawerOut: false,          // 抽屉翻开过没有
    volMax: 0,                 // 监听音量推到头的一次记录（啸叫结局用）
    preShown: false,           // 交接记录里的前班条目是否已经写过
    dawned: false              // 是否走过天亮
  };

  var persistKeys = [
    'act', 'freq', 'tuned', 'readInfo', 'missed', 'tapes', 'round',
    'scriptVars', 'marks', 'wrong', 'blanks', 'name', 'nameAltered',
    'hung', 'ending', 'endingVariant', 'startH', 'startM', 'hour', 'min',
    'act3step', 'act3answered', 'loopsHeard', 'safe', 'lastEnding',
    'pre', 'scarsN', 'chart', 'drawerOut', 'volMax', 'preShown', 'dawned'
  ];

  function saveNow() {
    if (typeof localStorage === 'undefined' || !localStorage) return; var o = {};
    for (var i = 0; i < persistKeys.length; i++) {
      o[persistKeys[i]] = S[persistKeys[i]];
    }
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(o));
    } catch (e) { /* 存不下就算了 */ }
  }

  function loadSave() {
    if (typeof localStorage === 'undefined' || !localStorage) return false; var raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
    if (!raw) return false; var o;
    try { o = JSON.parse(raw); } catch (e) { return false; }
    if (!o || typeof o !== 'object') return false;
    for (var i = 0; i < persistKeys.length; i++) {
      var k = persistKeys[i];
      if (Object.prototype.hasOwnProperty.call(o, k) && o[k] !== null && o[k] !== undefined) {
        S[k] = o[k];
      }
    }
    return true;
  }

  function clearSave() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.removeItem(SAVE_KEY);
      }
    } catch (e) { /* ignore */ }
  }

  function freshState() {
    S.act = 1; S.freq = 87.5; S.tuned = { '87.5': true }; S.readInfo = {};
    S.missed = []; S.cues = []; S.tw = null; S.tapes = [];
    /* 重开时把「刚才停在哪个台」的缓存也清掉，否则再调到 99.7 不会重新播出 */
    try { near.key = ''; near.ts = 0; } catch (eN) { /* 尚未初始化 */ }
    S.round = 1; S.scriptVars = defaultVars(); S.marks = 0; S.wrong = 0;
    S.blanks = 5; S.name = ''; S.nameAltered = ''; S.hung = false;
    S.ending = ''; S.endingVariant = ''; S.act3step = 0; S.act3answered = [];
    S.loopsHeard = 0; S.lastEnding = ''; var d = new Date(); S.startH = d.getHours();
    S.startM = d.getMinutes(); S.hour = d.getHours(); S.min = d.getMinutes(); S.startedAt = Date.now ? Date.now() : 0;
    S.pre = null; S.scarsN = 0; S.chart = false; S.drawerOut = false;
    S.volMax = 0; S.preShown = false; S.dawned = false; canonWritten = false;
  }

  function defaultVars() {
    var v = {};
    for (var i = 0; i < SLOT_ORDER.length; i++) {
      v[SLOT_ORDER[i]] = 0;
    }
    return v;
  }

  /* ==========================================================
     §C 小工具
     ========================================================== */

  var D = (typeof document !== 'undefined') ? document : null; var W = (typeof window !== 'undefined') ? window : null;

  /* ==========================================================
     §C0 正史（CANON）· 可选层
     没有 canon.js、被禁用存储、或者它自己坏掉的时候，
     下面每个取值都要能安静地退回「什么都没有」。
     ========================================================== */

  var C = null;
  try { C = (W && W.CANON) ? W.CANON : null; } catch (eC) { C = null; }

  function canonName() {
    try { return (C && typeof C.name === 'function') ? String(C.name() || '') : ''; } catch (e) { return ''; }
  }
  function canonRemember(v) {
    try { if (C && typeof C.name === 'function') C.name(String(v || '')); } catch (e) { /* 记不住就算了 */ }
  }
  function canonPrev() {
    try { return (C && typeof C.previous === 'function') ? C.previous() : null; } catch (e) { return null; }
  }
  function canonScars() {
    try { return (C && typeof C.scars === 'function') ? (Number(C.scars()) || 0) : 0; } catch (e) { return 0; }
  }
  function canonHas(k) {
    try { return !!(C && typeof C.hasItem === 'function' && C.hasItem(k)); } catch (e) { return false; }
  }
  function canonDeaths() {
    try { return (C && typeof C.deaths === 'function') ? (Number(C.deaths()) || 0) : 0; } catch (e) { return 0; }
  }
  function canonItems() {
    try { return (C && typeof C.items === 'function' && C.items()) ? C.items() : []; } catch (e) { return []; }
  }
  function canonItemName(k) {
    try { return (C && typeof C.itemName === 'function') ? String(C.itemName(k) || '') : ''; } catch (e) { return ''; }
  }
  /* 前一篇的名字。canon 自带 NAMES 表就直接用，没有就退回 id。 */
  var CANON_TITLES = {
    post: '邻驿', bus: '末班公交', ward: '夜班病房',
    radio: '午夜电台', lost: '寻人启事', lift: '电梯日志'
  };
  function canonTitleOf(id) {
    var k = String(id || '');
    try {
      if (C && C.NAMES && C.NAMES[k]) return String(C.NAMES[k]);
    } catch (e) { }
    return CANON_TITLES[k] || k || '（未署名）';
  }

  /* 一场只写一次。重开收音机时清掉，允许再写。 */
  var canonWritten = false;

  function canonFinish(code) {
    if (!C || canonWritten) return null;
    var def = ENDINGS[code] || ENDINGS.off;
    try {
      var r = C.finish('radio', def.kind, code, { item: 'TAPE' });
      canonWritten = true; return r;
    } catch (e) { canonWritten = true; return null; }
  }

  function $(id) {
    if (!D || !D.getElementById) return null; return D.getElementById(id);
  }

  function pad2(n) {
    n = Math.floor(n); return (n < 10 ? '0' : '') + n;
  }

  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;';
    });
  }

  function on(el, ev, fn) {
    if (el && el.addEventListener) el.addEventListener(ev, fn, false);
  }

  function setHTML(el, html) {
    if (!el) return; el.innerHTML = html;
  }

  function setText(el, t) {
    if (!el) return; el.textContent = t;
  }

  function show(el) { if (el) el.hidden = false; }
  function hide(el) { if (el) el.hidden = true; }

  function cls(el, name, yes) {
    if (!el || !el.classList) return; if (yes) el.classList.add(name);
    else el.classList.remove(name);
  }

  function toggleCls(el, name) {
    if (!el || !el.classList) return; el.classList.toggle(name);
  }

  function freqAt(x, w) {
    var t = clamp(x / (w || 1), 0, 1); var f = FREQ_MIN + t * (FREQ_MAX - FREQ_MIN);
    return Math.round(f / STEP) * STEP;
  }

  function freqToX(f, w) {
    var t = (f - FREQ_MIN) / (FREQ_MAX - FREQ_MIN); return t * w;
  }

  function fmtFreq(f) {
    return (Math.round(f * 10) / 10).toFixed(1);
  }

  function nowMs() {
    return (typeof performance !== 'undefined' && performance.now)
      ? performance.now() : Date.now();
  }

  function reducedMotion() {
    if (!W || !W.matchMedia) return false;
    try {
      var mq = W.matchMedia('(prefers-reduced-motion: reduce)'); return !!(mq && mq.matches);
    } catch (e) { return false; }
  }

  /* 找到离 f 最近的台（只在 0.55 以内算） */
  function stationAt(f, includeSelf) {
    var best = null; var bd = 1e9;
    for (var i = 0; i < STATIONS.length; i++) {
      var st = STATIONS[i];
      if (st.kind === 'self' && !includeSelf) {
        /* 107.9 永远是一个载波，只是没有节目 */
      }
      var d = Math.abs(f - st.f);
      if (d < bd) { bd = d; best = st; }
    }
    if (bd > 0.55) return null; return best;
  }

  /* 信号强度 0..1 */
  function signalAt(f) {
    var best = 0;
    for (var i = 0; i < STATIONS.length; i++) {
      var st = STATIONS[i]; var width = (st.kind === 'main') ? 0.62 : 0.5; var d = Math.abs(f - st.f); var v = 1 - d / width;
      if (v <= 0) continue; v = v * v * (3 - 2 * v); if (v > best) best = v;
    }
    return clamp(best, 0, 1);
  }

  /* 底噪：信号越强底噪越小。但永远不归零 —— 除了 107.9 那个载波。 */
  function noiseAt(f) {
    var sg = signalAt(f); var n = 1 - sg * 0.92;
    if (Math.abs(f - 107.9) < 0.26) {
      /* 有一段频带是彻底干净的：有载波，没有声音。 */
      n = n * 0.02;
    }
    return clamp(n, 0, 1);
  }

  function noiseDb(f) {
    var n = noiseAt(f); return (-46 + 34 * (1 - n)).toFixed(1);
  }

  /* ==========================================================
     §D WebAudio
     ========================================================== */

  var A = {
    ctx: null,
    ok: false,
    nodes: null,
    on: false,
    lastFq: 0,
    lastGn: 0,
    init: function () {
      if (this.ctx) return true; if (!W) return false; var AC = W.AudioContext || W.webkitAudioContext; if (!AC) return false;
      try {
        this.ctx = new AC();
      } catch (e) {
        this.ctx = null; return false;
      }
      try {
        this.build(); this.ok = true;
      } catch (e) {
        this.ok = false; return false;
      }
      return true;
    },
    build: function () {
      var ctx = this.ctx; var nodes = {};

      /* 白噪 buffer，2 秒，循环 */
      var len = Math.floor(ctx.sampleRate * 2); var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0); var seed = 12345;
      for (var i = 0; i < len; i++) {
        /* 简单的线性同余，避免 Math.random 在某些环境里的怪行为 */
        seed = (seed * 1103515245 + 12345) & 0x7fffffff; data[i] = (seed / 0x3fffffff) - 1;
      }
      var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;

      var filt = ctx.createBiquadFilter(); filt.type = 'bandpass'; filt.frequency.value = 1400; filt.Q.value = 0.8;

      var ngain = ctx.createGain(); ngain.gain.value = 0.0;

      src.connect(filt); filt.connect(ngain); ngain.connect(ctx.destination); src.start(0);

      /* 节目音：两个正弦 + 颤音，暗示“有人在说话” */
      var osc1 = ctx.createOscillator(); osc1.type = 'sine'; osc1.frequency.value = 220; var osc2 = ctx.createOscillator();
      osc2.type = 'triangle'; osc2.frequency.value = 330; var pgain = ctx.createGain(); pgain.gain.value = 0;
      var lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 4.7; var lfoGain = ctx.createGain();
      lfoGain.gain.value = 90; lfo.connect(lfoGain); lfoGain.connect(osc1.frequency); lfoGain.connect(osc2.frequency);
      osc1.connect(pgain); osc2.connect(pgain); pgain.connect(ctx.destination); osc1.start(0);
      osc2.start(0); lfo.start(0);

      /* 拨盘咔哒 */
      var clickGain = ctx.createGain(); clickGain.gain.value = 0; clickGain.connect(ctx.destination);

      nodes.src = src; nodes.filt = filt; nodes.ngain = ngain; nodes.pgain = pgain;
      nodes.click = clickGain;
      /* 留一份 source 名单：安全模式要真把它们掐掉，不能只是把增益拧到零。 */
      nodes.srcs = [src, osc1, osc2, lfo];
      this.nodes = nodes;
    },
    /* 真停：把振荡器和噪源 stop 掉，并把所有增益归零。 */
    stopAll: function () {
      var n = this.nodes; if (!n) return;
      var list = n.srcs || [];
      for (var i = 0; i < list.length; i++) {
        try { list[i].stop(0); } catch (e) { /* 已经停过 */ }
        try { list[i].disconnect(); } catch (e) { }
      }
      try { n.ngain.gain.value = 0; } catch (e) { }
      try { n.pgain.gain.value = 0; } catch (e) { }
      try { n.click.gain.value = 0; } catch (e) { }
      this.nodes = null; this.ok = false; this.on = false;
    },
    resume: function () {
      if (!this.ctx) return;
      try {
        if (this.ctx.state === 'suspended' && this.ctx.resume) this.ctx.resume();
      } catch (e) { /* ignore */ }
    },
    setOn: function (v) {
      this.on = !!v;
      if (this.on) {
        if (!this.init()) return false; this.resume();
      }
      this.update(S.freq, true); return this.ok;
    },
    update: function (f, force) {
      if (!this.ok || !this.nodes) return; var sg = signalAt(f); var nz = noiseAt(f); var t = this.ctx.currentTime;
      var targetNoise = (nz * 0.11) + 0.004; var targetProg = sg > 0.15 ? (0.012 + sg * 0.028) : 0;
      if (Math.abs(f - 107.9) < 0.26 && S.act < 3) {
        targetNoise = 0; targetProg = 0;
      }
      if (!this.on) {
        targetNoise = 0; targetProg = 0;
      }
      try {
        if (force || Math.abs(f - this.lastFq) > 0.001) {
          /* 越靠近电台，滤波截止越高、Q 越窄 —— 嘶声变薄、变"远" */
          var cut = 480 + 2400 * sg; var q = 0.55 + 3.2 * sg;
          this.nodes.filt.frequency.setTargetAtTime(cut, t, 0.05); this.nodes.filt.Q.setTargetAtTime(q, t, 0.05);
          this.lastFq = f;
        }
        this.nodes.ngain.gain.setTargetAtTime(targetNoise, t, 0.06); this.nodes.pgain.gain.setTargetAtTime(targetProg, t, 0.08);
      } catch (e) { /* 某些浏览器不支持 setTargetAtTime */ }
    },
    click: function () {
      if (!this.ok || !this.on || !this.nodes) return;
      try {
        var t = this.ctx.currentTime; var g = this.nodes.click.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.05, t);
        g.setTargetAtTime(0, t + 0.005, 0.02);
      } catch (e) { /* ignore */ }
    }
  };

  /* ==========================================================
     §E Canvas
     ========================================================== */

  var CV = {
    vuCols: [],
    wfCols: [],
    BINS: 26,
    WF_W: 0,
    dpr: 1
  };

  function ctxOf(canvas) {
    if (!canvas || !canvas.getContext) return null;
    try { return canvas.getContext('2d'); } catch (e) { return null; }
  }

  function canvasW(cv) {
    if (!cv) return 620; if (cv.width) return cv.width;
    if (cv.getBoundingClientRect) {
      var r = cv.getBoundingClientRect(); if (r && r.width) return r.width;
    }
    return 620;
  }

  /* --- VU 表：0..1 的指针 + 峰值 --- */
  function drawVU(ctx, w, h, level) {
    if (!ctx) return; ctx.clearRect(0, 0, w, h); var cx = w * 0.5; var cy = h * 0.98;
    var R = Math.min(w * 0.46, h * 0.92);

    /* 底盘 */
    ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI * 1.08, Math.PI * 1.92, false); ctx.closePath(); ctx.fillStyle = 'rgba(255,181,69,0.028)';
    ctx.fill();

    /* 刻度弧 */
    var A0 = Math.PI * 1.08; var A1 = Math.PI * 1.92; ctx.beginPath(); ctx.arc(cx, cy, R, A0, A1, false);
    ctx.strokeStyle = 'rgba(255,181,69,0.30)'; ctx.lineWidth = 1; ctx.stroke();

    /* 长短刻度 */
    for (var i = 0; i <= 20; i++) {
      var p = i / 20; var a = A0 + (A1 - A0) * p; var long = (i % 5 === 0); var r0 = R - (long ? 12 : 6);
      var r1 = R - 1; ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.strokeStyle = long ? 'rgba(255,181,69,0.55)' : 'rgba(255,181,69,0.22)'; ctx.lineWidth = long ? 1.2 : 0.8;
      ctx.stroke();
    }

    /* 红色区（过载） */
    ctx.beginPath(); ctx.arc(cx, cy, R - 2, A0 + (A1 - A0) * 0.86, A1, false); ctx.strokeStyle = 'rgba(217,70,31,0.55)'; ctx.lineWidth = 3;
    ctx.stroke();

    /* 指针 */
    var lv = clamp(level, 0, 1); var ang = A0 + (A1 - A0) * (0.02 + lv * 0.96); var len = R - 14; ctx.beginPath();
    ctx.moveTo(cx - Math.cos(ang) * 8, cy - Math.sin(ang) * 8); ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
    ctx.strokeStyle = lv > 0.86 ? '#ff7a3a' : '#ffd08a'; ctx.lineWidth = 1.8; ctx.stroke();

    /* 轴 */
    ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,181,69,0.6)'; ctx.fill();

    /* 文字 */
    ctx.fillStyle = 'rgba(255,181,69,0.42)'; ctx.font = '8px monospace';
    ctx.fillText('-20', cx - R + 6, cy - 4); ctx.fillText('0', cx - 4, cy - R + 12);
    ctx.fillText('+3', cx + R - 18, cy - 4);
  }

  /* --- 瀑布频谱 --- */
  function drawWaterfall(ctx, w, h, sg, level) {
    if (!ctx) return; var BINS = CV.BINS; var colW = 4; var ncol = Math.floor(w / colW);
    if (ncol <= 0) return;

    /* 新的列：底噪铺底，信号强的地方中间鼓起一块，随节目音量起伏 */
    var col = []; var seedv = (nowMs() * 0.001);
    for (var b = 0; b < BINS; b++) {
      var t = b / (BINS - 1);
      /* 噪声底：低频稍亮 */
      var base = 0.10 + 0.16 * Math.exp(-t * 2.4);
      /* 节目形态：一个随音量伸缩的包络 */
      var center = 0.42 + 0.04 * Math.sin(seedv * 0.7); var width = 0.16 + 0.20 * level;
      var hump = Math.exp(-Math.pow((t - center) / width, 2)) * (0.35 + 0.62 * level) * sg;
      /* 几个谐波尖 */
      var harm = 0; var hpos = [0.18, 0.33, 0.61, 0.79];
      for (var k = 0; k < hpos.length; k++) {
        harm += Math.exp(-Math.pow((t - hpos[k]) / 0.035, 2)) * 0.30 * sg * (0.5 + 0.5 * Math.sin(seedv * (2 + k) + k));
      }
      var jitter = (Math.sin(seedv * 33 + b * 2.7) * 0.5 + 0.5) * 0.14 * (1 - sg * 0.5);
      var v = base + hump + harm + jitter - 0.06 * Math.sin(seedv * 5 + b); col.push(clamp(v, 0, 1));
    }
    CV.wfCols.push(col); while (CV.wfCols.length > ncol) CV.wfCols.shift();

    ctx.clearRect(0, 0, w, h); var binH = h / BINS; var x0 = w - CV.wfCols.length * colW;
    for (var c = 0; c < CV.wfCols.length; c++) {
      var cc = CV.wfCols[c];
      for (var bb = 0; bb < BINS; bb++) {
        var val = cc[bb]; if (val < 0.04) continue; var y = h - (bb + 1) * binH; var a = val * 0.92;
        ctx.fillStyle = 'rgba(255,' + Math.floor(120 + 110 * (1 - val)) +
          ',' + Math.floor(30 + 70 * (1 - val)) + ',' + a.toFixed(3) + ')'; ctx.fillRect(x0 + c * colW, y, colW + 0.4, binH + 0.4);
      }
    }

    /* 网格 */
    ctx.strokeStyle = 'rgba(255,181,69,0.07)'; ctx.lineWidth = 1;
    for (var g = 1; g < 4; g++) {
      var yy = Math.round(h * g / 4) + 0.5; ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(w, yy);
      ctx.stroke();
    }
  }

  /* --- 波段条：整体台位图 --- */
  function drawBand(ctx, w, h, f) {
    if (!ctx) return; ctx.clearRect(0, 0, w, h);

    /* 底 */
    ctx.fillStyle = 'rgba(255,181,69,0.03)'; ctx.fillRect(0, 0, w, h);

    /* 每 1 MHz 一格 */
    for (var mhz = 88; mhz <= 108; mhz++) {
      var x = freqToX(mhz, w) + 0.5; ctx.beginPath(); ctx.moveTo(x, 4); ctx.lineTo(x, h - 4);
      ctx.strokeStyle = 'rgba(255,181,69,0.10)'; ctx.lineWidth = 1; ctx.stroke();
      if (mhz % 2 === 0) {
        ctx.fillStyle = 'rgba(255,181,69,0.30)'; ctx.font = '7px monospace'; ctx.fillText(String(mhz), x - 5, h - 5);
      }
    }

    /* 台位 */
    for (var i = 0; i < STATIONS.length; i++) {
      var st = STATIONS[i]; var sx = freqToX(st.f, w); var main = (st.kind === 'main'); ctx.beginPath();
      ctx.moveTo(sx, h * 0.62); ctx.lineTo(sx - 3, h * 0.40); ctx.lineTo(sx + 3, h * 0.40); ctx.closePath();
      ctx.fillStyle = main ? 'rgba(255,181,69,0.85)' : 'rgba(255,181,69,0.28)'; ctx.fill();
    }

    /* 指针 */
    var px = freqToX(f, w); ctx.beginPath(); ctx.moveTo(px, 2); ctx.lineTo(px, h - 10);
    ctx.strokeStyle = 'rgba(255,120,40,0.95)'; ctx.lineWidth = 1.4; ctx.stroke();

    /* 当前信号带 */
    var sg = signalAt(f);
    if (sg > 0.02) {
      var bandW = Math.max(2, 30 * sg); var grad = ctx.createLinearGradient(px - bandW, 0, px + bandW, 0);
      grad.addColorStop(0, 'rgba(255,181,69,0)'); grad.addColorStop(0.5, 'rgba(255,181,69,' + (0.16 * sg).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(255,181,69,0)'); ctx.fillStyle = grad; ctx.fillRect(px - bandW, 0, bandW * 2, h);
    }
  }

  /* --- 刻度盘：固定全波段，长短刻度 + 号码 --- */
  function drawRuler(ctx, w, h, f) {
    if (!ctx) return; ctx.clearRect(0, 0, w, h);

    /* 纸底渐层 */
    var g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,181,69,0.05)');
    g.addColorStop(0.55, 'rgba(255,181,69,0.012)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    /* 基线 */
    ctx.beginPath(); ctx.moveTo(0, h * 0.70); ctx.lineTo(w, h * 0.70); ctx.strokeStyle = 'rgba(255,181,69,0.22)';
    ctx.lineWidth = 1; ctx.stroke();

    /* 刻度：0.1 一小格，0.5 中，1.0 长 */
    var n = Math.round((FREQ_MAX - FREQ_MIN) / STEP);
    for (var i = 0; i <= n; i++) {
      var fr = FREQ_MIN + i * STEP; fr = Math.round(fr * 10) / 10; if (fr > FREQ_MAX + 1e-6) break; var x = freqToX(fr, w) + 0.5;
      var isInt = Math.abs(fr - Math.round(fr)) < 0.001; var isHalf = Math.abs((fr * 10) % 5) < 0.001;
      var len = isInt ? 26 : (isHalf ? 15 : 7); var top = h * 0.70 - len; ctx.beginPath(); ctx.moveTo(x, h * 0.70);
      ctx.lineTo(x, top);
      ctx.strokeStyle = isInt
        ? 'rgba(255,181,69,0.66)'
        : (isHalf ? 'rgba(255,181,69,0.40)' : 'rgba(255,181,69,0.18)'); ctx.lineWidth = isInt ? 1.3 : 0.8;
      ctx.stroke();

      if (isInt) {
        ctx.fillStyle = 'rgba(255,181,69,0.72)'; ctx.font = '9px monospace'; ctx.fillText(String(Math.round(fr)), x - 5, top - 4);
      }
    }

    /* 台名标注（长刻度下方） */
    for (var s = 0; s < STATIONS.length; s++) {
      var st = STATIONS[s]; var sx = freqToX(st.f, w); var main = (st.kind === 'main');
      if (main) {
        ctx.beginPath(); ctx.moveTo(sx - 3.5, h * 0.10); ctx.lineTo(sx + 3.5, h * 0.10); ctx.lineTo(sx, h * 0.10 + 5);
        ctx.closePath(); ctx.fillStyle = 'rgba(255,181,69,0.9)'; ctx.fill();
      }
    }

    /* 当前指针位置的红线（画在 canvas 上，与 DOM needle 叠加，防止 needle 被裁） */
    var px = freqToX(f, w); ctx.beginPath(); ctx.moveTo(px, h * 0.06); ctx.lineTo(px, h - 2);
    ctx.strokeStyle = 'rgba(255,90,30,0.30)'; ctx.lineWidth = 1; ctx.stroke();
  }

  /* ==========================================================
     §F 打字机
     ========================================================== */

  var timers = [];

  function addTimer(fn, ms, repeat) {
    if (repeat) {
      var id = setInterval(fn, ms); timers.push({ id: id, kind: 'i' }); return id;
    }
    var id2 = setTimeout(function () {
      fn();
    }, ms); timers.push({ id: id2, kind: 't' }); return id2;
  }

  function clearTimers() {
    for (var i = 0; i < timers.length; i++) {
      try {
        if (timers[i].kind === 'i') clearInterval(timers[i].id);
        else clearTimeout(timers[i].id);
      } catch (e) { /* ignore */ }
    }
    timers = [];
  }

  function registerMiss(key, word) {
    for (var i = 0; i < S.missed.length; i++) {
      if (S.missed[i].key === key) return false;
    }
    S.missed.push({ key: key, word: word }); saveNow(); return true;
  }

  function cueDef(key) {
    for (var i = 0; i < CUES.length; i++) {
      if (CUES[i].key === key) return CUES[i];
    }
    return null;
  }

  function typerBuild(segs) {
    var text = ''; var spans = [];
    for (var i = 0; i < segs.length; i++) {
      var s = segs[i]; var st = text.length; text += s.t;
      if (s.cue) {
        spans.push({ start: st, end: text.length, key: s.cue, word: s.t });
      }
    }
    return { text: text, spans: spans };
  }

  function makeTyper(segs, ms, onDone) {
    var built = typerBuild(segs);
    var t = {
      text: built.text,
      spans: built.spans,
      i: 0,
      ms: ms || TYPE_MS,
      running: false,
      done: false,
      skipped: false,
      timer: null,
      onDone: onDone || null,
      start: function () {
        if (this.running || this.done) return; this.running = true; var self = this;
        self.timer = addTimer(function () {
          self.i++; renderTyper();
          if (self.i >= self.text.length) {
            self.finish(false);
          }
        }, this.ms, true); renderTyper();
      },
      finish: function (bySkip) {
        if (this.done) return;
        if (this.timer) {
          clearInterval(this.timer); this.timer = null;
        }
        var rest = this.i; this.running = false; this.done = true; this.skipped = !!bySkip;
        /* 没打出来的字，就是漏掉的字。永久记住。 */
        var lost = 0;
        for (var k = 0; k < this.spans.length; k++) {
          var sp = this.spans[k];
          if (sp.end > rest) {
            if (registerMiss(sp.key, sp.word)) lost++;
          }
        }
        this.i = this.text.length; renderTyper();
        if (this !== S.tw) {
          /* 已经被换掉了 */
        }
        if (lost > 0) {
          log('（' + lost + ' 处没有听见。跳过的地方，重播也补不上。）', true);
        } else if (!bySkip) {
          log('（节目念完了。带子还在转。）', false);
        }
        if (typeof this.onDone === 'function') this.onDone(lost, bySkip);
      },
      abort: function () {
        if (this.done) return; this.finish(true);
      }
    }; return t;
  }

  /* 把打字机状态渲染成 HTML。已漏掉的词显示成方块。 */
  function renderTyper() {
    var el = $('prog-text'); if (!el) return; var tw = S.tw;
    if (!tw) {
      setHTML(el, ''); return;
    }
    var text = tw.text; var i = tw.i;
    var masked = {}; for (var m = 0; m < S.missed.length; m++) masked[S.missed[m].key] = 1;

    var html = ''; var buf = ''; var mode = null;

    function flush() {
      if (!buf) return;
      html += '<span class="' + (mode === 'lit' ? 'lit' : 'unlit') + '">' + esc(buf) + '</span>';
      buf = '';
    }

    for (var c = 0; c < text.length; c++) {
      var cur = (c < i) ? 'lit' : 'unlit';
      if (cur !== mode) {
        flush(); mode = cur;
      }
      var ch = text.charAt(c);
      /* 找这个词是否属于漏掉的 cue */
      var inMasked = false;
      for (var s = 0; s < tw.spans.length; s++) {
        var sp = tw.spans[s];
        if (c >= sp.start && c < sp.end && masked[sp.key]) { inMasked = true; break; }
      }
      if (inMasked) {
        buf += '▮';
      } else {
        buf += ch;
      }
    }
    flush();

    if (tw.running) html += '<span class="cursor"></span>'; setHTML(el, html);

    /* 跳过按钮 */
    var sb = $('btn-skip'); if (sb) sb.disabled = !(tw.running); var st = $('prog-status'); if (st) setText(st, tw.running ? '接收中' : '已播出');
  }

  function log(msg, hot) {
    var el = $('log'); if (!el) return; setText(el, msg); cls(el, 'hot', !!hot);
  }

  /* ==========================================================
     §G 节目内容生成
     ========================================================== */

  function mainScriptSegs() {
    var hh = S.hour; var mm = pad2(S.min); var segs = [];

    /* ---- 阴体开篇：99.7 这一档，总是先等你 ---- */
    segs.push({ t: '（你把旋钮停在 99.7。）' });
    segs.push({ t: '（主持人正在念一篇稿子，念到一半停了一下。）' });
    segs.push({ t: '「你在听。」他说。' });
    segs.push({ t: '（然后他重新从第一句开始念。）' });

    /* ---- 伤痕：死过两次以上的人，他不用等你报名 ---- */
    if (S.scarsN >= 2) {
      var nm = S.name || canonName();
      segs.push({ t: '「' + (nm ? nm : '你') + '。」他说。' });
      segs.push({ t: '（你没有报过名字。今晚还没有轮到你报。）' });
      segs.push({ t: '「你上次也是这个时候来的。」' });
    }

    segs.push({ t: '这里是《长夜守夜》，我是邵平。' });
    segs.push({ t: '现在是凌晨' }); segs.push({ t: hh + '点' + mm + '分' }); segs.push({ t: '。你在听。' }); segs.push({ t: '这封信是第二回念了。念错的地方我会改。' });
    segs.push({ t: '写信的人姓陈。' }); segs.push({ t: '信是从' }); segs.push({ t: '城西', cue: 'place' }); segs.push({ t: '寄来的。' });
    segs.push({ t: '他在纺织厂宿舍三号楼，' }); segs.push({ t: '四单元', cue: 'unit' }); segs.push({ t: '，住了十七年。' }); segs.push({ t: '雨从' });
    segs.push({ t: '十一点', cue: 'rain' }); segs.push({ t: '开始下，到现在没停。' }); segs.push({ t: '积水最深的地方是' }); segs.push({ t: '第三医院', cue: 'hosp' });
    segs.push({ t: '后门那条路，水有半尺深。' }); segs.push({ t: '他说他数过，念到' }); segs.push({ t: '第七遍', cue: 'count' }); segs.push({ t: '，稿子会变。' });
    segs.push({ t: '他把每一遍都录了下来。' }); segs.push({ t: '带子上的字，他抄在纸上。' }); segs.push({ t: '抄到第三遍，手就开始抖。' }); return segs;
  }

  function renderScriptLines(vars) {
    var out = [];
    for (var i = 0; i < SCRIPT_TPL.length; i++) {
      var line = SCRIPT_TPL[i];
      if (line.indexOf('{hh}') >= 0 || line.indexOf('{mm}') >= 0) {
        line = line.replace('{hh}', String(S.hour)).replace('{mm}', pad2(S.min));
      }
      line = line.replace(/\{(v_\w+)\}/g, function (all, key) {
        var def = SCRIPT_SLOTS[key]; if (!def) return all; var idx = vars[key] || 0; return def.values[idx % def.values.length];
      }); out.push(line);
    }
    return out;
  }

  /* ==========================================================
     §H 渲染
     ========================================================== */

  var RAF = {
    on: false,
    id: 0,
    meter: 0,
    peak: 0,
    lastPhase: 0
  };

  function rafFn() {
    if (W && W.requestAnimationFrame) return W.requestAnimationFrame; return function (cb) { return setTimeout(function () { cb(nowMs()); }, 16); };
  }

  function renderFreq() {
    var f = S.freq; var big = $('freq-big');
    if (big) {
      var s = fmtFreq(f); var dot = s.indexOf('.');
      var html = esc(s.slice(0, dot)) + '<span class="freq-dot">.</span>' + esc(s.slice(dot + 1));
      setHTML(big, html); var sg = signalAt(f); cls(big, 'tuned', sg > 0.72);
    }
    var needle = $('needle');
    if (needle && needle.style) {
      needle.style.left = '0'; needle.style.transform = 'translateX(' + (freqToX(f, 100)).toFixed(2) + '%)';
    }
    var sr = $('sig-read'); if (sr) setText(sr, '信号 ' + Math.round(signalAt(f) * 100) + '%');
    var nr = $('noise-read');
    if (nr) setText(nr, '底噪 ' + noiseDb(f) + ' dB  ·  带通 ' +
      Math.round(480 + 2400 * signalAt(f)) + ' Hz'); var sub = $('freq-sub'); var st = stationAt(f);
    if (sub) {
      if (st && signalAt(f) > 0.5) {
        setText(sub, st.kind === 'main' ? '长夜守夜 · 在播' :
          (st.kind === 'self' ? '载波 · 无节目' : st.name)); cls(sub, 'hot', true);
      } else {
        setText(sub, '未锁定'); cls(sub, 'hot', false);
      }
    }
    var aria = $('ruler-canvas');
    if (aria && aria.setAttribute) {
      aria.setAttribute('aria-valuenow', fmtFreq(f));
    }
    var band = $('band'); var bctx = ctxOf(band);
    if (bctx && band) drawBand(bctx, canvasW(band), band.height || 46, f); var rl = $('ruler-canvas');
    var rctx = ctxOf(rl); if (rctx && rl) drawRuler(rctx, canvasW(rl), rl.height || 92, f);
    A.update(f, false);
  }

  function renderInfoGrid() {
    var grid = $('info-grid'); if (!grid) return; var html = ''; var n = 0;
    for (var i = 0; i < INFO.length; i++) {
      var it = INFO[i]; var read = !!S.readInfo[it.id]; if (read) n++;
      if (it.drawer && !drawerAvailable()) continue;
      var locked = !!(it.req && !S.tuned[fmtFreq(it.req)]);
      if (it.drawer) { locked = !S.drawerOut; }
      html += '<button class="info-card' + (read ? ' read' : '') + (locked ? ' locked' : '') +
        '" type="button" data-info="' + it.id + '">' +
        '<span class="ic-kind">' + esc(it.kind) + '</span>' +
        '<span class="ic-name">' + esc(locked ? '—— 未接收到 ——' : it.name) + '</span>' +
        '</button>';
    }
    setHTML(grid, html); var cnt = $('info-count'); if (cnt) setText(cnt, n + ' / ' + INFO.length);
  }

  function renderAct1() {
    var note = $('act1-note');
    if (note) {
      var lang = 'zh'; if (W && W.navigator && W.navigator.language) lang = W.navigator.language;
      var ww = (W && W.innerWidth) ? W.innerWidth : 0; var extra = ''; if (ww && ww < 400) extra = ' 屏幕窄，刻度会挤；拖的时候慢一点。';
      else if (ww > 1200) extra = ' 你这块屏幕很宽，台与台之间的空隙看得清楚。';
      setHTML(note,
        '刻度盘可以拖，也可以点刻度、按方向键。频率从 87.5 到 108.0，一格 0.1。' +
        '找一找今晚还有没有台。<br><span style="opacity:.7">（你的系统语言是 ' +
        esc(lang) + '。本台只用中文播音。' + esc(extra) + '）</span>');
    }
  }

  /* ==========================================================
     §I 第一幕：调谐
     ========================================================== */

  var near = { key: '', ts: 0 };

  function setFreq(f, silent) {
    f = Math.round(f * 10) / 10; f = clamp(f, FREQ_MIN, FREQ_MAX);
    if (f === S.freq) {
      renderFreq(); return;
    }
    S.freq = f; renderFreq(); if (!silent) A.click(); var st = stationAt(f);
    var key = st ? fmtFreq(st.f) : '';
    if (key) {
      var first = !S.tuned[key]; S.tuned[key] = 1;
      if (first) {
        saveNow(); renderInfoGrid();
      }
    }
    onTune(st, key); radioHook(f); saveNow();
  }

  function onTune(st, key) {
    if (S.act !== 1) return;
    if (S.tw && S.tw.running) {
      var wasMain = near.key === '99.7';
      if (key !== '99.7' && wasMain) {
        /* 你把刻度拧开了。剩下的没播。 */
        S.tw.abort(); log('（你把刻度拧开了。剩下的没播。）', true);
      }
      if (key === '99.7' && wasMain) return;
    }
    if (key === near.key) return; near.key = key;
    if (!st) {
      var ptx = $('prog-text');
      if (ptx && S.act === 1) {
        S.tw = null; setHTML(ptx, '<span class="unlit">（只有底噪。）</span>');
      }
      var ps0 = $('prog-status'); if (ps0) setText(ps0, '等待载波'); var sb0 = $('btn-skip'); if (sb0) sb0.disabled = true;
      return;
    }
    if (st.kind === 'main') {
      startMainBroadcast();
    } else if (st.kind === 'self') {
      showSelfCarrier();
    } else {
      showStationCopy(key);
    }
  }

  function showStationCopy(key) {
    var lines = STATION_COPY[key]; if (!lines) return; S.tw = null; var ptx = $('prog-text');
    if (ptx) {
      var html = '';
      for (var i = 0; i < lines.length; i++) {
        html += '<span class="lit">' + esc(lines[i]) + '</span><br>';
      }
      setHTML(ptx, html);
    }
    var ps = $('prog-status'); if (ps) setText(ps, '接收中'); var sb = $('btn-skip'); if (sb) sb.disabled = true;
    var stn = stationAt(S.freq); log('（' + (stn ? stn.name : '') + '。不是你要找的那个。）', false);
  }

  function showSelfCarrier() {
    S.tw = null; var ptx = $('prog-text');
    if (ptx) {
      setHTML(ptx, '<span class="lit">（有载波。载波很干净。）</span><br>' +
        '<span class="lit">（没有节目。）</span>');
    }
    var ps = $('prog-status'); if (ps) setText(ps, '载波'); var sb = $('btn-skip'); if (sb) sb.disabled = true;
    var foot = $('prog-foot');
    if (foot) {
      var sg = signalAt(107.9); setText(foot, '底噪 ' + noiseDb(107.9) + ' dB · 这个频段比别处安静 三十四 倍');
    }
    log('（107.9 上没有节目。可是底噪关掉了。）', true);
  }

  function startMainBroadcast() {
    if (S.act !== 1) return;
    S.tw = makeTyper(mainScriptSegs(), TYPE_MS, function (lost, bySkip) {
      var foot = $('prog-foot');
      if (foot) {
        if (lost > 0) {
          setText(foot, '漏掉 ' + lost + ' 处 · 重播补不上');
        } else {
          setText(foot, '全文收到 · 0 处漏听');
        }
      }
      var sb = $('btn-skip'); if (sb) sb.disabled = true; var ps = $('prog-status'); if (ps) setText(ps, '已播出');
      afterBroadcast();
    }); S.tw.start(); var ps2 = $('prog-status'); if (ps2) setText(ps2, '接收中');
    var foot2 = $('prog-foot'); if (foot2) setText(foot2, '长夜守夜 · 第一段 · ' + S.hour + ':' + pad2(S.min));
    log('（锁定了。99.7，长夜守夜。）', true);
  }

  function afterBroadcast() {
    /* 出下一幕的按钮 */
    var foot = $('prog-foot'); if (!foot) return; var old = $('btn-act2go'); if (old) return;
    var btn = null;
    if (D && D.createElement) {
      btn = D.createElement('button'); btn.id = 'btn-act2go'; btn.className = 'btn tiny'; btn.type = 'button';
      btn.textContent = '节目带循环了 → 二 · 比对'; on(btn, 'click', function () { goAct(2); });
      if (foot.parentNode) foot.parentNode.appendChild(btn);
      else foot.appendChild(btn);
    }
    if (S.act === 1) {
      var note = $('act1-note');
      if (note) {
        var missTxt = S.missed.length
          ? '你漏了 ' + S.missed.length + ' 处。它们不会回来了。'
          : '你一个字都没漏。这在你身上不常见。'; setText(note, missTxt);
      }
    }
  }

  /* ==========================================================
     §J 第二幕：磁带与比对
     ========================================================== */

  var loop = { t0: 0, raf: 0, timer: 0 };

  function nextRoundVars(vars, round) {
    var nv = {};
    for (var k in vars) {
      if (Object.prototype.hasOwnProperty.call(vars, k)) nv[k] = vars[k];
    }
    if (round <= 1) return nv; var slot = SLOT_ORDER[(round - 2) % SLOT_ORDER.length];
    var def = SCRIPT_SLOTS[slot]; var cur = nv[slot] || 0;
    var next = (cur + 1) % def.values.length; if (next === cur) next = (next + 1) % def.values.length;
    nv[slot] = next; return nv;
  }

  function advanceRound() {
    S.round++; S.scriptVars = nextRoundVars(S.scriptVars, S.round); S.loopsHeard++; saveNow();
    renderRound(); renderAct2Note();
  }

  function renderRound() {
    var el = $('prog-text'); var lines = renderScriptLines(S.scriptVars);
    if (el) {
      var html = '';
      for (var i = 0; i < lines.length; i++) {
        html += '<div class="lit">' + esc(lines[i]) + '</div>';
      }
      setHTML(el, html);
    }
    var foot = $('prog-foot');
    if (foot) setText(foot, '第 ' + S.round + ' 轮 · 循环 ' + LOOP_MS / 1000 + ' 秒 · 带速 4.76 cm/s');
    var lc = $('loop-count'); if (lc) setText(lc, '第 ' + S.round + ' 轮'); var ps = $('prog-status'); if (ps) setText(ps, '重播中');
  }

  function renderAct2Note() {
    var n = $('act2-note'); if (!n) return;
    setHTML(n,
      '节目带在循环，每 <b>' + (LOOP_MS / 1000) + ' 秒</b>重播一次。每一次重播，稿子里有一处不一样。' +
      '录下来，两盘并排看。已经勾对 <b>' + S.marks + ' / 3</b> 处。' +
      (S.blanks > 0 ? ' 空白磁带剩 <b>' + S.blanks + '</b> 盘。' : ' <b>空白磁带用完了。</b>'));
  }

  function renderTapes() {
    var el = $('tape-slots'); if (!el) return; var html = '';
    for (var i = 0; i < 3; i++) {
      var t = S.tapes[i];
      if (!t) {
        html += '<div class="tape empty"><span class="t-idx">槽 ' + (i + 1) + '</span>' +
          '<span class="t-round">— 空 —</span><span class="t-sub">未录制</span></div>';
      } else {
        html += '<div class="tape filled" data-tape="' + i + '">' +
          '<span class="t-idx">槽 ' + (i + 1) + ' · ' + esc(t.label) + '</span>' +
          '<span class="t-round">第 ' + t.round + ' 轮</span>' +
          '<span class="t-sub">' + pad2(Math.floor(t.dur / 60)) + ':' + pad2(t.dur % 60) +
          ' · ' + t.chars + ' 字</span>' +
          '<button type="button" data-eject="' + i + '">弹出</button>' +
          '</div>';
      }
    }
    setHTML(el, html); var rb = $('btn-record');
    if (rb) rb.disabled = (S.tapes.length >= 3 || S.blanks <= 0); var ob = $('btn-open-cmp');
    if (ob) ob.disabled = S.tapes.length < 2;
  }

  function recordTape() {
    if (S.tapes.length >= 3) {
      tapeMsg('磁带架满了。先弹出一盘。', false); return false;
    }
    if (S.blanks <= 0) {
      tapeMsg('没有空白磁带了。', false); return false;
    }
    var lines = renderScriptLines(S.scriptVars); var chars = 0; for (var i = 0; i < lines.length; i++) chars += lines[i].length;
    S.tapes.push({
      round: S.round,
      vars: (function (v) {
        var o = {}; for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = v[k];
        return o;
      })(S.scriptVars),
      lines: lines,
      chars: chars,
      dur: Math.round(LOOP_MS / 1000 * 0.92),
      label: 'A-' + (10 + S.tapes.length + S.wrong * 2 + 1)
    }); S.blanks--; saveNow(); renderTapes();
    renderAct2Note(); tapeMsg('录下了第 ' + S.round + ' 轮。', true); return true;
  }

  function ejectTape(i) {
    if (!S.tapes[i]) return; S.tapes.splice(i, 1); saveNow(); renderTapes();
    renderCmpPick(); tapeMsg('弹出。带子留在架子上，没洗。', true);
  }

  function tapeMsg(t, ok) {
    var el = $('tape-msg'); if (!el) return; setText(el, t); cls(el, 'ok', !!ok);
  }

  /* --- 比对 --- */

  var cmp = { L: null, R: null, marked: {}, wrongIdx: -1, active: false };

  function openCompare() {
    if (S.tapes.length < 2) {
      tapeMsg('至少要两盘。', false); return;
    }
    cmp.L = 0; cmp.R = 1; cmp.marked = {}; cmp.wrongIdx = -1;
    cmp.active = true; var el = $('cmp'); show(el); renderCmpPick();
    renderCmp(); var msg = $('cmp-msg');
    if (msg) { setText(msg, ''); cls(msg, 'ok', false); }
  }

  function renderCmpPick() {
    var el = $('cmp-pick'); if (!el) return;
    if (S.tapes.length < 2) { setHTML(el, ''); return; }
    var html = '左 <span style="width:4px"></span>';
    for (var i = 0; i < S.tapes.length; i++) {
      html += '<button class="pick-tag' + (cmp.L === i ? ' active' : '') +
        '" type="button" data-pick="L" data-idx="' + i + '">' + (i + 1) + '</button>';
    }
    html += ' &nbsp;右 ';
    for (var j = 0; j < S.tapes.length; j++) {
      html += '<button class="pick-tag' + (cmp.R === j ? ' active' : '') +
        '" type="button" data-pick="R" data-idx="' + j + '">' + (j + 1) + '</button>';
    }
    setHTML(el, html);
  }

  function diffLines(a, b) {
    var out = []; var n = Math.max(a.lines.length, b.lines.length);
    for (var i = 0; i < n; i++) {
      if ((a.lines[i] || '') !== (b.lines[i] || '')) out.push(i);
    }
    return out;
  }

  function renderCmp() {
    var tl = S.tapes[cmp.L]; var tr = S.tapes[cmp.R]; if (!tl || !tr) return; var hl = $('cmp-head-l');
    var hr = $('cmp-head-r'); if (hl) setText(hl, '左 · 槽' + (cmp.L + 1) + ' · 第 ' + tl.round + ' 轮');
    if (hr) setText(hr, '右 · 槽' + (cmp.R + 1) + ' · 第 ' + tr.round + ' 轮');

    var n = Math.max(tl.lines.length, tr.lines.length); var lhtml = ''; var rhtml = '';
    for (var i = 0; i < n; i++) {
      var markCls = cmp.marked[i] ? ' marked' : ''; if (cmp.wrongIdx === i) markCls = ' wrong';
      var a = tl.lines[i] === undefined ? '（这盘没有这一行）' : tl.lines[i]; var b = tr.lines[i] === undefined ? '（这盘没有这一行）' : tr.lines[i];
      lhtml += '<button class="cmp-line' + markCls + '" type="button" data-line="' + i + '">' +
        '<span class="ln">' + pad2(i + 1) + '</span>' + esc(a) + '</button>';
      rhtml += '<button class="cmp-line' + markCls + '" type="button" data-line="' + i + '">' +
        '<span class="ln">' + pad2(i + 1) + '</span>' + esc(b) + '</button>';
    }
    setHTML($('cmp-l'), lhtml); setHTML($('cmp-r'), rhtml);

    var p = $('cmp-progress');
    if (p) setText(p, '已标记 ' + Object.keys(cmp.marked).length + ' / 3  ·  全局勾对 ' + S.marks + ' / 3');
  }

  function markLine(idx) {
    if (S.act !== 2) return false;
    if (S.marks >= 3) return false;
    var tl = S.tapes[cmp.L]; var tr = S.tapes[cmp.R]; if (!tl || !tr) return false;
    if (cmp.marked[idx]) {
      setCmpMsg('这一行已经标过了。', true); return false;
    }
    var diffs = diffLines(tl, tr); var isDiff = diffs.indexOf(idx) >= 0;

    if (isDiff) {
      cmp.marked[idx] = 1; S.marks++; cmp.wrongIdx = -1; saveNow();
      setCmpMsg('对这行。第 ' + S.marks + ' 处。', true); renderCmp(); renderAct2Note();
      if (S.marks >= 3) {
        if (cmp.active) {
          cmp.active = false; var el = $('cmp'); hide(el);
        }
        addTimer(function () { goAct(3); }, 900);
      }
      return true;
    }

    /* 勾错了 */
    S.wrong++; cmp.wrongIdx = idx; S.blanks = Math.max(0, S.blanks - 0);
    /* 扣一盘磁带：扣掉右栏那盘（较新的一盘） */
    if (S.tapes.length > 1) {
      S.tapes.splice(cmp.R, 1); if (cmp.L >= S.tapes.length) cmp.L = 0;
      if (cmp.R >= S.tapes.length) cmp.R = S.tapes.length - 1; if (cmp.L === cmp.R) cmp.R = (cmp.R + 1) % S.tapes.length;
    }
    cmp.marked = {}; saveNow(); renderTapes(); setCmpMsg('这行一样。带子洗掉一盘。', false);
    if (S.tapes.length < 2) {
      cmp.active = false; hide($('cmp')); renderCmpPick();
      if (S.wrong >= 2) {
        /* 只有一盘带子，就听不清了 —— 走坏结局分支 */
        addTimer(function () { goEnding('hangup', 'tapes'); }, 800);
      }
    } else {
      renderCmpPick(); renderCmp();
    }
    return false;
  }

  function setCmpMsg(t, ok) {
    var el = $('cmp-msg'); if (!el) return; setText(el, t); cls(el, 'ok', !!ok);
  }

  /* --- 循环时钟 --- */

  function loopStart() {
    loopStop(); loop.t0 = nowMs();
    loop.timer = addTimer(function () {
      var el = $('loop-clock'); var fill = $('loop-fill'); var el2 = nowMs(); var p = (el2 - loop.t0) / LOOP_MS;
      if (p >= 1) {
        loop.t0 = el2; p = 0; advanceRound();
      }
      if (el) setText(el, '下一轮 ' + '00:' + pad2(Math.max(0, Math.ceil((1 - p) * LOOP_MS / 1000))));
      if (fill && fill.style) fill.style.width = (p * 100).toFixed(1) + '%';
    }, 100, true);
  }

  function loopStop() {
    if (loop.timer) {
      clearInterval(loop.timer); loop.timer = 0;
    }
  }

  /* ==========================================================
     §K 第三幕：拨入
     ========================================================== */

  var call = {
    qs: [],
    idx: 0,
    busy: false,
    nameAsked: false,
    done: false,
    opened: false
  };

  function switchPanels(n) {
    hide($('act1')); hide($('act2')); hide($('act3')); hide($('end'));
    if (n === 1) { show($('act1')); renderAct1(); renderInfoGrid(); }
    if (n === 2) { show($('act2')); renderRound(); renderTapes(); renderAct2Note(); renderCmpPick(); }
    if (n === 3) show($('act3')); if (n === 4) show($('end'));
    var pill = $('act-pill'); if (pill) setText(pill, n === 1 ? '一' : n === 2 ? '二' : n === 3 ? '三' : '终');
  }

  function callMsg(who, text, kind) {
    var box = $('call-log'); if (!box) return;
    var html = '<div class="msg ' + (kind || '') + '">' +
      (who ? '<span class="who">' + esc(who) + '</span>' : '') + text + '</div>'; if (typeof box.innerHTML === 'string') box.innerHTML += html;
    else setHTML(box, html); if (typeof box.scrollHeight === 'number') box.scrollTop = box.scrollHeight;
  }

  function greetLine() {
    return '现在是凌晨' + S.hour + '点' + pad2(S.min) + '分，还有人在听。';
  }

  function buildQs() {
    var qs = [];
    for (var i = S.missed.length - 1; i >= 0; i--) {
      var c = cueDef(S.missed[i].key);
      if (c) {
        qs.push({ key: c.key, q: c.q, opts: c.opts, ans: c.ans, missed: true });
      }
    }
    if (!qs.length) {
      for (var j = 0; j < FALLBACK_QS.length; j++) {
        var f = FALLBACK_QS[j]; qs.push({ key: f.key, q: f.q, opts: f.opts, ans: f.ans, missed: false });
      }
      qs.push({
        key: 'fb3',
        q: '你的收音机，今晚调在哪个频段上？',
        opts: ['87.5 到 108.0 之间', '别的波段', '我不记得了', '我没有收音机'],
        ans: 0,
        missed: false
      });
    }
    return qs.slice(0, 3);
  }

  function startCall() {
    call.qs = buildQs(); call.idx = 0; call.busy = false; call.nameAsked = false;
    call.done = false; call.opened = true; setHTML($('call-log'), ''); setHTML($('call-input'), '');
    setHTML($('call-actions'), ''); var stEl = $('call-state');
    if (stEl) { setText(stEl, '接通'); cls(stEl, 'dead', false); }
    var note = $('act3-note');
    if (note) {
      setText(note, S.missed.length
        ? '第一幕你跳过了 ' + S.missed.length + ' 处。他会一处一处问回来。'
        : '你一个字都没漏。他不习惯。');
    }
    callMsg('', '（你拨了内线 7。响了一声就通了。）', 'sys');
    addTimer(function () {
      callMsg('主持人', '喂。' + esc(greetLine()), 'host'); addTimer(function () { askNext(); }, 800);
    }, 600);
  }

  function askNext() {
    if (S.act !== 3 || call.done) return;
    if (call.idx >= call.qs.length) { askName(); return; }
    var q = call.qs[call.idx]; callMsg('主持人', esc(q.q), 'host');
    if (q.missed) callMsg('', '（这一句，正好是你跳过的那一段。）', 'sys'); var box = $('call-input');
    if (!box) return; var html = '<div class="row">';
    for (var i = 0; i < q.opts.length; i++) {
      html += '<button class="btn tiny" type="button" data-ans="' + i + '">' +
        esc(q.opts[i]) + '</button>';
    }
    html += '</div>'; setHTML(box, html);
  }

  function answerChoice(i) {
    var q = call.qs[call.idx]; if (!q || call.busy) return; call.busy = true; var opt = q.opts[i];
    if (typeof opt !== 'string') opt = String(opt); callMsg('你', esc(opt), 'you'); setHTML($('call-input'), '');
    addTimer(function () {
      if (i === q.ans) {
        callMsg('主持人', '对。' + (q.missed ? '你听见了。那一段你没有漏。' : '你记得。'), 'host'); S.act3answered.push(q.key);
        call.idx++; call.busy = false; saveNow(); addTimer(askNext, 700);
      } else {
        callMsg('主持人', '不对。那一段你没有听见。', 'host'); addTimer(function () { hangUp('ask'); }, 800);
      }
    }, 340);
  }

  function hangUp(variant) {
    var stEl = $('call-state');
    if (stEl) { setText(stEl, '已挂断'); cls(stEl, 'dead', true); }
    callMsg('', '（听筒里是忙音。一下，一下，一下。）', 'sys'); addTimer(function () { goEnding('hangup', variant || 'ask'); }, 900);
  }

  function askName() {
    if (call.nameAsked) return; call.nameAsked = true; callMsg('主持人', '你叫什么名字。我念一下，让他们知道今晚有人在。', 'host'); var box = $('call-input');
    if (!box) return;
    setHTML(box,
      '<input id="call-name" type="text" maxlength="12" autocomplete="off" ' +
      'placeholder="写一个名字，随便什么">' +
      '<div class="row"><button class="btn tiny" id="btn-name-ok" type="button">告诉他</button></div>');
    var inp = $('call-name');
    on(inp, 'keydown', function (e) {
      if (e && (e.key === 'Enter' || e.keyCode === 13)) submitName();
    }); on($('btn-name-ok'), 'click', submitName);
  }

  function submitName() {
    var inp = $('call-name'); var v = '';
    if (inp && typeof inp.value === 'string') v = inp.value; v = String(v).replace(/^\s+|\s+$/g, '').slice(0, 12);
    if (!v) {
      if (inp && inp.focus) inp.focus(); return;
    }
    S.name = v; S.nameAltered = alterName(v); setHTML($('call-input'), ''); callMsg('你', esc(v), 'you');
    canonRemember(v); saveNow();
    addTimer(function () {
      callMsg('主持人', '好。今晚在听的是 <span class="drift">' + esc(S.nameAltered) +
        '</span>。谢谢' + esc(S.nameAltered) + '。', 'host msg-altered');
      addTimer(function () {
        callMsg('', '（你写的是「' + esc(S.name) + '」。他念的是「' +
          esc(S.nameAltered) + '」。你自己的名字，你听得出来。）', 'sys');
        /* 他没有问年份。他自己报了日期 —— 报的是明天。 */
        addTimer(function () {
          var d = new Date(Date.now() + 86400000);
          var y = d.getFullYear(); var mo = d.getMonth() + 1; var da = d.getDate();
          callMsg('主持人', '今天是 ' + y + ' 年 ' + mo + ' 月 ' + da + ' 日。' +
            '现在是凌晨' + S.hour + '点' + pad2(S.min) + '分。', 'host');
          addTimer(function () {
            callMsg('', '（你抬头看了一眼墙上的日历。今天还没过完。）', 'sys');
            addTimer(finale, 900);
          }, 1000);
        }, 900);
      }, 1000);
    }, 800);
  }

  /* 变声 = 同音字。
     不是他记错你的名字 —— 是那个声音本来就和你的一样，
     只有落在纸上的字不一样。名字越念越像，纸上的字越写越偏。 */
  function alterName(nm) {
    if (!nm) return '';
    for (var i = 0; i < NAME_ALT.length; i++) {
      if (nm.indexOf(NAME_ALT[i][0]) >= 0) {
        return nm.replace(NAME_ALT[i][0], NAME_ALT[i][1]);
      }
    }
    if (nm.length >= 2) {
      var a = nm.charAt(nm.length - 2); var b = nm.charAt(nm.length - 1); return nm.slice(0, nm.length - 2) + b + a;
    }
    return nm + '先生';
  }

  function finale() {
    if (S.act !== 3) return; call.done = true;
    callMsg('主持人', '节目还有一段。你要怎么办。', 'host'); var box = $('call-actions');
    if (!box) return;
    setHTML(box,
      '<button class="btn" type="button" data-end="off">关掉收音机</button>' +
      '<button class="btn" type="button" data-end="onair">进直播间去</button>' +
      '<button class="btn" type="button" data-end="1079">调到 107.9</button>' +
      '<button class="btn" type="button" data-end="dawn">一直调到天亮</button>' +
      '<button class="btn" type="button" data-end="hangup">挂断，然后回拨</button>' +
      '<button class="btn danger" type="button" data-end="feedback">把监听推到最大</button>');
  }

  /* ==========================================================
     §L 结局
     ========================================================== */

  function missedWords() {
    var out = []; for (var i = 0; i < S.missed.length; i++) out.push(S.missed[i].word);
    return out;
  }

  /* 抽屉里那一页病历：只有 CANON 说你在别的篇里留下了病历，才存在 */
  function drawerAvailable() { return !!S.chart; }

  function nameOr(alt) {
    if (S.name) return esc(S.nameAltered || S.name);
    return alt || '一个没留名字的人';
  }

  /* ==========================================================
     §L-1 结局表
     六个。三个死，两个活，一个真相。
     kind: 'd' 死 / 's' 活 / 't' 真相 —— canon.finish 会用这个值记账。
     ========================================================== */

  var ENDINGS = {
    /* ---------- 死 ---------- */
    onair: {
      kind: 'd',
      title: '× 上节目',
      kicker: '节目继续',
      code: 'onair',
      lines: [
        '他请你进直播间。你站起来，往走廊尽头走。门是开着的，一秒都没有关过。',
        '话筒是热的。他把自己那把椅子让给你，退到玻璃外面，站在电平表旁边看。',
        '你坐下的时候，稿子已经在手边了。第一句还是那句：这里是《长夜守夜》。',
        '你念得很稳。你不记得自己什么时候学会的，但每个字都在舌尖上等着。',
        '你念到听众来信那一段，念到一半停了一下 —— 因为你在听。',
        '然后你重新从第一句开始念。',
        '节目不会结束。带子不会停。103.7 的载波上，今晚开始有一个新的名字在念稿。',
        '你听得见自己的声音从收音机里出来。',
        '而你手上已经没有麦克风了。'
      ]
    },
    hangup: {
      kind: 'd',
      title: '× 挂断之后',
      kicker: '忙音',
      code: 'hangup',
      lines: [
        '你把听筒放下了。',
        '手还搭在上面。停了大概三秒，你又把它拿起来，按了回拨。',
        '通了。可那边是忙音 —— 一下，一下，一下。',
        '忙音的间隙里，有一个很轻的呼吸。吸，停，呼。吸，停，呼。',
        '节奏和你的一样。你屏住气试了一次，那边也跟着停了。',
        '你听了整整一夜。',
        '天亮的时候，家里人推开门，看见你还握着电话，坐着，眼睛睁着，话筒贴在耳朵上。',
        '电话早就没有声音了。',
        '他们把你手里的听筒掰下来的时候，你的手指是直的，掰不动。'
      ]
    },
    feedback: {
      kind: 'd',
      title: '× 啸叫之后',
      kicker: '监听推满',
      code: 'feedback',
      lines: [
        '你把监听音量推到最大。旋钮转到头，又拧了半圈。',
        '耳机先响了一声。很薄，很高，像一根针立起来。',
        '然后是啸叫。整个值班室都在响，桌子上的茶杯在抖，铁皮柜在响。',
        '啸叫停下来的时候，是三天以后。',
        '你坐在值班室里，麦克风还开着，音量大得能推到走廊尽头。',
        '同事说你没有走。说你一直在说同一句话，从早到晚，中间不停。',
        '他们听不清那句是什么。'
      ]
    },

    /* ---------- 活 ---------- */
    off: {
      kind: 's',
      title: '一 · 关掉收音机',
      kicker: '电源',
      code: 'off',
      lines: [
        '你伸手，把音量旋钮拧到底。咔哒一声。然后你把插头从墙上拔了出来。',
        '机箱慢慢凉下来。指针停在 99.7 上，不动了。',
        '你走出值班室，把门带上。走廊的灯是声控的，走两步亮一下。',
        '走到楼梯口的时候，你听见耳朵里有很细的一点鸣响。',
        '不是外面的声音。是刚才太安静了，耳朵自己补的那一点底噪。',
        '你把手按在楼梯扶手上，等它过去。它没有过去，但它没有变大。',
        '你还听得见一点点。',
        '你活着。这就是今晚能拿到的全部。'
      ]
    },
    dawn: {
      kind: 's',
      title: '二 · 等到天亮',
      kicker: '节目自己停了',
      code: 'dawn',
      lines: [
        '你没有关它，也没有再拨。你就坐在那儿，一格一格往下听。',
        '一点，两点，三点。四点的时候，他念错了一个字，自己改了回来。',
        '五点，窗外的天从黑变成灰。他念稿子的速度慢下来了。',
        '五点四十，念到「带子上的字」那句，他停住了。停了很久。',
        '然后他说：天亮之前，我只能念到这里。',
        '载波断了。不是关掉，是断了 —— 像一根线被人从另一头松开。',
        '你活下来了。这一点确定无疑。',
        '你伸手去关机器，手指碰到了磁带机。',
        '那盘带子还在转。你没有按下录音，可它在转，红灯亮着。'
      ]
    },

    /* ---------- 真相 ---------- */
    '1079': {
      kind: 't',
      title: '三 · 107.9',
      kicker: '节目里那个人是你',
      code: '1079',
      lines: [
        '你转动刻度盘。指针一路向右，越过 103.7 的载波，越过 106.4 的空白，停在最右边。',
        '底噪一下没有了。整台机器安静得像被拔掉了插头。',
        '然后你听见有人开口。那个人停顿的方式和你一样，吸气的位置和你一样，' +
          '说错字的时候会轻轻「嗯」一声 —— 和你一样。',
        '他念的是：今晚在听的是 {NAME}。',
        '你张了张嘴。频道里那个声音，就在你张嘴的同一刻，说出了你要说的那句话。',
        '接下来是报时。他报的是明天。',
        '不是今天过了十二点的那种明天 —— 是整整一天以后的那个日期。你数了两遍。',
        '你伸手把磁带倒回去。倒到头，按播放。',
        '里面是你的声音，在念同一段稿子。念到一半停了一下。',
        '录音机上那排小字亮着：录制时间。上面印的日期是明天，',
        '时分栏空着，只有两个冒号在闪。',
        '你把带子退出来，翻过来看标签。',
        '标签是空白的。一个字都没有写。'
      ]
    }
  };

  /* 旧代号别名。老存档、老按钮、老自测里用过的名字，一个都不删。 */
  var ENDING_ALIAS = {
    listen: 'onair',
    self: '1079',
    hang: 'hangup',
    tape: 'hangup'
  };

  function endingDef(code) {
    var k = String(code || '');
    if (ENDING_ALIAS[k]) k = ENDING_ALIAS[k];
    return ENDINGS[k] || ENDINGS.off;
  }

  function endingBody(def) {
    var parts = [];
    for (var i = 0; i < def.lines.length; i++) {
      parts.push(def.lines[i].replace('{NAME}', nameOr('一个没留名字的人')));
    }
    /* 最后一行收束句用 <em>包起来 */
    var last = parts.pop();
    return parts.join('\n\n') + '\n\n<em>' + last + '</em>';
  }

  function goEnding(kind, variant) {
    var code = String(kind || 'off');
    if (ENDING_ALIAS[code]) code = ENDING_ALIAS[code];
    if (!ENDINGS[code]) code = 'off';
    S.ending = code; S.endingVariant = variant || ''; S.lastEnding = code; saveNow();
    loopStop(); clearTimers(); call.done = true;
    if (S.tw) { S.tw.done = true; S.tw = null; }
    setHTML($('call-input'), ''); setHTML($('call-actions'), ''); switchPanels(4); renderEnding(code, variant);
  }

  function endStats() {
    var mm = Math.max(1, Math.round((Date.now() - (S.startedAt || Date.now())) / 60000));
    var lost = missedWords();
    var def = endingDef(S.ending);
    var lines = [
      '节目开始 ' + S.hour + ':' + pad2(S.min),
      '听了 ' + mm + ' 分钟 · 循环 ' + S.loopsHeard + ' 次',
      '漏掉 ' + (lost.length ? lost.length + ' 处：' + lost.join('、') : '0 处'),
      '磁带 ' + S.tapes.length + ' 盘 · 空白 ' + S.blanks + ' 盘',
      '勾对 ' + S.marks + ' / 3 · 勾错 ' + S.wrong + ' 次',
      '结局 ' + def.code + ' / ' + (def.kind === 'd' ? '死' : def.kind === 's' ? '活' : '真相'),
      '值班记录 ' + canonDeaths() + ' 死 · 信物 ' + canonItems().length + ' / 6'
    ]; var html = '';
    for (var i = 0; i < lines.length; i++) html += '<div>' + esc(lines[i]) + '</div>';
    var es = $('end-stats'); if (es) setHTML(es, html);
  }

  function renderEnding(kind, variant) {
    var def = endingDef(kind);
    var body = endingBody(def);
    /* 死过太多次、或者抽屉里翻出过病历的，结论那一段要多一句。 */
    if (def.kind === 'd' && S.scarsN >= 2) {
      body += '\n\n' + esc('（这不是你第一次坐在这个位置上。前班的记录里已经写着你的名字了。）');
    }
    var tEl = $('end-title'); if (tEl) setText(tEl, def.title);
    var kEl = $('end-kicker'); if (kEl) setText(kEl, def.kicker);
    var bEl = $('end-text');
    if (bEl) setHTML(bEl, esc(body).replace(/&lt;em&gt;/g, '<em>').replace(/&lt;\/em&gt;/g, '</em>'));
    canonFinish(def.code);
    endStats(); log('（节目结束。）', true);
  }

  /* 表在 §L-1。这里只留取表、渲染、交给 canon 三步。 */

  /* ==========================================================
     §M 档案与文档面板
     ========================================================== */

  function docHtml(doc) {
    var html = '';
    for (var i = 0; i < doc.length; i++) {
      var line = doc[i]; var tag = line.slice(0, 2);
      var body = line.slice(2); if (tag === 'H|') html += '<div class="d-h">' + esc(body) + '</div>';
      else if (tag === 'M|') html += '<div class="d-mono">' + esc(body) + '</div>';
      else if (tag === 'R|') html += '<hr class="d-rule">';
      else html += '<p class="d-p">' + esc(body) + '</p>';
    }
    return html;
  }

  /* 交接记录：第一行永远在，后两行看前一篇留下了什么。 */
  function handoverDoc() {
    var base = [];
    var it = null;
    for (var i = 0; i < INFO.length; i++) if (INFO[i].id === 'handover') { it = INFO[i]; break; }
    if (it) base = it.doc.slice(0, 3);
    base.push('M|10.07     前班：夜班病房 · 02:00 · 已结。交接人未到。');
    var pre = S.pre || canonPrev();
    if (pre && pre.kind === 'd') {
      base.push('M|10.07     前班记录中该员已列为死亡。');
      base.push('M|10.07     值班表未更新。');
    } else if (pre) {
      base.push('M|10.07     前一班：' + esc(String(pre.name || '（未署名）')) +
        ' · ' + esc(String(pre.end || '已结')) + ' · 交接人未到。');
    } else {
      base.push('M|10.07     （这一格空着。）');
    }
    base.push('R|');
    base.push('P|三行都是同一个人的笔迹。第三行的墨还没有干透 —— ');
    base.push('P|你伸手碰了一下，指腹上有一道黑。');
    return base;
  }

  function openDoc(id) {
    var it = null;
    for (var i = 0; i < INFO.length; i++) {
      if (INFO[i].id === id) { it = INFO[i]; break; }
    }
    if (!it) return;
    if (it.req && !S.tuned[fmtFreq(it.req)]) {
      var t0 = $('doc-title'); if (t0) setText(t0, '未接收到'); var b0 = $('doc-body');
      if (b0) setHTML(b0, '<p class="d-p">（这个物件要在 ' + fmtFreq(it.req) +
        ' 上才收得到。先把刻度拧过去。）</p>'); show($('doc-panel')); return;
    }
    if (it.drawer && !S.chart) {
      S.drawerOut = true;
      var t1 = $('doc-title'); if (t1) setText(t1, '抽屉');
      var b1 = $('doc-body');
      if (b1) setHTML(b1, '<p class="d-p">（抽屉里只有一卷胶带、一把没有齿的钥匙、' +
        '和一层灰。灰上有一个指印，比你的手小一圈。）</p>');
      show($('doc-panel')); renderInfoGrid(); return;
    }
    S.readInfo[it.id] = 1; saveNow(); renderInfoGrid();
    var t = $('doc-title');
    if (t) setText(t, it.kind + ' · ' + it.name);
    var b = $('doc-body');
    if (b) setHTML(b, docHtml(it.dyn ? handoverDoc() : it.doc));
    show($('doc-panel'));
    if (it.id === 'chart') {
      log('（这一页不该在这。你把它放了回去，又拿了出来。）', true);
    }
  }

  function openArchive() {
    var t = $('doc-title'); var b = $('doc-body'); if (!t || !b) return; setText(t, '档案 · 今晚这一档');
    var read = 0; for (var i = 0; i < INFO.length; i++) if (S.readInfo[INFO[i].id]) read++;
    var lost = missedWords(); var html = ''; html += '<div class="d-h">进度</div>';
    html += '<div class="d-mono">幕        ' + (S.act === 4 ? '结束' : '第 ' + S.act + ' 幕') + '</div>';
    html += '<div class="d-mono">频率      ' + fmtFreq(S.freq) + ' MHz</div>';
    html += '<div class="d-mono">已读物件  ' + read + ' / ' + INFO.length + '</div>';
    html += '<div class="d-mono">磁带      ' + S.tapes.length + ' / 3  槽</div>'; html += '<div class="d-mono">勾对      ' + S.marks + ' / 3</div>';
    html += '<hr class="d-rule">'; html += '<div class="d-h">漏掉的字</div>';
    if (!lost.length) {
      html += '<p class="d-p">（一个字都没有漏。）</p>';
    } else {
      for (var j = 0; j < lost.length; j++) {
        html += '<div class="d-mono">▮ ' + esc(lost[j]) + '</div>';
      }
      html += '<p class="d-note">这些字被记下来了。第三幕他会一处一处问回来。</p>';
    }
    if (S.name) {
      html += '<hr class="d-rule">'; html += '<div class="d-h">他念的名字</div>';
      html += '<div class="d-mono">你写的    ' + esc(S.name) + '</div>'; html += '<div class="d-mono">他念的    ' + esc(S.nameAltered) + '</div>';
    }
    html += '<hr class="d-rule">'; html += '<div class="d-h">物件</div>';
    for (var k = 0; k < INFO.length; k++) {
      var it = INFO[k]; var ok = !!S.readInfo[it.id];
      if (it.drawer && !S.chart) continue;
      html += '<div class="d-mono">' + (ok ? '■' : '□') + ' ' + esc(it.kind) + '  ' +
        esc(ok ? it.name : '—— 未读 ——') + '</div>';
    }
    /* 正史那一层：只有 canon 在的时候才有这几行。没有就整段不出现。 */
    if (C) {
      html += '<hr class="d-rule">'; html += '<div class="d-h">值班记录（跨篇）</div>';
      html += '<div class="d-mono">已记死亡  ' + canonDeaths() + ' 次</div>';
      var its = canonItems();
      html += '<div class="d-mono">信物      ' + its.length + ' / 6' +
        (S.chart ? '  · 含病历' : '') + '</div>';
      for (var m = 0; m < its.length; m++) {
        var key = its[m]; var nmx = canonItemName(key) || key;
        html += '<div class="d-mono">  ■ ' + esc(String(nmx)) + '</div>';
      }
      var pre = S.pre || canonPrev();
      if (pre) {
        html += '<div class="d-mono">前班      ' + esc(canonTitleOf(pre.id)) +
          ' · ' + esc(String(pre.end || '已结')) + ' · ' +
          (pre.kind === 'd' ? '已列为死亡' : '存活') + '</div>';
      }
      if (S.scarsN >= 2) {
        html += '<div class="d-mono">伤痕      他记得你来过（' + S.scarsN + ' 次）</div>';
      }
    }
    setHTML(b, html); show($('doc-panel'));
  }

  function closeDoc() { hide($('doc-panel')); }

  /* ==========================================================
     §N 渲染循环 / 交互 / 调试台 / 启动
     ========================================================== */

  var ui = { bound: false, drag: false };

  function nudge(d) {
    setFreq(S.freq + d);
  }

  function scanNext() {
    var best = null;
    for (var i = 0; i < STATIONS.length; i++) {
      var st = STATIONS[i];
      if (st.f > S.freq + 0.05) { best = st; break; }
    }
    if (!best) best = STATIONS[0]; setFreq(best.f); log('（自动搜台停在 ' + fmtFreq(best.f) + '。）', false);
  }

  function bindRuler() {
    var cv = $('ruler-canvas'); if (!cv) return;

    function posToFreq(clientX) {
      if (!cv.getBoundingClientRect) return S.freq; var r = cv.getBoundingClientRect();
      if (!r) return S.freq; var w = r.width || 620; return freqAt(clientX - r.left, w);
    }

    on(cv, 'pointerdown', function (e) {
      ui.drag = true;
      if (cv.setPointerCapture && e.pointerId !== undefined && e.pointerId !== null) {
        try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      }
      setFreq(posToFreq(e.clientX)); if (e.preventDefault) e.preventDefault();
    });
    on(cv, 'pointermove', function (e) {
      if (!ui.drag) return; setFreq(posToFreq(e.clientX));
    }); on(cv, 'pointerup', function () { ui.drag = false; }); on(cv, 'pointercancel', function () { ui.drag = false; });
    on(cv, 'mousedown', function (e) {
      ui.drag = true; setFreq(posToFreq(e.clientX));
    });
    on(cv, 'mousemove', function (e) {
      if (ui.drag) setFreq(posToFreq(e.clientX));
    }); if (D) on(D, 'mouseup', function () { ui.drag = false; });
    on(cv, 'keydown', function (e) {
      var k = e && e.key;
      if (k === 'ArrowLeft' || k === 'ArrowDown') { nudge(-STEP); }
      else if (k === 'ArrowRight' || k === 'ArrowUp') { nudge(STEP); }
      else if (k === 'PageDown') { nudge(-1); }
      else if (k === 'PageUp') { nudge(1); }
      else return; if (e.preventDefault) e.preventDefault();
    });
  }

  function bindUI() {
    if (ui.bound) return; ui.bound = true;

    bindRuler();

    on($('btn-down'), 'click', function () { nudge(-STEP); }); on($('btn-up'), 'click', function () { nudge(STEP); });
    on($('btn-scan'), 'click', function () { scanNext(); });

    on($('btn-skip'), 'click', function () {
      if (S.tw && S.tw.running) S.tw.finish(true);
    });

    on($('btn-sound'), 'click', function () {
      var v = !S.sound; S.sound = v; var ok = A.setOn(v); var b = $('btn-sound');
      if (b) {
        b.textContent = '音效 ' + (v ? '开' : '关'); if (b.setAttribute) b.setAttribute('aria-pressed', v ? 'true' : 'false');
        cls(b, 'on', v);
      }
      if (v && !ok) {
        log('（这台机器出不了声。其余照常。）', false);
      }
      saveNow();
    });

    on($('btn-safe'), 'click', function () { toggleSafe(); }); on($('btn-archive'), 'click', openArchive);
    on($('btn-archive2'), 'click', openArchive); on($('doc-close'), 'click', closeDoc);
    on($('pro-go'), 'click', closePro);
    on($('doc-panel'), 'click', function (e) {
      if (e && e.target === $('doc-panel')) closeDoc();
    });

    on($('btn-record'), 'click', function () {
      if (S.act === 2) recordTape();
    });
    on($('btn-open-cmp'), 'click', function () {
      if (S.act === 2) openCompare();
    });

    var grid = $('info-grid');
    on(grid, 'click', function (e) {
      var t = e && e.target;
      while (t && t !== grid && !(t.getAttribute && t.getAttribute('data-info'))) {
        t = t.parentNode;
      }
      if (t && t !== grid && t.getAttribute) openDoc(t.getAttribute('data-info'));
    });

    var slots = $('tape-slots');
    on(slots, 'click', function (e) {
      var t = e && e.target;
      if (t && t.getAttribute && t.getAttribute('data-eject') !== null &&
        t.getAttribute('data-eject') !== undefined) {
        ejectTape(parseInt(t.getAttribute('data-eject'), 10) || 0);
      }
    });

    var pick = $('cmp-pick');
    on(pick, 'click', function (e) {
      var t = e && e.target; if (!t || !t.getAttribute) return;
      var side = t.getAttribute('data-pick'); var idx = parseInt(t.getAttribute('data-idx'), 10);
      if (!side || isNaN(idx)) return; if (side === 'L') cmp.L = idx; else cmp.R = idx;
      if (cmp.L === cmp.R) {
        setCmpMsg('左右不能是同一盘。', false); cmp.R = (idx + 1) % S.tapes.length;
      }
      cmp.marked = {}; cmp.wrongIdx = -1; renderCmpPick(); renderCmp();
    });

    var cl = $('cmp-l'); var cr = $('cmp-r');
    function cmpHit(e) {
      var t = e && e.target;
      while (t && !(t.getAttribute && t.getAttribute('data-line') !== null &&
        t.getAttribute('data-line') !== undefined)) {
        t = t.parentNode; if (!t || t === $('cmp')) return;
      }
      if (!t || !t.getAttribute) return; var idx = parseInt(t.getAttribute('data-line'), 10);
      if (isNaN(idx)) return; markLine(idx);
    }
    on(cl, 'click', cmpHit); on(cr, 'click', cmpHit);

    var ci = $('call-input');
    on(ci, 'click', function (e) {
      var t = e && e.target; if (!t || !t.getAttribute) return; var a = t.getAttribute('data-ans'); if (a === null || a === undefined) return;
      answerChoice(parseInt(a, 10));
    });

    var ca = $('call-actions');
    on(ca, 'click', function (e) {
      var t = e && e.target; if (!t || !t.getAttribute) return; var k = t.getAttribute('data-end'); if (k) goEnding(k, 'picked');
    });

    on($('btn-restart'), 'click', function () {
      clearSave(); clearTimers(); loopStop(); if (A.ok) A.setOn(false);
      freshState(); S.sound = false; var b = $('btn-sound');
      if (b) { b.textContent = '音效 关'; cls(b, 'on', false); }
      setHTML($('call-log'), ''); setHTML($('call-input'), ''); setHTML($('call-actions'), ''); setHTML($('doc-body'), '');
      hide($('doc-panel')); hide($('cmp')); var g = $('btn-act2go'); if (g && g.parentNode) g.parentNode.removeChild(g);
      switchPanels(1); setFreq(87.5, true); saveNow(); log('（又重新打开了。）', false);
    });

    if (D) {
      on(D, 'keydown', function (e) {
        if (!e) return;
        if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
          if (e.preventDefault) e.preventDefault(); toggleDebug();
        }
        if (e.key === 'Escape') closeDoc();
      });
    }

    var dbg = $('debug');
    if (dbg) {
      on($('debug-close'), 'click', toggleDebug); on($('dbg-act1'), 'click', function () { goAct(1); });
      on($('dbg-act2'), 'click', function () { goAct(2); }); on($('dbg-act3'), 'click', function () { goAct(3); });
      on($('dbg-miss'), 'click', function () {
        var c = CUES[(S.missed.length + 1) % CUES.length]; registerMiss(c.key, c.word);
        renderInfoGrid(); log('（调试：漏掉一处「' + c.word + '」。）', true); renderDebug();
      });
      on($('dbg-tape'), 'click', function () {
        S.blanks++; recordTape(); renderDebug();
      });
      on($('dbg-end1'), 'click', function () { goEnding('off', 'debug'); });
      on($('dbg-end2'), 'click', function () { goEnding('onair', 'debug'); });
      on($('dbg-end3'), 'click', function () { goEnding('1079', 'debug'); });
      on($('dbg-end4'), 'click', function () { goEnding('hangup', 'debug'); });
      on($('dbg-end5'), 'click', function () { goEnding('feedback', 'debug'); });
      on($('dbg-end6'), 'click', function () { goEnding('dawn', 'debug'); });
      on($('dbg-clear'), 'click', function () {
        clearSave(); clearTimers(); loopStop(); freshState();
        hide($('debug')); hide($('doc-panel')); hide($('cmp')); setHTML($('call-log'), '');
        setHTML($('call-input'), ''); setHTML($('call-actions'), ''); switchPanels(1); setFreq(87.5, true);
        log('（档案清掉了。）', true);
      });
    }
  }

  /* 安全模式：不闪、不跳、不出声。
     这里必须真停 —— 停下 rAF 请求链，把振荡器 stop 干净，
     不是只把 CSS 里的动画关掉。 */
  function stopRaf() {
    RAF.on = false;
    try {
      if (RAF.id && W && W.cancelAnimationFrame) W.cancelAnimationFrame(RAF.id);
    } catch (e) { }
    RAF.id = 0;
  }

  function toggleSafe() {
    S.safe = !S.safe;
    if (D && D.body) {
      if (S.safe) D.body.classList.add('safe');
      else D.body.classList.remove('safe');
    }
    if (D && D.documentElement && D.documentElement.classList) {
      if (S.safe) D.documentElement.classList.add('safe');
      else D.documentElement.classList.remove('safe');
    }
    var b = $('btn-safe');
    if (b) {
      b.textContent = '安全模式 ' + (S.safe ? '开' : '关'); if (b.setAttribute) b.setAttribute('aria-pressed', S.safe ? 'true' : 'false');
      cls(b, 'on', S.safe);
    }
    if (S.safe) {
      /* 真停：渲染循环链断掉，音频源掐掉。 */
      stopRaf();
      A.stopAll();
      log('（安全模式。画面定住，声音停了。其余照常。）', false);
    } else {
      /* 恢复：引擎若还在，重新起链；音频要玩家自己再点一次音效。 */
      var wasSound = S.sound;
      S.sound = false;
      var sb = $('btn-sound');
      if (sb) { sb.textContent = '音效 关'; cls(sb, 'on', false); }
      if (!wasSound) { /* 本来就关着 */ }
      startLoop();
      log('（安全模式关掉了。）', false);
    }
    saveNow();
  }

  function toggleDebug() {
    var d = $('debug'); if (!d) return;
    if (d.hidden) { show(d); renderDebug(); }
    else hide(d);
  }

  function renderDebug() {
    var out = $('debug-out'); if (!out) return; var lost = missedWords(); var t = [];
    t.push('act         ' + S.act); t.push('freq        ' + fmtFreq(S.freq)); t.push('signal      ' + signalAt(S.freq).toFixed(3));
    t.push('noise       ' + noiseAt(S.freq).toFixed(3) + '  (' + noiseDb(S.freq) + ' dB)');
    t.push('hour:min    ' + S.hour + ':' + pad2(S.min) + '  (真实时间)'); t.push('round       ' + S.round);
    t.push('vars        ' + JSON.stringify(S.scriptVars)); t.push('tunes       ' + Object.keys(S.tuned).join(','));
    t.push('readInfo    ' + Object.keys(S.readInfo).length + '/' + INFO.length); t.push('missed      ' + (lost.length ? lost.join(',') : '(none)'));
    t.push('tapes       ' + S.tapes.length + '  blanks ' + S.blanks); t.push('marks/wrong ' + S.marks + '/' + S.wrong);
    t.push('name        ' + (S.name || '-') + '  ->  ' + (S.nameAltered || '-'));
    t.push('ending      ' + (S.ending || '-') + ' / ' + (S.endingVariant || '-')); t.push('audio       ' + (A.ok ? (A.on ? 'on' : 'ok/off') : 'none'));
    t.push('save        ' + (function () {
      try { return localStorage.getItem(SAVE_KEY) ? 'yes' : 'no'; } catch (e) { return 'n/a'; }
    })()); out.textContent = t.join('\n');
  }

  /* --- 渲染循环 --- */

  function frame() {
    if (!RAF.on) return; var rm = reducedMotion(); var tnow = nowMs();
    if (rm && tnow - RAF.lastPhase < 100) {
      RAF.id = rafFn()(frame); return;
    }
    RAF.lastPhase = tnow; var sg = signalAt(S.freq); var nz = noiseAt(S.freq);
    /* 指针：底噪抖一点，打字机在跑的时候抖得更厉害 */
    var typing = !!(S.tw && S.tw.running);
    var lvl = sg * (typing ? 0.74 : 0.48) + (1 - sg) * (0.10 + 0.06 * Math.sin(tnow * 0.011));
    if (S.act === 3) lvl = 0.55 + 0.08 * Math.sin(tnow * 0.004); lvl = clamp(lvl + (Math.sin(tnow * 0.037) * 0.03), 0, 1);
    RAF.meter = RAF.meter * 0.7 + lvl * 0.3; if (RAF.meter > RAF.peak) RAF.peak = RAF.meter;
    else RAF.peak = Math.max(RAF.meter, RAF.peak - 0.0035);

    var vu = $('vu'); var vctx = ctxOf(vu); if (vctx && vu) drawVU(vctx, canvasW(vu), vu.height || 112, RAF.meter);

    var wf = $('wf'); var wctx = ctxOf(wf);
    if (wctx && wf) drawWaterfall(wctx, canvasW(wf), wf.height || 112, sg, RAF.meter);

    var nr = $('noise-read');
    if (nr) setText(nr, '底噪 ' + noiseDb(S.freq) + ' dB  ·  带通 ' +
      Math.round(480 + 2400 * sg) + ' Hz  ·  VU ' +
      Math.round(RAF.meter * 100) + '%');

    RAF.id = rafFn()(frame);
  }

  function startLoop() {
    if (RAF.on) return; RAF.on = true;
    try { RAF.id = rafFn()(frame); } catch (e) { RAF.on = false; }
  }

  function radioHook(f) {
    if (S.act === 3 && Math.abs(f - 107.9) < 0.26) {
      goEnding('1079', call.done ? 'dial' : 'early');
    }
  }

  function goAct(n) {
    if (n === 1) {
      S.act = 1; loopStop(); switchPanels(1); saveNow();
      if (S.tw && S.tw.running) { /* 保留 */ }
      else if (Math.abs(S.freq - 99.7) < 0.4) startMainBroadcast(); log('（一 · 调谐）', false);
      return;
    }
    if (n === 2) {
      S.act = 2; switchPanels(2); hide($('cmp')); saveNow();
      renderRound(); renderTapes(); renderAct2Note(); loopStart();
      log('（二 · 比对。节目带从头开始了。）', true); return;
    }
    if (n === 3) {
      S.act = 3; loopStop(); switchPanels(3); hide($('cmp'));
      saveNow(); setFreq(99.7, true); startCall(); log('（三 · 拨入）', true);
    }
  }

  function bootFromSave() {
    var had = loadSave(); if (!had) freshState();
    /* 正史快照：一次读进来，之后各幕只看 S，不再访问 C。 */
    S.pre = canonPrev(); S.scarsN = canonScars(); S.chart = canonHas('CHART');
    /* 取名：CANON 有名字就预填，没有就走原来的流程（第三幕问名）。 */
    var cn0 = canonName();
    if (cn0 && !S.name) { S.name = cn0; S.nameAltered = alterName(cn0); }
    if (!S.scriptVars || typeof S.scriptVars !== 'object' || !S.scriptVars.v_name) {
      S.scriptVars = defaultVars();
    }
    if (!S.missed) S.missed = []; if (!S.tapes) S.tapes = [];
    if (!S.act3answered) S.act3answered = []; if (!S.tuned) S.tuned = { '87.5': true };

    if (S.safe && D && D.body) D.body.classList.add('safe'); var b = $('btn-safe');
    if (b) {
      b.textContent = '安全模式 ' + (S.safe ? '开' : '关'); cls(b, 'on', !!S.safe);
    }
    var sb = $('btn-sound');
    if (sb) { sb.textContent = '音效 关'; cls(sb, 'on', false); }

    var fe = $('foot-env');
    if (fe) {
      var lang = (W && W.navigator && W.navigator.language) ? W.navigator.language : 'zh-CN';
      var ww = (W && W.innerWidth) ? W.innerWidth : 0;
      setText(fe, '本机 · ' + lang + ' · ' + ww + 'px · ' +
        (A.ok ? '可出声' : '静默'));
    }

    renderFreq(); renderInfoGrid(); renderAct1();

    /* 刷新时不要把已经听到一半的节目打断 */
    if (S.ending) {
      S.act = 4; switchPanels(4); renderEnding(S.ending, S.endingVariant);
    } else if (S.act === 3) {
      switchPanels(3); startCall();
    } else if (S.act === 2) {
      switchPanels(2);
      if (S.tapes.length) {
        /* 恢复比对视口 */
        cmp.L = 0; cmp.R = Math.min(1, S.tapes.length - 1);
      }
      loopStart();
    } else {
      S.act = 1; switchPanels(1);
      if (Math.abs(S.freq - 99.7) < 0.4) {
        showSelfCarrierOrMain();
      } else {
        var ptx = $('prog-text'); if (ptx) setHTML(ptx, '<span class="unlit">（只有底噪。）</span>');
      }
    }
    startLoop();
  }

  /* ==========================================================
     §P 序：这一夜为什么是你
     只弹一次。关掉之后一切照旧 —— 调谐盘还是从 87.5 开始。
     ========================================================== */
  function proHTML() {
    var nm = canonName() || S.name || '';
    var sc = canonScars();
    var pre = canonPrev();
    var L = [];

    /* 一、阴体：本篇这一份，不能和别的篇共用一句话 */
    L.push('这栋楼是广播局的旧机房。你上来的时候，走廊的感应灯一路亮过去，' +
      '走到你跟前那盏才灭。你从十八岁起就习惯了这个 —— 灯不是为你亮的。');
    L.push('你是子时生的，农历七月十五。接生的护士后来调走了，档案上没写原因。' +
      '你母亲没从产房出来。你生下来没哭，是被人拍哭的。');
    L.push('你身上有一道缝，一直没关严。所以收音机在没插电的时候，也会有底噪；' +
      '所以你手里这台机器，刻度还没动，指针就先自己抖了一下。');
    L.push('进门前敲门三下，是你的习惯。刚才你在机房门口敲了三下。');
    L.push('<span class="q">里面有人回敲了三下。你没回头。</span>');

    /* 二、主线：99.7 这一档，先等你 */
    L.push('值班表上写的是 03:30 到 05:00。你到得早了一点，' +
      '可桌上那杯茶已经凉了，杯口有一个唇印，和你的一样。');

    /* 三、前科：死过、走过哪一篇 */
    if (pre && pre.id && pre.id !== 'radio') {
      var pn = ({ post: '邻驿', bus: '末班公交', ward: '夜班病房',
        lost: '寻人启事', lift: '电梯日志' })[pre.id] || pre.name || pre.id;
      L.push('你上一回是从' + pn + '出来。' + (pre.kind === 'd'
        ? '<span class="n">那一篇里你没能出来。</span>可你现在站在这儿，所以记录上那一栏是空的。'
        : '你还记得出来的时候手上多了什么。'));
    }
    if (sc >= 2) {
      L.push('<span class="n">你死过 ' + sc + ' 次。</span>这个数字你记得，别人不记得。' +
        '每次回来，这台机器的频率都会比上次低 0.1。');
    }
    if (nm) L.push('你在登记本上写过名字：' + nm + '。' +
      '字迹和你现在的手不太一样 —— 那是你小时候写的。');

    return '<p>' + L.join('</p><p>') + '</p>';
  }

  function openPro() {
    var b = $('pro-b'); if (!b) return;
    setHTML(b, proHTML());
    show($('pro'));
  }
  function closePro() {
    hide($('pro'));
    try {
      if (typeof localStorage !== 'undefined' && localStorage) localStorage.setItem(PKEY_PRO, '1');
    } catch (e) { }
    if (S.act === 1) {
      var n = $('prog-text');
      if (n) setHTML(n, '<span class="unlit">（只有底噪。）</span>');
    }
    log('（你把旋钮拧到 87.5。今晚只有几个台还在。）', false);
    A.click();
  }
  function needPro() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return true;
      return localStorage.getItem(PKEY_PRO) !== '1';
    } catch (e) { return true; }
  }

  function showSelfCarrierOrMain() {
    var st = stationAt(S.freq);
    if (!st) {
      var ptx = $('prog-text'); if (ptx) setHTML(ptx, '<span class="unlit">（只有底噪。）</span>');
      return;
    }
    if (st.kind === 'main') startMainBroadcast();
    else if (st.kind === 'self') showSelfCarrier();
    else showStationCopy(fmtFreq(st.f));
  }

  function init() {
    bindUI(); A.setOn(false);
    bootFromSave();
    var hash = (W && W.location && W.location.hash) ? W.location.hash : '';
    var search = (W && W.location && W.location.search) ? W.location.search : '';
    if (hash.indexOf('safe') >= 0) {
      if (!S.safe) toggleSafe();
      else if (D && D.body) D.body.classList.add('safe');
    }
    if (S.safe) {
      /* 存档里带着安全模式：这次回来也要真停。 */
      stopRaf(); A.stopAll();
    }
    if (search.indexOf('c=1') >= 0) {
      show($('debug')); renderDebug();
    }
    addTimer(function () {
      if (!S.ending) log('（FM 87.5 —— 108.0。今晚只有几个台还在。）', false);
    }, 400);
    /* 序只弹一次；安全模式下也一样弹（它只是一张纸，没有动效）。 */
    if (!S.ending && needPro()) openPro();
  }

  /* 供自测驱动 */
  if (W) {
    W.__RADIO__ = {
      S: S,
      setFreq: setFreq,
      goAct: goAct,
      goEnding: goEnding,
      recordTape: recordTape,
      openCompare: openCompare,
      markLine: markLine,
      renderCmp: renderCmp,
      diffLines: diffLines,
      nextRoundVars: nextRoundVars,
      advanceRound: advanceRound,
      renderScriptLines: renderScriptLines,
      saveNow: saveNow,
      loadSave: loadSave,
      clearSave: clearSave,
      freshState: freshState,
      defaultVars: defaultVars,
      registerMiss: registerMiss,
      signalAt: signalAt,
      noiseAt: noiseAt,
      stationAt: stationAt,
      alterName: alterName,
      answerChoice: answerChoice,
      submitName: submitName,
      buildQs: buildQs,
      startCall: startCall,
      switchPanels: switchPanels,
      openDoc: openDoc,
      openArchive: openArchive,
      toggleSafe: toggleSafe,
      init: init,
      renderAll: function () { renderFreq(); renderInfoGrid(); },
      INFO: INFO,
      CUES: CUES,
      STATIONS: STATIONS,
      ENDINGS: ENDINGS,
      SAVE_KEY: SAVE_KEY,
      timers: function () { return timers; }
    };
  }

  if (D && D.readyState && D.readyState !== 'loading') {
    init();
  } else if (D) {
    on(D, 'DOMContentLoaded', init);
  } else {
    init();
  }

})();
