(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var SVG_NS = 'http://www.w3.org/2000/svg';

  /* ------------------------------------------------------------------
     data
     ------------------------------------------------------------------ */
  var DATES = ['2025-12-18', '2026-01-16', '2026-02-20', '2026-03-19', '2026-04-17', '2026-05-21',
    '2026-06-18', '2026-07-17', '2026-08-20', '2026-09-18', '2026-10-20', '2026-11-16'];

  var METRICS = {
    ldl: { key: 'ldl', name: '低密度脂蛋白胆固醇 LDL-C', unit: 'mmol/L', refMin: 1.8, refMax: 3.4, dec: 2 },
    fpg: { key: 'fpg', name: '空腹血糖 FPG', unit: 'mmol/L', refMin: 3.9, refMax: 6.1, dec: 1 },
    sbp: { key: 'sbp', name: '家庭收缩压 SBP', unit: 'mmHg', refMin: 90, refMax: 139, dec: 0 }
  };

  var TRENDS = {
    jiahe: {
      ldl: [3.0, 3.2, 3.1, 3.3, 3.2, 3.4, 3.3, 3.35, 3.4, 3.3, 4.5, 4.62],
      fpg: [5.1, 5.0, 5.3, 5.2, 5.5, 5.6, 5.4, 5.8, 5.9, 6.0, 5.8, 5.7],
      sbp: [126, 124, 130, 128, 132, 134, 131, 136, 138, 140, 136, 138]
    },
    mother: {
      ldl: [2.9, 3.0, 3.1, 2.9, 3.2, 3.0, 3.1, 3.2, 3.0, 3.1, 3.2, 3.2],
      fpg: [6.4, 6.6, 6.5, 6.8, 6.9, 7.0, 7.1, 7.2, 7.0, 7.3, 7.5, 7.6],
      sbp: [136, 138, 134, 140, 139, 141, 138, 142, 140, 143, 141, 142]
    },
    father: {
      ldl: [2.8, 2.9, 3.0, 2.8, 2.9, 3.1, 2.9, 3.0, 2.8, 3.0, 3.1, 3.0],
      fpg: [5.4, 5.5, 5.3, 5.6, 5.4, 5.5, 5.6, 5.4, 5.5, 5.6, 5.5, 5.6],
      sbp: [128, 130, 129, 131, 130, 132, 129, 131, 130, 132, 131, 132]
    }
  };

  var LEVELS = {
    doctor: { label: '建议就医', short: '就医', order: 0, badge: 'badge--doctor', tone: 'doctor' },
    revisit: { label: '建议复查', short: '复查', order: 1, badge: 'badge--revisit', tone: 'revisit' },
    attention: { label: '持续关注', short: '关注', order: 2, badge: 'badge--attention', tone: 'attention' },
    pending: { label: '待确认', short: '待确认', order: 3, badge: '', tone: 'pending' }
  };

  var members = [
    {
      id: 'jiahe', name: '陈嘉禾', rel: '本人', age: 34,
      avatar: { bg: '#e2eee9', skin: '#e2b18f', hair: '#2a2320', shirt: '#10695c' },
      stats: { records: 128, recordsNote: '较上月多 12 条' },
      plan: [
        { t: '早晚各测一次血压，记录到EggHealth', m: '每天 · 约 2 分钟', tag: '血压', done: true },
        { t: '本周内复查血脂四项', m: '11 月 22 日前 · 空腹', tag: '复查', done: false },
        { t: '晚餐减少精制主食，加一份蔬菜', m: '每天晚餐', tag: '饮食', done: true },
        { t: '快走 30 分钟，每周 5 天', m: '每次 30 分钟', tag: '运动', done: true },
        { t: '预约 11 月 28 日前的肝功能复查', m: '社区或市一院均可', tag: '复查', done: false },
        { t: '睡前 30 分钟不看屏幕', m: '每天 · 建议 23:00 前', tag: '作息', done: true }
      ],
      risks: [
        {
          id: 'rk-jh-ldl', level: 'doctor', title: '低密度脂蛋白胆固醇偏高',
          value: '4.62 mmol/L', note: '连续 2 次高于 3.40，最近一次采样 2026-11-16',
          rule: {
            code: 'R-LIPID-LDL-02', version: '2.3.0', confidence: 96,
            source: '血脂四项 · 市第一医院', date: '2026-11-16',
            facts: [['指标', 'LDL-C 4.62 mmol/L'], ['参考上限', '3.40 mmol/L'], ['连续偏高', '2 次（180 天内）'], ['相关病史', '高血压家族史']],
            advice: '建议两周内到心内科或全科复核血脂，携带最近两次报告；不要自行加药。'
          }
        },
        {
          id: 'rk-jh-alt', level: 'revisit', title: '丙氨酸氨基转移酶轻度升高',
          value: '62 U/L', note: '高于参考上限 50，建议 4 周内复查',
          rule: {
            code: 'R-LIVER-ALT-01', version: '1.8.2', confidence: 88,
            source: '肝功能八项 · 社区卫生服务中心', date: '2026-10-28',
            facts: [['指标', 'ALT 62 U/L'], ['参考范围', '9 – 50 U/L'], ['近期因素', '连续 3 天熬夜（自述）'], ['识别置信度', '81%，已人工核对']],
            advice: '避免饮酒与熬夜，4 周内复查肝功能；若仍高于上限 2 倍再就诊。'
          }
        },
        {
          id: 'rk-jh-bmi', level: 'attention', title: '体重指数偏高',
          value: '24.8', note: '参考 18.5 – 23.9，连续 3 次上升',
          rule: {
            code: 'R-ANTH-BMI-01', version: '1.2.0', confidence: 92,
            source: '家庭测量 · 本机录入', date: '2026-11-10',
            facts: [['指标', 'BMI 24.8'], ['参考范围', '18.5 – 23.9'], ['趋势', '近 3 次持续上升']],
            advice: '每周 5 天中等强度运动，晚餐减少精制主食，三个月后复测体重。'
          }
        },
        {
          id: 'rk-jh-bp', level: 'attention', title: '家庭血压均值偏高',
          value: '138/88 mmHg', note: '近 7 天 5 次均值，参考 < 135/85',
          rule: {
            code: 'R-BP-HOME-03', version: '2.0.1', confidence: 84,
            source: '家庭血压 · 本机录入', date: '2026-11-16',
            facts: [['收缩压均值', '138 mmHg'], ['舒张压均值', '88 mmHg'], ['样本数', '5 次 / 7 天'], ['参考值', '< 135/85 mmHg']],
            advice: '继续早晚各测一次，减少盐摄入；连续 7 天偏高再带记录复诊。'
          }
        },
        {
          id: 'rk-jh-ocr', level: 'pending', title: '肝功能报告 2 行待确认',
          value: 'ALT / AST', note: '识别置信度低于 80%，未参与风险判定',
          rule: {
            code: 'R-DATA-OCR-01', version: '1.0.4', confidence: 76,
            source: 'OCR 识别 · 肝功能八项', date: '2026-10-28',
            facts: [['低置信行', '2 行'], ['置信度', '81% / 76%'], ['处理方式', '人工核对后写入']],
            advice: '到「拍照识别」逐行核对数值，确认后重新计算风险。'
          }
        }
      ]
    },
    {
      id: 'mother', name: '李秀兰', rel: '母亲', age: 61,
      avatar: { bg: '#fbf0ea', skin: '#e0b092', hair: '#4a423c', shirt: '#a5523b' },
      stats: { records: 96, recordsNote: '较上月多 8 条' },
      plan: [
        { t: '早餐前测空腹血糖', m: '每天 · 起床后 30 分钟内', tag: '血糖', done: true },
        { t: '每周记录 3 次餐后 2 小时血糖', m: '午餐或晚餐后', tag: '血糖', done: false },
        { t: '晚餐后散步 20 分钟', m: '每天 · 饭后 30 分钟', tag: '运动', done: true },
        { t: '复诊时带上糖化血红蛋白报告', m: '11 月 30 日复诊', tag: '复查', done: true },
        { t: '用茶水替代含糖饮料', m: '每天', tag: '饮食', done: false }
      ],
      risks: [
        {
          id: 'rk-mo-fpg', level: 'doctor', title: '空腹血糖明显偏高',
          value: '7.6 mmol/L', note: '高于参考上限 6.1，近 3 次均偏高',
          rule: {
            code: 'R-GLU-FPG-01', version: '2.3.0', confidence: 97,
            source: '空腹血糖 · 家庭自测', date: '2026-11-12',
            facts: [['指标', 'FPG 7.6 mmol/L'], ['参考范围', '3.9 – 6.1 mmol/L'], ['连续偏高', '3 次'], ['用药', '二甲双胍 0.5g 每日两次（自述）']],
            advice: '一周内到内分泌科复诊，携带近两周血糖记录；不要自行调整药量。'
          }
        },
        {
          id: 'rk-mo-a1c', level: 'revisit', title: '糖化血红蛋白偏高',
          value: '7.1 %', note: '参考 4.0 – 6.0，反映近 3 个月平均血糖',
          rule: {
            code: 'R-GLU-HBA1C-01', version: '2.1.0', confidence: 95,
            source: '糖化血红蛋白 · 市第一医院', date: '2026-09-18',
            facts: [['指标', 'HbA1c 7.1%'], ['参考范围', '4.0 – 6.0%'], ['检测方法', '高效液相法']],
            advice: '复诊时与医生讨论近 3 个月饮食与用药依从性，3 个月后复查。'
          }
        },
        {
          id: 'rk-mo-bp', level: 'attention', title: '家庭血压均值偏高',
          value: '142/86 mmHg', note: '近 7 天 6 次均值，参考 < 135/85',
          rule: {
            code: 'R-BP-HOME-03', version: '2.0.1', confidence: 82,
            source: '家庭血压 · 本机录入', date: '2026-11-15',
            facts: [['收缩压均值', '142 mmHg'], ['舒张压均值', '86 mmHg'], ['样本数', '6 次 / 7 天']],
            advice: '固定早晚测量时间，减少腌制食品；复诊时把记录给医生看。'
          }
        }
      ]
    },
    {
      id: 'father', name: '陈建国', rel: '父亲', age: 63,
      avatar: { bg: '#e7edf1', skin: '#d8a986', hair: '#3a3a36', shirt: '#3c4a58' },
      stats: { records: 74, recordsNote: '与上月持平' },
      plan: [
        { t: '每天记录一次晨起血压', m: '起床后 1 小时内', tag: '血压', done: true },
        { t: '两周内复查肾功能', m: '11 月 26 日前 · 空腹', tag: '复查', done: true },
        { t: '每日饮水 1500ml 左右', m: '分次饮用', tag: '饮食', done: true },
        { t: '减少动物内脏与浓汤', m: '每周不超过一次', tag: '饮食', done: true }
      ],
      risks: [
        {
          id: 'rk-fa-cr', level: 'revisit', title: '血肌酐轻度升高',
          value: '108 µmol/L', note: '高于参考上限 97，建议 2 周内复查',
          rule: {
            code: 'R-REN-CR-01', version: '1.6.0', confidence: 90,
            source: '肾功能三项 · 市第一医院', date: '2026-10-06',
            facts: [['指标', 'CREA 108 µmol/L'], ['参考范围', '57 – 97 µmol/L'], ['近期因素', '检查前剧烈运动']],
            advice: '复查前 24 小时避免剧烈运动与高蛋白饮食，2 周内复查肾功能。'
          }
        },
        {
          id: 'rk-fa-ua', level: 'attention', title: '尿酸偏高',
          value: '428 µmol/L', note: '参考上限 420，暂无需用药',
          rule: {
            code: 'R-URI-UA-01', version: '1.4.1', confidence: 87,
            source: '肾功能三项 · 市第一医院', date: '2026-10-06',
            facts: [['指标', 'UA 428 µmol/L'], ['参考范围', '208 – 420 µmol/L'], ['症状', '无关节疼痛（自述）']],
            advice: '少喝浓汤与啤酒，多饮水；出现关节红肿热痛时及时就诊。'
          }
        }
      ]
    }
  ];

  var reports = [
    {
      id: 'r1', name: '血常规（五分类）', memberId: 'jiahe', date: '2026-11-16', org: '市第一医院',
      count: 22, abnormal: 1, status: 'confirmed', note: '展示 5 项关键指标，共 22 项。',
      indicators: [
        { n: '白细胞计数', v: '10.6', u: '10⁹/L', ref: '3.5 – 9.5' },
        { n: '红细胞计数', v: '4.86', u: '10¹²/L', ref: '4.3 – 5.8' },
        { n: '血红蛋白', v: '148', u: 'g/L', ref: '130 – 175' },
        { n: '血小板计数', v: '232', u: '10⁹/L', ref: '125 – 350' },
        { n: '中性粒细胞百分比', v: '68.2', u: '%', ref: '40 – 75' }
      ]
    },
    {
      id: 'r2', name: '血脂四项', memberId: 'jiahe', date: '2026-11-16', org: '市第一医院',
      count: 4, abnormal: 1, status: 'confirmed', note: '与 10 月 20 日结果对比，LDL-C 继续上升。',
      indicators: [
        { n: '总胆固醇 TC', v: '5.62', u: 'mmol/L', ref: '2.8 – 5.2' },
        { n: '低密度脂蛋白 LDL-C', v: '4.62', u: 'mmol/L', ref: '1.8 – 3.4' },
        { n: '高密度脂蛋白 HDL-C', v: '1.24', u: 'mmol/L', ref: '1.0 – 1.9' },
        { n: '甘油三酯 TG', v: '1.38', u: 'mmol/L', ref: '0.45 – 1.7' }
      ]
    },
    {
      id: 'r3', name: '肝功能八项', memberId: 'jiahe', date: '2026-10-28', org: '社区卫生服务中心',
      count: 8, abnormal: 1, status: 'pending', note: '2 行识别置信度低于 80%，需人工核对。',
      indicators: [
        { n: '丙氨酸氨基转移酶 ALT', v: '62', u: 'U/L', ref: '9 – 50', lowConf: true },
        { n: '天门冬氨酸氨基转移酶 AST', v: '36', u: 'U/L', ref: '15 – 40', lowConf: true },
        { n: '总胆红素 TBIL', v: '15.2', u: 'µmol/L', ref: '3.4 – 20.5' },
        { n: '白蛋白 ALB', v: '44.6', u: 'g/L', ref: '40 – 55' }
      ]
    },
    {
      id: 'r4', name: '家庭血压记录', memberId: 'mother', date: '2026-11-15', org: '家庭自测',
      count: 1, abnormal: 1, status: 'confirmed', note: '近 7 天 6 次均值。',
      indicators: [
        { n: '家庭血压均值', v: '142/86', u: 'mmHg', ref: '< 135/85' }
      ]
    },
    {
      id: 'r5', name: '空腹血糖', memberId: 'mother', date: '2026-11-12', org: '家庭自测',
      count: 1, abnormal: 1, status: 'confirmed', note: '空腹 8 小时以上。',
      indicators: [
        { n: '空腹血糖 FPG', v: '7.6', u: 'mmol/L', ref: '3.9 – 6.1' }
      ]
    },
    {
      id: 'r6', name: '糖化血红蛋白', memberId: 'mother', date: '2026-09-18', org: '市第一医院',
      count: 1, abnormal: 1, status: 'confirmed', note: '反映近 3 个月平均血糖。',
      indicators: [
        { n: '糖化血红蛋白 HbA1c', v: '7.1', u: '%', ref: '4.0 – 6.0' }
      ]
    },
    {
      id: 'r7', name: '肾功能三项', memberId: 'father', date: '2026-10-06', org: '市第一医院',
      count: 3, abnormal: 1, status: 'confirmed', note: '检查前有剧烈运动。',
      indicators: [
        { n: '血肌酐 CREA', v: '108', u: 'µmol/L', ref: '57 – 97' },
        { n: '尿素氮 BUN', v: '5.4', u: 'mmol/L', ref: '3.1 – 8.0' },
        { n: '尿酸 UA', v: '428', u: 'µmol/L', ref: '208 – 420' }
      ]
    },
    {
      id: 'r8', name: '肝功能复查', memberId: 'father', date: '2026-08-22', org: '社区卫生服务中心',
      count: 3, abnormal: 0, status: 'confirmed', note: '复查结果稳定。',
      indicators: [
        { n: '丙氨酸氨基转移酶 ALT', v: '31', u: 'U/L', ref: '9 – 50' },
        { n: '天门冬氨酸氨基转移酶 AST', v: '28', u: 'U/L', ref: '15 – 40' },
        { n: 'γ-谷氨酰转移酶 GGT', v: '38', u: 'U/L', ref: '10 – 60' }
      ]
    }
  ];

  var OCR_ROWS = [
    { n: '丙氨酸氨基转移酶 ALT', v: '62', u: 'U/L', ref: '9 – 50', conf: 81 },
    { n: '天门冬氨酸氨基转移酶 AST', v: '36', u: 'U/L', ref: '15 – 40', conf: 76 },
    { n: '总胆红素 TBIL', v: '15.2', u: 'µmol/L', ref: '3.4 – 20.5', conf: 94 },
    { n: '白蛋白 ALB', v: '44.6', u: 'g/L', ref: '40 – 55', conf: 96 }
  ];

  var ARTICLES = {
    lipid: {
      title: '血脂四项，先看懂低密度脂蛋白',
      meta: ['2026-10-30', '心内科科普组', '6 分钟阅读'],
      html: [
        '<p>血脂报告上通常有四项：总胆固醇、甘油三酯、高密度脂蛋白和低密度脂蛋白。前三项各有各的作用，但如果只挑一项先看，多数医生会建议看<strong>低密度脂蛋白胆固醇（LDL-C）</strong>。</p>',
        '<h2>它在血管里运什么</h2>',
        '<p>LDL-C 负责把胆固醇从肝脏运到身体各处。数量合适时，这是正常运输；数量长期偏高，多余的胆固醇更容易沉积在血管壁上，慢慢形成斑块。所以它常被叫作「坏胆固醇」，但更准确的说法是：它不是坏东西，只是不该长期过量。</p>',
        '<div class="callout"><strong>一次偏高和连续偏高不一样。</strong>熬夜、饮酒、近期感染都可能让单次结果波动。规则引擎更关注同一指标在 180 天内是否连续两次超出参考上限，并要求两次都来自已确认的报告。</div>',
        '<h2>报告上的三个数字</h2>',
        '<ul><li><strong>结果</strong>：本次实测值，例如 4.62 mmol/L。</li><li><strong>参考范围</strong>：检验机构给出的区间，通常写作 1.80 – 3.40。</li><li><strong>异常标记</strong>：向上的箭头表示高于上限，向下表示低于下限。</li></ul>',
        '<p>不同医院、不同检测方法的参考范围可能略有差别，比较趋势时最好使用同一家机构的结果。</p>',
        '<h2>什么时候需要尽快就医</h2>',
        '<p>如果 LDL-C 连续两次明显高于上限，或同时合并高血压、糖尿病、吸烟等情况，建议带齐最近两次报告到心内科或全科复核。是否需要用药由医生结合整体风险判断，不要自行购买降脂药。</p>',
        '<p class="tiny muted">本文用于帮助理解报告，不构成诊断或用药建议。具体方案请遵循医生意见。</p>'
      ].join('')
    },
    bp: {
      title: '家庭血压怎么测，数字才算数',
      meta: ['2026-10-26', '全科护理组', '4 分钟阅读'],
      html: [
        '<p>在家测血压最大的问题不是设备，而是姿势和时间不固定。同一台机器，坐姿不同、刚爬完楼就测，结果可能差出十几毫米汞柱。</p>',
        '<h2>四个固定</h2>',
        '<ul><li><strong>固定时间</strong>：起床后 1 小时内、睡前各一次。</li><li><strong>固定姿势</strong>：坐位，背靠椅背，双脚落地，上臂与心脏同高。</li><li><strong>固定手臂</strong>：每次都量同一侧，通常用非惯用手。</li><li><strong>固定静息</strong>：测量前安静坐 5 分钟，测量时不说话。</li></ul>',
        '<div class="callout"><strong>取两次平均。</strong>每次间隔 1 分钟测两遍，记录平均值。连续记录 7 天，比单次高低更有意义。</div>',
        '<h2>家庭血压的参考线</h2>',
        '<p>家庭自测的参考值通常低于诊室，常用标准是平均收缩压低于 135 mmHg、舒张压低于 85 mmHg。单次超过这条线不必紧张，先看一周均值。</p>',
        '<h2>什么时候别等</h2>',
        '<p>如果收缩压达到 180 mmHg 以上，或伴随胸痛、剧烈头痛、视物模糊、肢体无力，请立即就医或呼叫急救，不要继续在家观察。</p>',
        '<p class="tiny muted">本文用于帮助理解家庭测量，不构成诊断建议。</p>'
      ].join('')
    },
    liver: {
      title: '转氨酶偏高，不等于肝出了问题',
      meta: ['2026-10-18', '消化内科科普组', '5 分钟阅读'],
      html: [
        '<p>体检报告里最常见的「异常」之一，就是丙氨酸氨基转移酶（ALT）偏高。它确实存在于肝细胞里，但升高并不自动等于肝炎或肝硬化。</p>',
        '<h2>为什么会升高</h2>',
        '<p>肝细胞受到刺激或损伤时，ALT 会释放到血液中。常见原因包括饮酒、熬夜、剧烈运动、近期感染、部分药物和保健品，也包括脂肪肝、病毒性肝炎等疾病。</p>',
        '<div class="callout"><strong>轻度升高先复查。</strong>高于上限但不到两倍时，医生通常建议调整作息、避免饮酒，4 周左右复查一次，看是否回落。</div>',
        '<h2>复查前要准备什么</h2>',
        '<ul><li>复查前 3 天不饮酒，避免熬夜。</li><li>复查前 24 小时不做剧烈运动。</li><li>如正在服用药物或保健品，提前告诉医生，不要自行停药。</li><li>尽量在同一家机构复查，便于比较。</li></ul>',
        '<h2>什么情况要尽快就诊</h2>',
        '<p>ALT 超过上限两倍以上、伴随黄疸、乏力纳差、右上腹不适，或复查后仍持续升高，应尽快到消化内科或肝病科就诊。</p>',
        '<p class="tiny muted">本文用于帮助理解报告，不构成诊断建议。</p>'
      ].join('')
    },
    report: {
      title: '拿到报告先看哪三行',
      meta: ['2026-10-12', 'EggHealth编辑组', '3 分钟阅读'],
      html: [
        '<p>一张检验单信息很多，但真正决定「要不要紧张」的往往只有三行。</p>',
        '<h2>第一行：采样日期</h2>',
        '<p>趋势是按采样日期连线的，不是按上传日期。如果日期识别错了，整条曲线都会歪。拍照识别后第一次确认，值得花十秒核对日期。</p>',
        '<h2>第二行：参考范围</h2>',
        '<p>参考范围通常印在结果右侧或下方，不同机构、不同方法会有差别。看异常标记时，一定要对着这张单子自己的区间，而不是记忆里的数字。</p>',
        '<h2>第三行：异常标记</h2>',
        '<p>向上的箭头表示高于上限，向下表示低于下限。标记只是提示，不说明严重程度。EggHealth会把异常标记、历史结果和参考区间放在一起，再交给规则引擎判断。</p>',
        '<div class="callout"><strong>不确定时，先确认再归档。</strong>识别置信度低的行会停在「待确认」，不会进入趋势，也不会参与风险判定。</div>',
        '<p class="tiny muted">本文用于帮助理解报告结构，不构成诊断建议。</p>'
      ].join('')
    }
  };

  /* ------------------------------------------------------------------
     state
     ------------------------------------------------------------------ */
  var state = {
    route: 'overview',
    loggedIn: false,
    memberId: 'jiahe',
    repStatus: 'all',
    repQuery: '',
    repFreshId: null,
    ocrDone: false,
    ocrEditing: false,
    ocrRows: OCR_ROWS.map(function (r) { return Object.assign({}, r, { acked: r.conf >= 80 }); }),
    ocrRunning: false,
    trendMetric: 'ldl',
    trendRange: 6,
    chartPoints: [],
    knowledgeScroll: 0,
    adminTab: 'metrics',
    lastDialogTrigger: null
  };

  function member() {
    return members.filter(function (m) { return m.id === state.memberId; })[0] || members[0];
  }
  function memberById(id) {
    return members.filter(function (m) { return m.id === id; })[0];
  }
  function planStats(m) {
    var done = m.plan.filter(function (i) { return i.done; }).length;
    return { done: done, total: m.plan.length };
  }
  function riskCounts(m) {
    var c = { doctor: 0, revisit: 0, attention: 0, pending: 0 };
    m.risks.forEach(function (r) { c[r.level] += 1; });
    return c;
  }
  function sortedRisks(m) {
    return m.risks.slice().sort(function (a, b) { return LEVELS[a.level].order - LEVELS[b.level].order; });
  }
  function topRisk(m) {
    return sortedRisks(m)[0] || null;
  }
  function fmtDate(iso) {
    if (!iso) return '';
    var p = iso.split('-');
    return p[0] + '-' + p[1] + '-' + p[2];
  }
  function todayISO() {
    var d = new Date();
    var m2 = String(d.getMonth() + 1).padStart(2, '0');
    var d2 = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m2 + '-' + d2;
  }
  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }
  function refRange(ref) {
    var nums = String(ref).match(/\d+(?:\.\d+)?/g);
    if (!nums || nums.length < 2) return null;
    return [parseFloat(nums[0]), parseFloat(nums[1])];
  }
  function flagFor(value, ref) {
    var range = refRange(ref);
    var v = parseFloat(value);
    if (!range || isNaN(v)) return '';
    if (v > range[1]) return 'high';
    if (v < range[0]) return 'low';
    return '';
  }
  function icon(name) {
    return '<svg class="od-icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  }
  function avatarSvg(m) {
    var a = m.avatar;
    return '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">' +
      '<rect width="48" height="48" fill="' + a.bg + '"/>' +
      '<circle cx="24" cy="18.4" r="8.6" fill="' + a.skin + '"/>' +
      '<path d="M24 8c-5.4 0-9 3.6-9 8.4 0 2 .6 3.4 1.4 4.2 1.6-4 4.2-6.2 7.6-6.2s6 2.2 7.6 6.2c.8-.8 1.4-2.2 1.4-4.2C33 12.6 29.4 8 24 8Z" fill="' + a.hair + '"/>' +
      '<path d="M8.6 44c1.5-8 7.4-12.8 15.4-12.8S38 36 39.4 44Z" fill="' + a.shirt + '"/>' +
      '</svg>';
  }

  /* ------------------------------------------------------------------
     toast
     ------------------------------------------------------------------ */
  function toast(msg, kind) {
    var stack = $('#toast-stack');
    if (!stack) return;
    var el = document.createElement('div');
    el.className = 'toast' + (kind === 'error' ? ' toast--error' : '');
    el.innerHTML = icon(kind === 'error' ? 'alert' : 'check') + '<span></span>';
    el.querySelector('span').textContent = msg;
    stack.appendChild(el);
    window.setTimeout(function () {
      el.classList.add('is-out');
      window.setTimeout(function () { el.remove(); }, 200);
    }, 3200);
  }

  /* ------------------------------------------------------------------
     field errors
     ------------------------------------------------------------------ */
  function setError(inputId, msg) {
    var err = document.getElementById(inputId + '-err');
    var input = document.getElementById(inputId);
    if (err) {
      var span = err.querySelector('span');
      if (span) span.textContent = msg;
      else err.textContent = msg;
      err.hidden = false;
    }
    if (input) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', inputId + '-err');
    }
  }
  function clearError(inputId) {
    var err = document.getElementById(inputId + '-err');
    var input = document.getElementById(inputId);
    if (err) {
      err.hidden = true;
      var span = err.querySelector('span');
      if (span) span.textContent = '';
    }
    if (input) {
      input.removeAttribute('aria-invalid');
    }
  }
  function showSummary(el, items) {
    if (!el) return;
    if (!items.length) { el.hidden = true; el.innerHTML = ''; return; }
    el.innerHTML = '<strong>还有 ' + items.length + ' 处需要修改：</strong>' +
      items.map(function (it) {
        return '<a href="#' + it.id + '" data-jump="' + it.id + '">' + esc(it.msg) + '</a>';
      }).join('');
    el.hidden = false;
    $$('[data-jump]', el).forEach(function (a) {
      a.addEventListener('click', function (ev) {
        ev.preventDefault();
        var target = document.getElementById(a.getAttribute('data-jump'));
        if (target) target.focus();
      });
    });
  }

  /* ------------------------------------------------------------------
     dialogs
     ------------------------------------------------------------------ */
  function openDialog(dlg) {
    if (!dlg) return;
    state.lastDialogTrigger = document.activeElement;
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
  }
  function closeDialog(dlg) {
    if (!dlg || !dlg.open) return;
    if (reduce.matches) { dlg.close(); return; }
    dlg.classList.add('is-closing');
    window.setTimeout(function () {
      dlg.classList.remove('is-closing');
      if (dlg.open) dlg.close();
    }, 120);
  }

  $$('dialog').forEach(function (dlg) {
    dlg.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-close]')) { closeDialog(dlg); return; }
      var r = dlg.getBoundingClientRect();
      if (ev.target === dlg && (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)) {
        closeDialog(dlg);
      }
    });
    dlg.addEventListener('close', function () {
      dlg.classList.remove('is-closing');
      if (dlg.id === 'dlg-more') {
        var trigger = $('.tabbar button[data-action="open-more"]');
        if (trigger) trigger.focus();
      }
    });
  });

  /* ------------------------------------------------------------------
     router
     ------------------------------------------------------------------ */
  var ROUTE_META = {
    login: { title: '登录', crumb: '' },
    overview: { title: '概览', crumb: '家庭档案 / 概览', nav: 'overview' },
    reports: { title: '检查报告', crumb: '家庭档案 / 检查报告', nav: 'reports' },
    ocr: { title: '拍照识别', crumb: '家庭档案 / 拍照识别', nav: 'ocr' },
    trends: { title: '指标趋势', crumb: '家庭档案 / 指标趋势', nav: 'trends' },
    risk: { title: '风险提示', crumb: '家庭档案 / 风险提示', nav: 'risk' },
    plan: { title: '健康计划', crumb: '家庭档案 / 健康计划', nav: 'plan' },
    knowledge: { title: '科普', crumb: '家庭档案 / 科普', nav: 'knowledge' },
    article: { title: '科普文章', crumb: '家庭档案 / 科普 / 文章', nav: 'knowledge' },
    members: { title: '家庭成员', crumb: '家庭档案 / 家庭成员', nav: 'members' },
    admin: { title: '后台工作台', crumb: '管理 / 后台工作台', nav: 'admin' }
  };

  function go(route, options) {
    options = options || {};
    if (route === 'login') {
      state.loggedIn = false;
      var app = $('#app');
      var login = $('#login-screen');
      if (app) app.hidden = true;
      if (login) login.hidden = false;
      document.title = 'EggHealth EggHealth · 登录';
      try { history.replaceState(null, '', location.pathname); } catch (e) { /* sandbox may block */ }
      return;
    }
    if (!ROUTE_META[route] || route === 'login') route = 'overview';
    state.route = route;
    state.loggedIn = true;
    $('#app').hidden = false;
    $('#login-screen').hidden = true;

    var targetView = null;
    $$('[data-view]').forEach(function (view) {
      var on = view.getAttribute('data-view') === route;
      view.hidden = !on;
      if (on) targetView = view;
    });
    if (targetView) {
      targetView.removeAttribute('data-enter');
      if (!reduce.matches) {
        void targetView.offsetWidth;
        targetView.setAttribute('data-enter', 'paper');
      }
    }

    var meta = ROUTE_META[route];
    var pageTitle = $('#page-title');
    var crumb = $('#crumb');
    if (pageTitle) pageTitle.textContent = meta.title;
    if (crumb) crumb.textContent = meta.crumb;
    document.title = 'EggHealth EggHealth · ' + meta.title;

    $$('.rail-link[data-route], .tabbar button[data-route]').forEach(function (btn) {
      var active = btn.getAttribute('data-route') === meta.nav;
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    if (route === 'risk') renderRisk();
    if (route === 'plan') renderPlan();
    if (route === 'reports') renderReports();
    if (route === 'trends') renderTrend(true);
    if (route === 'members') renderMembers();
    if (route === 'overview') renderOverview();

    window.scrollTo({ top: 0, behavior: 'auto' });
    if (options.focus !== false) {
      var main = $('#main');
      if (main) main.focus({ preventScroll: true });
    }
    try { history.replaceState(null, '', '#' + route); } catch (e) { /* optional */ }
  }

  /* ------------------------------------------------------------------
     overview
     ------------------------------------------------------------------ */
  function renderOverview() {
    var m = member();
    var counts = riskCounts(m);
    var ps = planStats(m);
    var top = topRisk(m);
    var hour = new Date().getHours();
    var greet = hour < 11 ? '早上好' : hour < 18 ? '下午好' : '晚上好';

    $('#ov-greet').textContent = greet + '，' + m.name;
    if (counts.doctor > 0) {
      $('#ov-title').textContent = '今天有 ' + counts.doctor + ' 条需要就医的风险。';
    } else if (counts.revisit > 0) {
      $('#ov-title').textContent = counts.revisit + ' 项等待复查，没有需要马上就医的风险。';
    } else {
      $('#ov-title').textContent = '今天没有需要就医的风险。';
    }

    $('#kpi-records').textContent = m.stats.records;
    $('#kpi-records-foot').textContent = m.stats.recordsNote;
    var abnormalTotal = counts.doctor + counts.revisit + counts.attention;
    $('#kpi-abnormal').textContent = abnormalTotal;
    $('#kpi-abnormal-foot').textContent = counts.doctor + ' 项需就医，' + counts.revisit + ' 项需复查';
    $('#kpi-abnormal-card').classList.toggle('is-alert', counts.doctor > 0);
    $('#kpi-pending').textContent = counts.pending;
    $('#kpi-pending').parentNode.parentNode.querySelector('.kpi-foot').textContent =
      counts.pending > 0 ? '来自 1 份肝功能报告' : '没有待确认的识别结果';
    $('#kpi-plan').textContent = ps.done;
    $('#kpi-plan').parentNode.lastElementChild.textContent = ps.total ? ('共 ' + ps.total + ' 项') : '还没有计划';
    $('#kpi-plan').parentNode.querySelector('.unit').textContent = ' / ' + ps.total;
    $('#kpi-plan').parentNode.parentNode.querySelector('.kpi-foot').textContent =
      ps.total - ps.done > 0 ? ('还剩 ' + (ps.total - ps.done) + ' 项') : '全部完成';

    var railCount = $('#rail-risk-count');
    if (railCount) {
      railCount.textContent = counts.doctor;
      railCount.hidden = counts.doctor === 0;
      railCount.setAttribute('aria-label', counts.doctor + ' 条需要就医');
    }

    $('#chip-name').textContent = m.name;
    $('#chip-avatar').innerHTML = avatarSvg(m);

    renderNextList(m, counts, ps);
    renderMiniPlan(m);
    renderRecent(m);
  }

  function renderNextList(m, counts, ps) {
    var host = $('#next-list');
    if (!host) return;
    var steps = [];
    var top = topRisk(m);
    if (top && (top.level === 'doctor' || top.level === 'revisit')) {
      steps.push({
        t: '查看「' + top.title + '」的' + LEVELS[top.level].label + '依据',
        s: '',
        label: '去查看', route: 'risk'
      });
    }
    if (counts.pending > 0) {
      steps.push({
        t: '确认 ' + counts.pending + ' 条低置信度的识别结果',
        s: '',
        label: '去确认', route: 'ocr'
      });
    }
    steps.push({
      t: '记录今天的家庭血压',
      s: '早晚各一次，静息 5 分钟',
      label: '记一笔', action: 'quick-bp'
    });
    var open = ps.total - ps.done;
    steps.push({
      t: open > 0 ? '完成本周剩下的 ' + open + ' 项计划' : '本周计划已全部完成',
      s: '',
      label: '查看计划', route: 'plan', done: open === 0
    });

    host.innerHTML = steps.map(function (s, i) {
      var btn = s.route
        ? '<button class="btn btn--sm" type="button" data-route="' + s.route + '">' + s.label + '</button>'
        : '<button class="btn btn--sm" type="button" data-action="' + s.action + '">' + s.label + '</button>';
      return '<div class="next-item' + (s.done ? ' is-done' : '') + '">' +
        '<span class="next-num" aria-hidden="true">' + (i + 1) + '</span>' +
        '<span class="next-copy"><span class="t">' + esc(s.t) + '</span><span class="s">' + esc(s.s) + '</span></span>' +
        btn + '</div>';
    }).join('');
  }

  function renderMiniPlan(m) {
    var host = $('#mini-plan');
    if (!host) return;
    if (!m.plan.length) {
      host.innerHTML = '<p class="small muted">还没有健康计划。</p>';
      return;
    }
    host.innerHTML = m.plan.slice(0, 3).map(function (item) {
      return '<div class="mini-plan-row' + (item.done ? ' is-done' : '') + '">' +
        '<span class="mark" aria-hidden="true">' + (item.done ? icon('check') : '') + '</span>' +
        '<span>' + esc(item.t) + '</span></div>';
    }).join('');
  }

  function renderRecent(m) {
    var host = $('#recent-body');
    if (!host) return;
    var rows = reports
      .filter(function (r) { return r.memberId === m.id; })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; })
      .slice(0, 4);
    if (!rows.length) {
      host.innerHTML = '<tr><td colspan="5">' +
        '<div class="empty-state" style="margin:6px 0">' +
        '<p class="hand-line">还没有报告。</p>' +
        '<p class="next">拍一张检验单，或者手工录入，第一份档案就归档了。</p>' +
        '<button class="btn btn--sm" type="button" data-route="ocr">去拍照识别</button>' +
        '</div></td></tr>';
      return;
    }
    host.innerHTML = rows.map(function (r) {
      var badge = r.status === 'confirmed'
        ? '<span class="badge badge--ok"><span class="dot" aria-hidden="true"></span>已确认</span>'
        : '<span class="badge badge--attention"><span class="dot" aria-hidden="true"></span>待确认</span>';
      return '<tr>' +
        '<td data-label="报告">' + esc(r.name) + '</td>' +
        '<td data-label="成员">' + esc(memberById(r.memberId).name) + '</td>' +
        '<td data-label="采样日期" class="num">' + esc(r.date) + '</td>' +
        '<td data-label="指标" class="num">' + r.count + ' 项</td>' +
        '<td data-label="状态">' + badge + '</td>' +
        '</tr>';
    }).join('');
  }

  /* ------------------------------------------------------------------
     reports
     ------------------------------------------------------------------ */
  function renderReports() {
    var body = $('#report-body');
    var wrap = body ? body.closest('.table-wrap') : null;
    var empty = $('#report-empty');
    var summary = $('#rep-summary');
    if (!body) return;

    var q = state.repQuery.trim().toLowerCase();
    var list = reports.filter(function (r) {
      if (state.repStatus === 'confirmed' && r.status !== 'confirmed') return false;
      if (state.repStatus === 'pending' && r.status !== 'pending') return false;
      if (!q) return true;
      var m = memberById(r.memberId);
      var hay = [r.name, r.org, r.date, m ? m.name : ''].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });

    body.innerHTML = list.map(function (r) {
      var m = memberById(r.memberId);
      var status = r.status === 'confirmed'
        ? '<span class="badge badge--ok"><span class="dot" aria-hidden="true"></span>已确认</span>'
        : '<span class="badge badge--attention"><span class="dot" aria-hidden="true"></span>待确认</span>';
      return '<tr data-report="' + r.id + '"' + (state.repFreshId === r.id ? ' class="is-fresh"' : '') + '>' +
        '<td data-label="报告名称" class="report-name"><span class="name">' + esc(r.name) + '</span><span class="meta">' + esc(r.note) + '</span></td>' +
        '<td data-label="成员">' + esc(m ? m.name : '') + '</td>' +
        '<td data-label="采样日期" class="num">' + esc(r.date) + '</td>' +
        '<td data-label="机构">' + esc(r.org) + '</td>' +
        '<td data-label="指标数" class="num">' + r.count + '</td>' +
        '<td data-label="异常" class="num"><span class="count-anomaly' + (r.abnormal ? '' : ' is-zero') + '">' + r.abnormal + '</span></td>' +
        '<td data-label="状态">' + status + '</td>' +
        '<td data-label="操作"><button class="row-btn" type="button" data-open-report="' + r.id + '">查看</button></td>' +
        '</tr>';
    }).join('');

    if (summary) {
      summary.textContent = list.length === reports.length
        ? '共 ' + reports.length + ' 份报告'
        : '筛选出 ' + list.length + ' 份，共 ' + reports.length + ' 份';
    }

    if (wrap) wrap.hidden = list.length === 0;
    if (empty) {
      empty.hidden = list.length !== 0;
      if (!list.length) {
        empty.innerHTML = '<div class="empty-state" style="margin-top:8px">' +
          '<p class="hand-line">这张网里没有捞到报告。</p>' +
          '<p class="next">换个关键词，或者清掉状态筛选再看看。</p>' +
          '<button class="btn btn--sm" type="button" data-action="reset-filters">清除筛选</button>' +
          '</div>';
      }
    }
    state.repFreshId = null;
  }

  function openReportDetail(id) {
    var r = reports.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    var m = memberById(r.memberId);
    $('#detail-title').textContent = r.name;
    $('#detail-sub').textContent = (m ? m.name : '') + ' · ' + r.date;
    var rows = r.indicators.map(function (ind) {
      var flag = flagFor(ind.v, ind.ref);
      var cls = flag ? ' is-high' : '';
      return '<tr>' +
        '<td data-label="指标" class="ind-name">' + esc(ind.n) + (ind.lowConf ? ' <span class="badge badge--attention" style="margin-left:4px">需确认</span>' : '') + '</td>' +
        '<td data-label="结果" class="ind-value' + cls + '">' + esc(ind.v) + (flag === 'low' ? ' ↓' : '') + '</td>' +
        '<td data-label="单位">' + esc(ind.u) + '</td>' +
        '<td data-label="参考范围" class="ind-ref">' + esc(ind.ref) + '</td>' +
        '</tr>';
    }).join('');

    var statusBadge = r.status === 'confirmed'
      ? '<span class="badge badge--ok"><span class="dot" aria-hidden="true"></span>已确认</span>'
      : '<span class="badge badge--attention"><span class="dot" aria-hidden="true"></span>待确认</span>';

    $('#detail-body').innerHTML =
      '<div class="detail-meta">' +
      '<div class="meta-item"><span class="k">成员</span><span class="v">' + esc(m ? m.name : '') + '</span></div>' +
      '<div class="meta-item"><span class="k">采样日期</span><span class="v num">' + esc(r.date) + '</span></div>' +
      '<div class="meta-item"><span class="k">检验机构</span><span class="v">' + esc(r.org) + '</span></div>' +
      '<div class="meta-item"><span class="k">状态</span><span class="v">' + statusBadge + '</span></div>' +
      '</div>' +
      (r.status === 'pending'
        ? '<div class="detail-flag" style="margin-top:16px">' + icon('alert') +
          '<div><strong>这份报告有低置信度的识别行。</strong><p>确认前不会写入趋势，也不参与风险判定。</p>' +
          '<button class="btn btn--sm" type="button" style="margin-top:8px" data-action="goto-ocr">去核对</button></div></div>'
        : '') +
      '<h3 style="margin-top:20px;font-size:16px">指标明细</h3>' +
      '<p class="small muted" style="margin-bottom:8px">' + esc(r.note || '') + '</p>' +
      '<div class="table-wrap"><table class="table"><caption class="visually-hidden">' + esc(r.name) + '指标明细</caption>' +
      '<thead><tr><th scope="col">指标</th><th scope="col">结果</th><th scope="col">单位</th><th scope="col">参考范围</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>' +
      '<p class="tiny muted" style="margin-top:12px">异常标记仅作提示，具体判断请以医生意见为准。</p>';

    openDialog($('#dlg-detail'));
  }

  /* ------------------------------------------------------------------
     report form
     ------------------------------------------------------------------ */
  var rowSeq = 0;
  function addIndicatorRow(values) {
    var host = $('#ind-rows');
    if (!host) return;
    rowSeq += 1;
    var id = 'ind-' + rowSeq;
    var wrap = document.createElement('div');
    wrap.className = 'ind-row';
    wrap.setAttribute('data-ind-row', '');
    wrap.innerHTML =
      '<div class="field"><label for="' + id + '-n">指标名称<span class="req" aria-hidden="true">*</span></label>' +
      '<input class="input" id="' + id + '-n" data-k="name" type="text" placeholder="例如：低密度脂蛋白" value="' + esc(values && values.n || '') + '"></div>' +
      '<div class="field"><label for="' + id + '-v">结果<span class="req" aria-hidden="true">*</span></label>' +
      '<input class="input" id="' + id + '-v" data-k="value" type="text" inputmode="decimal" placeholder="4.62" value="' + esc(values && values.v || '') + '"></div>' +
      '<div class="field"><label for="' + id + '-u">单位</label>' +
      '<input class="input" id="' + id + '-u" data-k="unit" type="text" placeholder="mmol/L" value="' + esc(values && values.u || '') + '"></div>' +
      '<div class="field"><label for="' + id + '-r">参考范围</label>' +
      '<input class="input" id="' + id + '-r" data-k="ref" type="text" placeholder="1.8 – 3.4" value="' + esc(values && values.ref || '') + '"></div>' +
      '<button class="row-del" type="button" data-del-row aria-label="删除这一行">' + icon('trash') + '</button>';
    host.appendChild(wrap);
  }

  function clearReportForm() {
    var form = $('#report-form');
    if (!form) return;
    form.reset();
    rowSeq = 0;
    var host = $('#ind-rows');
    if (host) host.innerHTML = '';
    ['rep-name', 'rep-date', 'rep-org', 'rep-member'].forEach(clearError);
    var err = $('#ind-err');
    if (err) { err.hidden = true; err.querySelector('span').textContent = ''; }
    showSummary($('#report-errors'), []);
    $('#rep-date').value = todayISO();
    var sel = $('#rep-member');
    if (sel) sel.value = state.memberId;
    addIndicatorRow();
    addIndicatorRow();
    addIndicatorRow();
  }

  function openReportForm() {
    clearReportForm();
    openDialog($('#dlg-report'));
    window.setTimeout(function () {
      var name = $('#rep-name');
      if (name) name.focus();
    }, 30);
  }

  function validateReportForm() {
    var items = [];
    var name = $('#rep-name');
    var date = $('#rep-date');
    var org = $('#rep-org');
    var mem = $('#rep-member');

    ['rep-name', 'rep-date', 'rep-org'].forEach(clearError);
    if (!name.value.trim()) {
      setError('rep-name', '请填写报告名称，例如「血脂四项」。');
      items.push({ id: 'rep-name', msg: '缺少报告名称' });
    }
    if (!date.value) {
      setError('rep-date', '请选择采样日期。');
      items.push({ id: 'rep-date', msg: '缺少采样日期' });
    } else if (date.value > todayISO()) {
      setError('rep-date', '采样日期不能晚于今天。');
      items.push({ id: 'rep-date', msg: '采样日期晚于今天' });
    }
    if (!org.value.trim()) {
      setError('rep-org', '请填写检验机构。');
      items.push({ id: 'rep-org', msg: '缺少检验机构' });
    }
    if (!mem.value) {
      setError('rep-member', '请选择成员。');
      items.push({ id: 'rep-member', msg: '未选择成员' });
    }

    var rows = $$('#ind-rows .ind-row');
    var collected = [];
    rows.forEach(function (row, i) {
      var n = row.querySelector('[data-k="name"]').value.trim();
      var v = row.querySelector('[data-k="value"]').value.trim();
      var u = row.querySelector('[data-k="unit"]').value.trim();
      var ref = row.querySelector('[data-k="ref"]').value.trim();
      if (!n && !v && !u && !ref) return;
      if (!n) items.push({ id: row.querySelector('[data-k="name"]').id, msg: '第 ' + (i + 1) + ' 行缺少指标名称' });
      else if (!v) items.push({ id: row.querySelector('[data-k="value"]').id, msg: '第 ' + (i + 1) + ' 行缺少结果' });
      else if (isNaN(parseFloat(v))) items.push({ id: row.querySelector('[data-k="value"]').id, msg: '第 ' + (i + 1) + ' 行的结果应为数字' });
      else collected.push({ n: n, v: v, u: u || '—', ref: ref || '—' });
    });

    var indErr = $('#ind-err');
    if (!collected.length) {
      if (indErr) { indErr.hidden = false; indErr.querySelector('span').textContent = '至少填写一行完整的指标（名称与结果）。'; }
      items.push({ id: 'ind-rows', msg: '至少需要一行指标' });
    } else if (indErr) {
      indErr.hidden = true;
    }

    showSummary($('#report-errors'), items);
    if (items.length) {
      var first = document.getElementById(items[0].id);
      if (first && typeof first.focus === 'function') first.focus();
      return null;
    }
    return {
      name: name.value.trim(),
      date: date.value,
      org: org.value.trim(),
      memberId: mem.value,
      indicators: collected
    };
  }

  function saveReport() {
    var data = validateReportForm();
    if (!data) return;
    var abnormal = data.indicators.filter(function (ind) {
      var f = flagFor(ind.v, ind.ref);
      return f !== '';
    }).length;
    var id = 'r' + Date.now();
    reports.unshift({
      id: id, name: data.name, memberId: data.memberId, date: data.date, org: data.org,
      count: data.indicators.length, abnormal: abnormal, status: 'confirmed',
      note: '手工录入 · ' + data.indicators.length + ' 项指标', indicators: data.indicators
    });
    var owner = memberById(data.memberId);
    if (owner) owner.stats.records += data.indicators.length;
    state.repFreshId = id;
    state.repStatus = 'all';
    state.repQuery = '';
    var search = $('#rep-search');
    if (search) search.value = '';
    $$('.toolbar .chip[data-status]').forEach(function (chip) {
      chip.setAttribute('aria-pressed', String(chip.getAttribute('data-status') === 'all'));
    });
    closeDialog($('#dlg-report'));
    go('reports', { focus: false });
    toast('报告已保存，' + data.indicators.length + ' 项指标已进入档案');
    window.setTimeout(function () {
      var btn = document.querySelector('[data-open-report="' + id + '"]');
      if (btn) btn.focus();
      else {
        var main = $('#main');
        if (main) main.focus();
      }
    }, 50);
  }

  /* ------------------------------------------------------------------
     OCR
     ------------------------------------------------------------------ */
  function renderOcr() {
    var body = $('#ocr-body');
    if (!body) return;
    body.innerHTML = state.ocrRows.map(function (row, i) {
      var low = row.conf < 80;
      var flag = flagFor(row.v, row.ref);
      var valueCell = state.ocrEditing
        ? '<input class="input" style="min-height:34px;font-size:13px" data-ocr-input="' + i + '" value="' + esc(row.v) + '" inputmode="decimal" aria-label="' + esc(row.n) + '结果">'
        : '<span class="ind-value' + (flag === 'high' ? ' is-high' : '') + '">' + esc(row.v) + '</span>';
      var confCell = low
        ? '<span class="conf-mark">' + icon('alert') + '需确认</span>'
        : '<span class="tiny muted num">' + row.conf + '%</span>';
      var ackCell = low
        ? (row.acked
          ? '<button class="chip" type="button" aria-pressed="true" data-ack="' + i + '">已核对</button>'
          : '<button class="chip" type="button" aria-pressed="false" data-ack="' + i + '">核对无误</button>')
        : '';
      return '<tr>' +
        '<td data-label="指标">' + esc(row.n) + '</td>' +
        '<td data-label="结果">' + valueCell + '</td>' +
        '<td data-label="单位">' + esc(row.u) + '</td>' +
        '<td data-label="参考范围" class="tiny">' + esc(row.ref) + '</td>' +
        '<td data-label="置信度">' + confCell + ' ' + ackCell + '</td>' +
        '</tr>';
    }).join('');

    var unacked = state.ocrRows.filter(function (r) { return r.conf < 80 && !r.acked; }).length;
    var confirm = $('#ocr-confirm');
    if (confirm) {
      confirm.disabled = unacked > 0;
      confirm.textContent = unacked > 0 ? '还有 ' + unacked + ' 行待核对' : '确认并保存';
    }
    var note = $('#ocr-confirm-note');
    if (note) {
      note.textContent = unacked > 0
        ? '标识「需确认」的行必须逐行核对，确认后才可保存。'
        : '全部行已核对，保存后会写入档案并重新计算风险。';
    }
    var editBtn = $('[data-action="edit-ocr"]');
    if (editBtn) editBtn.textContent = state.ocrEditing ? '完成修改' : '逐行修改';
  }

  function startOcr() {
    if (state.ocrRunning) return;
    state.ocrRunning = true;
    var btn = $('#ocr-start');
    if (btn) { btn.disabled = true; btn.textContent = '识别中…'; }
    var name = $('#ocr-file-name');
    if (name) { name.hidden = false; name.textContent = '已选择：肝功能_20261028.jpg · 2.1MB'; }
    var progress = $('#ocr-progress');
    if (progress) progress.hidden = false;
    var fill = $('#pencil-fill');
    var tip = $('#pencil-tip');
    var status = $('#ocr-status-text');
    var pct = 0;

    var tick = function () {
      pct = Math.min(100, pct + (pct < 60 ? 11 : 6));
      if (fill) fill.style.width = pct + '%';
      if (tip) tip.style.left = pct + '%';
      if (status) status.textContent = pct < 58 ? '正在识别文字…' : pct < 92 ? '正在对齐指标行…' : '正在生成结果…';
      if (pct < 100) {
        window.setTimeout(tick, 70);
        return;
      }
      state.ocrRunning = false;
      state.ocrDone = true;
      state.ocrRows = OCR_ROWS.map(function (r) { return Object.assign({}, r, { acked: r.conf >= 80 }); });
      state.ocrEditing = false;
      if (progress) progress.hidden = true;
      if (fill) fill.style.width = '0%';
      if (tip) tip.style.left = '0%';
      if (btn) { btn.disabled = false; btn.textContent = '重新选择照片'; }
      var card = $('#ocr-result-card');
      if (card) card.hidden = false;
      renderOcr();
      toast('识别完成，2 行置信度偏低，需要核对');
    };
    window.setTimeout(tick, 120);
  }

  function confirmOcr() {
    var unacked = state.ocrRows.filter(function (r) { return r.conf < 80 && !r.acked; });
    if (unacked.length) {
      toast('还有 ' + unacked.length + ' 行没有核对', 'error');
      return;
    }
    var report = reports.filter(function (r) { return r.id === 'r3'; })[0];
    if (report) {
      report.status = 'confirmed';
      report.abnormal = state.ocrRows.filter(function (r) { return flagFor(r.v, r.ref) !== ''; }).length;
      report.note = 'OCR 识别 · 已人工核对 ' + state.ocrRows.length + ' 项';
      report.indicators = state.ocrRows.map(function (r) {
        return { n: r.n, v: r.v, u: r.u, ref: r.ref, lowConf: false };
      });
    }
    member().risks = member().risks.filter(function (r) { return r.id !== 'rk-jh-ocr'; });
    state.repFreshId = 'r3';
    renderRisk();
    renderOverview();
    var btn = $('#ocr-confirm');
    if (btn) { btn.disabled = true; btn.textContent = '已保存'; }
    var note = $('#ocr-confirm-note');
    if (note) note.innerHTML = '已归档到报告列表。 <button class="btn btn--sm" type="button" data-route="reports" style="margin-left:6px">查看报告</button>';
    toast('已确认 ' + state.ocrRows.length + ' 项指标，肝功能报告已归档');
  }

  /* ------------------------------------------------------------------
     trends
     ------------------------------------------------------------------ */
  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#5e594f';
  }
  function svgEl(name, attrs) {
    var el = document.createElementNS(SVG_NS, name);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    return el;
  }

  function renderTrend(first) {
    var m = member();
    var metric = METRICS[state.trendMetric];
    var series = (TRENDS[m.id] || TRENDS.jiahe)[state.trendMetric];
    var all = series.map(function (v, i) { return { d: DATES[i], v: v }; });
    var pts = all.slice(-state.trendRange);

    var sub = $('#view-trends .page-head .sub');
    if (sub) sub.textContent = m.name + ' 的档案 · 按采样日期连线，参考区间画成纸胶带。';
    var meta = $('#trend-meta');
    if (meta) {
      meta.textContent = pts.length + ' 次采样 · 参考 ' + metric.refMin + ' – ' + metric.refMax + ' ' + metric.unit;
    }

    var chart = $('#trend-chart');
    if (!chart) return;
    var W = 760, H = 320, L = 56, R = 26, T = 30, B = 44;
    chart.innerHTML = '';

    var vals = pts.map(function (p) { return p.v; });
    var lo = Math.min.apply(null, vals.concat([metric.refMin]));
    var hi = Math.max.apply(null, vals.concat([metric.refMax]));
    var span = hi - lo || 1;
    var domainMin = lo - span * 0.18;
    var domainMax = hi + span * 0.18;
    var step = (domainMax - domainMin) / 4;

    var innerW = W - L - R;
    var innerH = H - T - B;
    var x = function (i) { return L + (pts.length === 1 ? innerW / 2 : (i * innerW) / (pts.length - 1)); };
    var y = function (v) { return T + innerH - ((v - domainMin) / (domainMax - domainMin)) * innerH; };

    var ink2 = cssVar('--ink-2');
    var ink3 = cssVar('--ink-3');
    var grid = cssVar('--chart-grid');

    // grid + y labels
    for (var g = 0; g < 5; g += 1) {
      var val = domainMin + step * g;
      var yy = y(val);
      chart.appendChild(svgEl('line', {
        x1: L, y1: yy.toFixed(1), x2: W - R, y2: yy.toFixed(1),
        stroke: grid, 'stroke-width': 1
      }));
      var label = svgEl('text', {
        x: L - 10, y: (yy + 4).toFixed(1), 'text-anchor': 'end',
        'font-size': 11, fill: ink2
      });
      label.textContent = val.toFixed(metric.dec === 0 ? 0 : 1);
      chart.appendChild(label);
    }

    // reference band
    var bandTop = y(Math.min(metric.refMax, domainMax));
    var bandBottom = y(Math.max(metric.refMin, domainMin));
    chart.appendChild(svgEl('rect', {
      x: L, y: bandTop.toFixed(1), width: innerW, height: Math.max(0, bandBottom - bandTop).toFixed(1),
      fill: cssVar('--chart-band')
    }));
    chart.appendChild(svgEl('line', { x1: L, y1: bandTop.toFixed(1), x2: W - R, y2: bandTop.toFixed(1), stroke: cssVar('--chart-band-edge'), 'stroke-width': 1, 'stroke-dasharray': '4 4' }));
    chart.appendChild(svgEl('line', { x1: L, y1: bandBottom.toFixed(1), x2: W - R, y2: bandBottom.toFixed(1), stroke: cssVar('--chart-band-edge'), 'stroke-width': 1, 'stroke-dasharray': '4 4' }));

    // unit label
    var unit = svgEl('text', { x: L, y: T - 12, 'font-size': 11, fill: ink2 });
    unit.textContent = metric.unit;
    chart.appendChild(unit);

    // x labels
    var maxLabels = 6;
    var stepIdx = Math.max(1, Math.ceil(pts.length / maxLabels));
    pts.forEach(function (p, i) {
      if (i % stepIdx !== 0 && i !== pts.length - 1) return;
      var t = svgEl('text', {
        x: x(i).toFixed(1), y: H - B + 22, 'text-anchor': 'middle',
        'font-size': 10.5, fill: ink3
      });
      t.textContent = p.d.slice(5).replace('-', '/');
      chart.appendChild(t);
    });

    // line
    var d = pts.map(function (p, i) { return (i === 0 ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1); }).join(' ');
    var path = svgEl('path', {
      d: d, fill: 'none', stroke: cssVar('--chart-line'), 'stroke-width': 2,
      'stroke-linejoin': 'round', 'stroke-linecap': 'round'
    });
    path.setAttribute('class', 'trend-path');
    chart.appendChild(path);

    // points + anomalies
    state.chartPoints = [];
    pts.forEach(function (p, i) {
      var px = x(i), py = y(p.v);
      var anomaly = p.v > metric.refMax || p.v < metric.refMin;
      chart.appendChild(svgEl('circle', {
        cx: px.toFixed(1), cy: py.toFixed(1), r: anomaly ? 4.6 : 3.4,
        fill: anomaly ? cssVar('--paper-raised') : cssVar('--chart-line'),
        stroke: anomaly ? cssVar('--ink') : cssVar('--chart-line'), 'stroke-width': anomaly ? 1.6 : 1.4
      }));
      if (anomaly) {
        var nearEdge = px > W - R - 30;
        var tag = svgEl('text', {
          x: (nearEdge ? px + 6 : px).toFixed(1), y: (py - 13).toFixed(1),
          'text-anchor': nearEdge ? 'end' : 'middle',
          'font-size': 11, fill: cssVar('--ink')
        });
        tag.textContent = p.v.toFixed(metric.dec) + (p.v > metric.refMax ? ' 偏高' : ' 偏低');
        chart.appendChild(tag);
      }
      state.chartPoints.push({ x: px, y: py, date: p.d, value: p.v, anomaly: anomaly });
    });

    var last = pts[pts.length - 1];
    var min = Math.min.apply(null, vals);
    var max = Math.max.apply(null, vals);
    var desc = $('#chart-desc');
    if (desc) {
      desc.textContent = metric.name + '，近 ' + pts.length + ' 次采样，最低 ' + min.toFixed(metric.dec) +
        '，最高 ' + max.toFixed(metric.dec) + '，最近一次 ' + last.v.toFixed(metric.dec) + ' ' + metric.unit +
        '。参考区间 ' + metric.refMin + ' 到 ' + metric.refMax + '。';
    }

    // draw animation
    if (!reduce.matches && typeof path.getTotalLength === 'function') {
      var len = path.getTotalLength();
      path.style.strokeDasharray = len + ' ' + len;
      path.style.strokeDashoffset = String(len);
      window.setTimeout(function () {
        path.style.transition = 'stroke-dashoffset 420ms cubic-bezier(0.2, 0, 0, 1)';
        path.style.strokeDashoffset = '0';
      }, 20);
    }

    renderTrendTable(pts, metric);
    var tip = $('#chart-tip');
    if (tip) tip.hidden = true;
  }

  function renderTrendTable(pts, metric) {
    var body = $('#trend-table-body');
    if (!body) return;
    body.innerHTML = pts.slice().reverse().map(function (p) {
      var tag = p.v > metric.refMax ? '偏高' : p.v < metric.refMin ? '偏低' : '正常';
      var badge = tag === '正常'
        ? '<span class="badge badge--ok"><span class="dot" aria-hidden="true"></span>正常</span>'
        : '<span class="badge badge--attention"><span class="dot" aria-hidden="true"></span>' + tag + '</span>';
      return '<tr><td data-label="采样日期" class="num">' + p.d + '</td>' +
        '<td data-label="结果" class="num">' + p.v.toFixed(metric.dec) + '</td>' +
        '<td data-label="单位">' + metric.unit + '</td>' +
        '<td data-label="判断">' + badge + '</td></tr>';
    }).join('');
  }

  function bindChartTip() {
    var wrap = $('#chart-wrap');
    var tip = $('#chart-tip');
    if (!wrap || !tip) return;
    wrap.addEventListener('pointermove', function (ev) {
      if (!state.chartPoints.length) return;
      var rect = wrap.getBoundingClientRect();
      var fx = ((ev.clientX - rect.left) / rect.width) * 760;
      var best = state.chartPoints[0];
      state.chartPoints.forEach(function (p) {
        if (Math.abs(p.x - fx) < Math.abs(best.x - fx)) best = p;
      });
      var px = (best.x / 760) * rect.width;
      var py = (best.y / 320) * rect.height;
      tip.style.left = px + 'px';
      tip.style.top = py + 'px';
      tip.hidden = false;
      var metric = METRICS[state.trendMetric];
      tip.innerHTML = '<span class="tip-date">' + best.date + '</span>' +
        '<span class="tip-val">' + best.value.toFixed(metric.dec) + ' <span class="tiny">' + metric.unit + '</span></span>' +
        (best.anomaly ? '<span class="tip-tag">超出参考区间</span>' : '<span class="tiny muted">在参考区间内</span>');
    });
    wrap.addEventListener('pointerleave', function () { tip.hidden = true; });
  }

  /* ------------------------------------------------------------------
     risk
     ------------------------------------------------------------------ */
  function renderRisk() {
    var m = member();
    var counts = riskCounts(m);
    var summary = $('#risk-summary');
    if (!summary) return;
    summary.innerHTML = [
      ['doctor', '建议就医', counts.doctor],
      ['revisit', '建议复查', counts.revisit],
      ['attention', '持续关注', counts.attention],
      ['pending', '待确认', counts.pending]
    ].map(function (row, i) {
      return (i ? '<span class="sep" aria-hidden="true">·</span>' : '') +
        '<span class="item' + (row[0] === 'doctor' ? ' is-doctor' : '') + '">' +
        '<strong>' + row[2] + '</strong><span>' + row[1] + '</span></span>';
    }).join('');

    var banner = $('#risk-banner');
    if (banner) {
      banner.hidden = counts.pending === 0;
      if (counts.pending > 0) {
        banner.innerHTML = icon('alert') + '<span><strong>有 ' + counts.pending + ' 条识别结果未被确认。</strong>请先核对。</span>';
      }
    }

    var host = $('#risk-groups');
    var order = ['doctor', 'revisit', 'attention', 'pending'];
    var emptyText = {
      doctor: '暂无需要就医的条目。',
      revisit: '暂时没有待复查的指标。',
      attention: '没有新的持续关注项。',
      pending: '所有识别结果都已确认。'
    };

    host.innerHTML = order.map(function (level) {
      var items = m.risks.filter(function (r) { return r.level === level; });
      var head = '<div class="risk-group-head">' +
        '<span class="basis-code" style="background:transparent;border:0;padding:0;font-family:inherit;font-size:15px;font-weight:600">' +
        '<span class="badge ' + LEVELS[level].badge + '" style="margin-right:6px">' + LEVELS[level].label + '</span>' + '</span>' +
        (level === 'pending' ? '<span class="folio" style="font-weight:400;color:var(--ink-2);font-size:12px">等待人工核对</span>' : '') +
        '<span class="rule-line" aria-hidden="true"></span>' +
        '<span class="count">' + items.length + ' 项</span></div>';
      var body = items.length
        ? items.map(function (r) {
          return '<article class="risk-item risk-line risk-line--' + LEVELS[level].tone + '">' +
            '<div class="risk-item-head">' +
            '<span class="title">' + esc(r.title) + '</span>' +
            '<span class="badge ' + LEVELS[level].badge + (LEVELS[level].badge ? '' : '') + '">' +
            (LEVELS[level].badge ? '<span class="dot" aria-hidden="true"></span>' : '') + LEVELS[level].short + '</span>' +
            '</div>' +
            '<p class="reading"><strong class="num">' + esc(r.value) + '</strong> · ' + esc(r.note) + '</p>' +
            '<button class="basis-link" type="button" data-risk="' + r.id + '">查看判定依据' + icon('chevron') + '</button>' +
            '</article>';
        }).join('')
        : '<p class="risk-group-empty">' + emptyText[level] + '</p>';
      return '<section class="risk-group risk-group--' + level + (items.length ? '' : ' risk-group--empty') + '" aria-label="' + LEVELS[level].label + '">' +
        head + '<div class="risk-group-body">' + body + '</div></section>';
    }).join('');
  }

  function openRiskBasis(id) {
    var m = member();
    var risk = m.risks.filter(function (r) { return r.id === id; })[0];
    if (!risk) return;
    var level = LEVELS[risk.level];
    $('#risk-dlg-title').textContent = risk.title;
    $('#risk-dlg-sub').textContent = m.name + ' · ' + level.label;

    var facts = risk.rule.facts.map(function (f) {
      return '<li><span class="k">' + esc(f[0]) + '</span><span class="v">' + esc(f[1]) + '</span></li>';
    }).join('');

    var confidence = risk.rule.confidence;
    $('#risk-dlg-body').innerHTML =
      '<div class="basis-block">' +
      '<div class="od-row" style="flex-wrap:wrap"><span class="basis-code">' + esc(risk.rule.code) + '</span>' +
      '<span class="badge">版本 v' + esc(risk.rule.version) + '</span>' +
      '<span class="badge ' + level.badge + '">' + level.label + '</span></div>' +
      '<p class="reading" style="margin-top:8px"><strong class="num" style="font-size:20px">' + esc(risk.value) + '</strong></p>' +
      '<p class="small muted">' + esc(risk.note) + '</p>' +
      '</div>' +
      '<div class="basis-block"><h3>命中事实</h3><ul class="basis-list">' + facts + '</ul></div>' +
      '<div class="basis-block"><h3>来源</h3><ul class="basis-list">' +
      '<li><span class="k">数据来源</span><span class="v">' + esc(risk.rule.source) + '</span></li>' +
      '<li><span class="k">采样日期</span><span class="v num">' + esc(risk.rule.date) + '</span></li>' +
      '<li><span class="k">规则版本</span><span class="v">' + esc(risk.rule.code) + ' v' + esc(risk.rule.version) + '</span></li>' +
      '</ul></div>' +
      '<div class="basis-block"><h3>置信度</h3>' +
      '<div class="confidence-row"><div class="confidence-track' + (confidence < 85 ? ' is-low' : '') + '"><span style="width:' + confidence + '%"></span></div>' +
      '<span class="confidence-value num">' + confidence + '%</span></div>' +
      '<p class="tiny muted" style="margin-top:8px">' + (confidence < 85
        ? '置信度偏低，结论只作提醒；请结合原始报告与医生意见。'
        : '数据来自已确认的报告与人工核对记录。') + '</p></div>' +
      '<div class="basis-block"><h3>建议下一步</h3><p>' + esc(risk.rule.advice) + '</p>' +
      '<p class="tiny muted" style="margin-top:6px">该建议来自规则库文案，不构成诊断或用药建议。</p></div>';

    openDialog($('#dlg-risk'));
  }

  /* ------------------------------------------------------------------
     plan
     ------------------------------------------------------------------ */
  function renderPlan(focusIndex) {
    var m = member();
    var ps = planStats(m);
    var board = $('#plan-board');
    if (!board) return;
    if (!m.plan.length) {
      board.innerHTML = '<div class="empty-state">' +
        '<p class="hand-line">还没有计划。</p>' +
        '<p class="next">点「重新生成计划」，会按最近的指标给出可执行的小纸条。</p>' +
        '</div>';
    } else {
      board.innerHTML = m.plan.map(function (item, i) {
        return '<div class="plan-note' + (item.done ? ' is-done' : '') + '">' +
          '<span class="note-check">' +
          '<input type="checkbox" id="plan-item-' + i + '" data-plan="' + i + '"' + (item.done ? ' checked' : '') + '>' +
          '<span class="note-box" aria-hidden="true"><svg viewBox="0 0 24 24"><path class="tick" d="M4.6 12.6c2 1.6 3.6 3.4 5 5.2 3.2-4.8 6.8-9 11-12.2"/></svg></span>' +
          '</span>' +
          '<span class="note-body">' +
          '<label class="note-title" for="plan-item-' + i + '">' + esc(item.t) + '</label>' +
          '<span class="note-meta">' + esc(item.m) + '</span>' +
          '<span class="badge note-tag">' + esc(item.tag) + '</span>' +
          '</span></div>';
      }).join('');
    }

    var pct = ps.total ? Math.round((ps.done / ps.total) * 100) : 0;
    var label = $('#plan-progress-label');
    if (label) label.textContent = '已完成 ' + ps.done + ' / ' + ps.total + ' 项';
    var fill = $('#plan-fill');
    if (fill) fill.style.width = pct + '%';

    if (focusIndex != null) {
      var next = document.querySelector('[data-plan="' + focusIndex + '"]');
      if (next) next.focus();
    }
  }

  /* ------------------------------------------------------------------
     members
     ------------------------------------------------------------------ */
  function renderMembers() {
    var host = $('#member-grid');
    if (!host) return;
    host.innerHTML = members.map(function (m) {
      var counts = riskCounts(m);
      var ps = planStats(m);
      var active = m.id === state.memberId;
      return '<div class="member-card" data-active="' + active + '" data-member="' + m.id + '">' +
        '<div class="member-top">' +
        '<span class="paper-avatar" aria-hidden="true">' + avatarSvg(m) + '</span>' +
        '<span class="od-stack" style="--od-gap:1px">' +
        '<span class="member-name">' + esc(m.name) + '</span>' +
        '<span class="member-rel">' + esc(m.rel) + ' · ' + m.age + ' 岁</span>' +
        '</span></div>' +
        '<div class="member-facts">' +
        '<span><strong>' + m.stats.records + '</strong> 条记录</span>' +
        '<span><strong>' + (counts.doctor + counts.revisit + counts.attention) + '</strong> 项异常</span>' +
        '<span>计划 <strong>' + ps.done + '/' + ps.total + '</strong></span>' +
        '</div>' +
        '<div class="member-foot">' +
        '<button class="btn btn--sm' + (active ? '' : ' btn--primary') + '" type="button" data-switch-member="' + m.id + '"' + (active ? ' disabled' : '') + '>' +
        (active ? '当前档案' : '切换到 ' + esc(m.name)) + '</button>' +
        '<span class="member-role-note">' + (counts.doctor ? counts.doctor + ' 项需就医' : '暂无就医项') + '</span>' +
        '</div></div>';
    }).join('') +
      '<button class="member-add" type="button" data-action="add-member">' +
      icon('plus') + '<span>添加成员</span><span class="tiny">独立档案</span></button>';
  }

  function switchMember(id) {
    if (id === state.memberId) return;
    var m = memberById(id);
    if (!m) return;
    state.memberId = id;
    renderOverview();
    renderRisk();
    renderPlan();
    renderMembers();
    if (state.route === 'trends') renderTrend();
    toast('已切换到 ' + m.name + ' 的档案');
    $('#chip-name').textContent = m.name;
    $('#chip-avatar').innerHTML = avatarSvg(m);
  }

  /* ------------------------------------------------------------------
     articles
     ------------------------------------------------------------------ */
  function openArticle(key) {
    var a = ARTICLES[key];
    if (!a) return;
    state.knowledgeScroll = window.scrollY;
    var body = $('#article-body');
    body.innerHTML = '<h1 id="article-title">' + esc(a.title) + '</h1>' +
      '<div class="article-meta">' + a.meta.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>' +
      a.html;
    go('article', { focus: false });
    window.scrollTo({ top: 0, behavior: 'auto' });
    var main = $('#main');
    if (main) main.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------------
     login
     ------------------------------------------------------------------ */
  function validateLogin() {
    var phone = $('#login-phone');
    var pass = $('#login-pass');
    var items = [];
    clearError('login-phone');
    clearError('login-pass');
    if (!/^1\d{10}$/.test(phone.value.trim())) {
      setError('login-phone', '请输入 11 位手机号，以 1 开头。');
      items.push({ id: 'login-phone', msg: '手机号格式不正确' });
    }
    if (pass.value.length < 6) {
      setError('login-pass', '密码至少 6 位。');
      items.push({ id: 'login-pass', msg: '密码少于 6 位' });
    }
    if (items.length) {
      var first = document.getElementById(items[0].id);
      if (first) first.focus();
      return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------
     events
     ------------------------------------------------------------------ */
  document.addEventListener('click', function (ev) {
    var routeBtn = ev.target.closest('[data-route]');
    if (routeBtn) {
      var route = routeBtn.getAttribute('data-route');
      var dlg = routeBtn.closest('dialog');
      if (dlg && dlg.open) closeDialog(dlg);
      if (route === 'knowledge' && state.route === 'article') {
        go('knowledge');
        window.setTimeout(function () {
          window.scrollTo({ top: state.knowledgeScroll, behavior: 'auto' });
        }, 20);
        return;
      }
      go(route);
      return;
    }

    var actionBtn = ev.target.closest('[data-action]');
    if (actionBtn) {
      var action = actionBtn.getAttribute('data-action');
      if (action === 'quick-bp') { openBpDialog(); return; }
      if (action === 'new-report' || action === 'manual-entry') { openReportForm(); return; }
      if (action === 'add-member') { openMemberDialog(); return; }
      if (action === 'notify') {
        toast('2 条提醒：11 月 22 日前复查血脂，肝功能报告已归档');
        return;
      }
      if (action === 'logout') {
        go('login');
        var phone = $('#login-phone');
        if (phone) phone.focus();
        return;
      }
      if (action === 'save-server') {
        var url = $('#server-url');
        if (url && url.value.trim()) toast('已保存服务器地址，仅存于本机');
        else if (url) url.focus();
        return;
      }
      if (action === 'reset-filters') {
        state.repQuery = '';
        state.repStatus = 'all';
        var search = $('#rep-search');
        if (search) search.value = '';
        $$('.toolbar .chip[data-status]').forEach(function (chip) {
          chip.setAttribute('aria-pressed', String(chip.getAttribute('data-status') === 'all'));
        });
        renderReports();
        if (search) search.focus();
        return;
      }
      if (action === 'open-more') { openDialog($('#dlg-more')); return; }
      if (action === 'goto-ocr') { closeDialog($('#dlg-detail')); go('ocr'); return; }
      if (action === 'edit-ocr') {
        if (state.ocrEditing) {
          $$('[data-ocr-input]').forEach(function (input) {
            var i = parseInt(input.getAttribute('data-ocr-input'), 10);
            state.ocrRows[i].v = input.value.trim() || state.ocrRows[i].v;
            if (state.ocrRows[i].conf < 80) state.ocrRows[i].acked = true;
          });
        }
        state.ocrEditing = !state.ocrEditing;
        renderOcr();
        return;
      }
    }

    var openBtn = ev.target.closest('[data-open-report]');
    if (openBtn) { openReportDetail(openBtn.getAttribute('data-open-report')); return; }

    var reportRow = ev.target.closest('tr[data-report]');
    if (reportRow) { openReportDetail(reportRow.getAttribute('data-report')); return; }

    var riskBtn = ev.target.closest('[data-risk]');
    if (riskBtn) { openRiskBasis(riskBtn.getAttribute('data-risk')); return; }

    var switchBtn = ev.target.closest('[data-switch-member]');
    if (switchBtn) { switchMember(switchBtn.getAttribute('data-switch-member')); return; }

    var articleBtn = ev.target.closest('[data-article]');
    if (articleBtn) { openArticle(articleBtn.getAttribute('data-article')); return; }

    var ackBtn = ev.target.closest('[data-ack]');
    if (ackBtn) {
      var idx = parseInt(ackBtn.getAttribute('data-ack'), 10);
      state.ocrRows[idx].acked = !state.ocrRows[idx].acked;
      renderOcr();
      var again = document.querySelector('[data-ack="' + idx + '"]');
      if (again) again.focus();
      return;
    }

    var statusChip = ev.target.closest('.toolbar .chip[data-status]');
    if (statusChip) {
      state.repStatus = statusChip.getAttribute('data-status');
      $$('.toolbar .chip[data-status]').forEach(function (chip) {
        chip.setAttribute('aria-pressed', String(chip === statusChip));
      });
      renderReports();
      return;
    }

    var rangeChip = ev.target.closest('.seg .chip[data-range]');
    if (rangeChip) {
      state.trendRange = parseInt(rangeChip.getAttribute('data-range'), 10);
      $$('.seg .chip[data-range]').forEach(function (chip) {
        chip.setAttribute('aria-pressed', String(chip === rangeChip));
      });
      var wrap = $('#chart-wrap');
      if (wrap && !reduce.matches) {
        wrap.classList.add('is-dim');
        window.setTimeout(function () {
          wrap.classList.remove('is-dim');
          renderTrend();
        }, 160);
      } else {
        renderTrend();
      }
      return;
    }

    var adminTab = ev.target.closest('[data-admin-tab]');
    if (adminTab) {
      setAdminTab(adminTab.getAttribute('data-admin-tab'));
      return;
    }

    var delRow = ev.target.closest('[data-del-row]');
    if (delRow) {
      var row = delRow.closest('.ind-row');
      var rowsHost = $('#ind-rows');
      if (row && rowsHost) {
        var rows = $$('.ind-row', rowsHost);
        if (rows.length === 1) {
          rows[0].querySelectorAll('input').forEach(function (inp) { inp.value = ''; });
          rows[0].querySelector('[data-k="name"]').focus();
        } else {
          var nextFocus = row.nextElementSibling || row.previousElementSibling;
          row.remove();
          if (nextFocus) nextFocus.querySelector('input').focus();
        }
      }
      return;
    }
  });

  // report search
  var searchInput = $('#rep-search');
  if (searchInput) {
    searchInput.addEventListener('input', function () {
      state.repQuery = searchInput.value;
      renderReports();
    });
  }

  // report form add row
  var addRowBtn = $('#ind-add');
  if (addRowBtn) {
    addRowBtn.addEventListener('click', function () {
      if ($$('#ind-rows .ind-row').length >= 12) {
        toast('一张单子最多录入 12 行，更多请分次录入', 'error');
        return;
      }
      addIndicatorRow();
      var rows = $$('#ind-rows .ind-row');
      var last = rows[rows.length - 1];
      if (last) last.querySelector('input').focus();
    });
  }

  var reportForm = $('#report-form');
  if (reportForm) {
    reportForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      saveReport();
    });
    ['rep-name', 'rep-date', 'rep-org'].forEach(function (id) {
      var input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('blur', function () {
        if (id === 'rep-name' && !input.value.trim()) setError(id, '请填写报告名称。');
        else if (id === 'rep-date') {
          if (!input.value) setError(id, '请选择采样日期。');
          else if (input.value > todayISO()) setError(id, '采样日期不能晚于今天。');
          else clearError(id);
        } else if (id === 'rep-org' && !input.value.trim()) setError(id, '请填写检验机构。');
        else clearError(id);
      });
      input.addEventListener('input', function () { clearError(id); });
    });
  }

  // login
  var loginForm = $('#login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!validateLogin()) return;
      var btn = $('#login-submit');
      btn.disabled = true;
      btn.textContent = '登录中…';
      window.setTimeout(function () {
        btn.disabled = false;
        btn.textContent = '登录';
        go('overview');
        toast('欢迎回来，陈嘉禾');
      }, 520);
    });
    ['login-phone', 'login-pass'].forEach(function (id) {
      var input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('input', function () { clearError(id); });
      input.addEventListener('blur', function () {
        if (id === 'login-phone' && input.value && !/^1\d{10}$/.test(input.value.trim())) {
          setError(id, '请输入 11 位手机号，以 1 开头。');
        }
        if (id === 'login-pass' && input.value && input.value.length < 6) {
          setError(id, '密码至少 6 位。');
        }
      });
    });
  }

  // BP dialog
  function openBpDialog() {
    var form = $('#bp-form');
    if (!form) return;
    form.reset();
    ['bp-sys', 'bp-dia', 'bp-pulse'].forEach(clearError);
    showSummary($('#bp-errors'), []);
    var now = new Date();
    var local = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    var time = $('#bp-time');
    if (time) time.value = local;
    var sub = $('#bp-sub');
    if (sub) sub.textContent = member().name + ' · 坐位静息 5 分钟后测量，取两次平均值。';
    openDialog($('#dlg-bp'));
    window.setTimeout(function () {
      var sys = $('#bp-sys');
      if (sys) sys.focus();
    }, 30);
  }

  var bpForm = $('#bp-form');
  if (bpForm) {
    bpForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var sys = $('#bp-sys');
      var dia = $('#bp-dia');
      var pulse = $('#bp-pulse');
      var items = [];
      ['bp-sys', 'bp-dia', 'bp-pulse'].forEach(clearError);
      var s = parseFloat(sys.value);
      var d = parseFloat(dia.value);
      var p = pulse.value ? parseFloat(pulse.value) : null;
      if (isNaN(s) || s < 60 || s > 260) items.push({ id: 'bp-sys', msg: '收缩压需在 60–260 之间' });
      if (isNaN(d) || d < 40 || d > 160) items.push({ id: 'bp-dia', msg: '舒张压需在 40–160 之间' });
      if (p !== null && (isNaN(p) || p < 30 || p > 200)) items.push({ id: 'bp-pulse', msg: '心率需在 30–200 之间' });
      if (!isNaN(s) && !isNaN(d) && s <= d) items.push({ id: 'bp-dia', msg: '舒张压应低于收缩压' });
      items.forEach(function (it) { setError(it.id, it.msg); });
      showSummary($('#bp-errors'), items);
      if (items.length) {
        var first = document.getElementById(items[0].id);
        if (first) first.focus();
        return;
      }
      var m = member();
      var value = String(s) + '/' + String(d);
      reports.unshift({
        id: 'r' + Date.now(), name: '家庭血压记录', memberId: m.id, date: todayISO(), org: '家庭自测',
        count: 1, abnormal: s >= 135 || d >= 85 ? 1 : 0, status: 'confirmed',
        note: '手工记录 · ' + (time.value ? time.value.replace('T', ' ') : '本机时间'),
        indicators: [
          { n: '家庭血压', v: value, u: 'mmHg', ref: '< 135/85' },
          { n: '心率', v: p !== null ? String(p) : '—', u: '次/分', ref: '60 – 100' }
        ]
      });
      m.stats.records += 1;
      closeDialog($('#dlg-bp'));
      renderOverview();
      toast('已记录 ' + value + ' mmHg' + (s >= 140 || d >= 90 ? '，数值偏高，休息后可复测一次' : ''));
    });
    ['bp-sys', 'bp-dia', 'bp-pulse'].forEach(function (id) {
      var input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('input', function () { clearError(id); });
    });
  }

  // member dialog
  function openMemberDialog() {
    var form = $('#member-form');
    if (!form) return;
    form.reset();
    ['mem-name', 'mem-rel', 'mem-age'].forEach(clearError);
    showSummary($('#mem-errors'), []);
    openDialog($('#dlg-member'));
    window.setTimeout(function () {
      var name = $('#mem-name');
      if (name) name.focus();
    }, 30);
  }

  var memberForm = $('#member-form');
  if (memberForm) {
    memberForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var name = $('#mem-name');
      var rel = $('#mem-rel');
      var age = $('#mem-age');
      var items = [];
      ['mem-name', 'mem-rel', 'mem-age'].forEach(clearError);
      if (!name.value.trim()) items.push({ id: 'mem-name', msg: '请填写成员姓名' });
      if (!rel.value) items.push({ id: 'mem-rel', msg: '请选择与你的关系' });
      if (age.value && (parseFloat(age.value) < 0 || parseFloat(age.value) > 120)) {
        items.push({ id: 'mem-age', msg: '年龄需在 0–120 之间' });
      }
      items.forEach(function (it) { setError(it.id, it.msg); });
      showSummary($('#mem-errors'), items);
      if (items.length) {
        var first = document.getElementById(items[0].id);
        if (first) first.focus();
        return;
      }
      var palette = { bg: '#f2efe4', skin: '#e5b492', hair: '#3b342e', shirt: '#7a6c58' };
      var m = {
        id: 'm' + Date.now(), name: name.value.trim(), rel: rel.value,
        age: age.value ? parseInt(age.value, 10) : 0,
        avatar: palette, stats: { records: 0, recordsNote: '还没有记录' },
        plan: [], risks: []
      };
      members.push(m);
      closeDialog($('#dlg-member'));
      state.memberId = m.id;
      renderMembers();
      renderOverview();
      renderRisk();
      renderPlan();
      toast('已添加 ' + m.name + '，档案是独立的');
      window.setTimeout(function () {
        var btn = document.querySelector('[data-member="' + m.id + '"] [data-switch-member]');
        if (btn) btn.focus();
      }, 50);
    });
    ['mem-name', 'mem-rel', 'mem-age'].forEach(function (id) {
      var input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('input', function () { clearError(id); });
      input.addEventListener('change', function () { clearError(id); });
    });
  }

  // plan board
  var board = $('#plan-board');
  if (board) {
    board.addEventListener('change', function (ev) {
      var cb = ev.target.closest('[data-plan]');
      if (!cb) return;
      var idx = parseInt(cb.getAttribute('data-plan'), 10);
      var m = member();
      m.plan[idx].done = cb.checked;
      renderPlan(idx);
      renderOverview();
      var ps = planStats(m);
      toast(ps.done === ps.total ? '本周计划全部完成，给自己折一颗纸星' : '已更新计划进度（' + ps.done + '/' + ps.total + '）');
    });
  }

  // regenerate plan
  var regen = $('#plan-regen');
  if (regen) {
    regen.addEventListener('click', function () {
      if (regen.disabled) return;
      regen.disabled = true;
      var original = regen.innerHTML;
      regen.textContent = '生成中…';
      window.setTimeout(function () {
        regen.disabled = false;
        regen.innerHTML = original;
        var updated = $('#plan-updated');
        if (updated) updated.textContent = '更新于 ' + todayISO();
        toast('已按最近的指标重新核对计划，未完成的项目保留');
        renderPlan();
      }, 700);
    });
  }

  // OCR start / confirm
  var ocrStart = $('#ocr-start');
  if (ocrStart) ocrStart.addEventListener('click', startOcr);
  var ocrConfirm = $('#ocr-confirm');
  if (ocrConfirm) ocrConfirm.addEventListener('click', confirmOcr);

  // trend metric
  var trendMetric = $('#trend-metric');
  if (trendMetric) {
    trendMetric.addEventListener('change', function () {
      state.trendMetric = trendMetric.value;
      renderTrend();
    });
  }

  // admin tabs
  function setAdminTab(tab) {
    state.adminTab = tab;
    $$('[data-admin-tab]').forEach(function (btn) {
      var on = btn.getAttribute('data-admin-tab') === tab;
      btn.setAttribute('aria-selected', String(on));
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('tabindex', on ? '0' : '-1');
    });
    ['metrics', 'rules', 'advice', 'audit'].forEach(function (name) {
      var panel = document.getElementById('panel-' + name);
      if (panel) panel.hidden = name !== tab;
    });
  }
  $$('[data-admin-tab]').forEach(function (btn) {
    btn.addEventListener('keydown', function (ev) {
      var tabs = $$('[data-admin-tab]');
      var i = tabs.indexOf(btn);
      var next = null;
      if (ev.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
      if (ev.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
      if (ev.key === 'Home') next = tabs[0];
      if (ev.key === 'End') next = tabs[tabs.length - 1];
      if (!next) return;
      ev.preventDefault();
      setAdminTab(next.getAttribute('data-admin-tab'));
      next.focus();
    });
  });

  // sticky topbar
  var topbar = $('#topbar');
  if (topbar) {
    var onScroll = function () {
      topbar.classList.toggle('is-stuck', window.scrollY > 6);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // chart tooltip binding
  bindChartTip();

  /* ------------------------------------------------------------------
     init
     ------------------------------------------------------------------ */
  function init() {
    var r = (location.hash || '').replace('#', '');
    var mSel = $('#rep-member');
    if (mSel) {
      mSel.innerHTML = members.map(function (m) {
        return '<option value="' + m.id + '">' + esc(m.name) + '</option>';
      }).join('');
    }
    renderOverview();
    renderReports();
    renderRisk();
    renderPlan();
    renderMembers();
    renderOcr();
    setAdminTab('metrics');

    if (ROUTE_META[r] && r !== 'login' && r !== 'article') {
      go(r, { focus: false });
    } else {
      go('login', { focus: false });
      var phone = $('#login-phone');
      if (phone) phone.value = '13800138000';
      var pass = $('#login-pass');
      if (pass) pass.value = 'kangji2026';
    }
  }

  init();
})();
