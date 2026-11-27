/**
 * 人教版《数学 二年级下册》全册 9 大单元 90 题索引、单节定位与必背黄金口诀引擎
 */
(function (root) {
  'use strict';

  const Part1 =
    typeof module !== 'undefined' && module.exports
      ? require('./data-u1-u5.js')
      : root.MathDataPart1;

  const Part2 =
    typeof module !== 'undefined' && module.exports
      ? require('./data-u6-u9.js')
      : root.MathDataPart2;

  /** 全册 8 张期末必背黄金口诀速记卡（首页一键展开速背） */
  const FORMULA_CARDS = [
    {
      badge: '第一单元 · 统计',
      title: '“正”字计票口诀',
      formula: '1 个“正”字 = 5 画 = 5 票',
      desc: '几个“正”字就想 5 的乘法口诀，多几笔再加几！'
    },
    {
      badge: '第二、四单元 · 除法',
      title: '平均分与除法关系式',
      formula: '被除数 ÷ 除数 = 商',
      desc: '每份分得同样多叫平均分；除数是几，就想“几”的乘法口诀求商！'
    },
    {
      badge: '第三单元 · 图形运动',
      title: '对称 · 平移 · 旋转',
      formula: '对称轴画虚线 · 平移方向不变',
      desc: '对折完全重合是轴对称；直直移动是平移；绕点或轴转圈是旋转。'
    },
    {
      badge: '第五单元 · 混合运算',
      title: '运算顺序三级跳',
      formula: '①小括号 → ②乘除 → ③加减',
      desc: '同级运算从左往右；有乘除有加减先算乘除；有括号最先算括号里！'
    },
    {
      badge: '第六单元 · 有余数除法',
      title: '余数第一铁律 & 验算',
      formula: '余数 < 除数 ｜ 被除数 = 商×除数+余数',
      desc: '租船装车剩人要【商+1】（进一法）；买面包做衣服不够要【舍余数】（去尾法）。'
    },
    {
      badge: '第七单元 · 万以内数',
      title: '数位顺序与读零法则',
      formula: '右起第五位是万位（10个一千是一万）',
      desc: '中间有 1 个或连续几个 0 只读一个零；末尾不管几个 0 都不读！算盘上珠 1 颗代表 5。'
    },
    {
      badge: '第八单元 · 克与千克',
      title: '质量单位换算',
      formula: '1 千克 (kg) = 1000 克 (g)',
      desc: '2分硬币≈1克，1个鸡蛋≈50克，2袋500克食盐=1千克；1千克铁和1千克棉花一样重！'
    },
    {
      badge: '第九单元 · 逻辑推理',
      title: '侦探推理与 4×4 数独',
      formula: '先抓唯一确定线索 → 十字交叉排除',
      desc: '三个事物先连确定项；4×4 方格先找同行同列已出现 3 个不同数字的交叉格！'
    }
  ];

  function extractLessonTag(lessonStr) {
    const s = String(lessonStr || '').trim();
    const m = s.match(/《([^》]+)》/);
    if (m) return m[1].trim();
    return s || '核心考点';
  }

  const rawUnits = [
    ...(Part1 && Part1.UNITS_PART1 ? Part1.UNITS_PART1 : []),
    ...(Part2 && Part2.UNITS_PART2 ? Part2.UNITS_PART2 : [])
  ];

  const UNITS = [];
  const ALL_ITEMS = [];
  const UNIT_MAP = new Map();
  const ITEM_MAP = new Map();

  for (const rawUnit of rawUnits) {
    const lessonGroupsMap = new Map();

    const items = (rawUnit.items || []).map((raw, idx) => {
      const id = `${rawUnit.id}_${idx + 1}`;
      const lessonTag = extractLessonTag(raw.lesson);
      const item = {
        id,
        unitId: rawUnit.id,
        unitNo: rawUnit.unitNo,
        unitTitle: rawUnit.title,
        lessonTag,
        ...raw
      };

      if (!lessonGroupsMap.has(lessonTag)) {
        lessonGroupsMap.set(lessonTag, []);
      }
      lessonGroupsMap.get(lessonTag).push(item);

      ALL_ITEMS.push(item);
      ITEM_MAP.set(id, item);
      return item;
    });

    const lessonTabs = Array.from(lessonGroupsMap.entries()).map(([tag, list]) => ({
      tag,
      count: list.length
    }));

    const unitObj = {
      ...rawUnit,
      items,
      lessonTabs
    };

    UNITS.push(unitObj);
    UNIT_MAP.set(unitObj.id, unitObj);
  }

  function getUnitById(unitId) {
    return UNIT_MAP.get(unitId) || null;
  }

  function getItemById(itemId) {
    return ITEM_MAP.get(itemId) || null;
  }

  /**
   * 按范围获取题目：支持整册随机 ('book_all')、错题专场 ('wrong_book')、整单元或单节专练
   */
  function getItemsByScope(unitId, lessonTag = 'all', wrongIds = []) {
    if (unitId === 'book_all') {
      return ALL_ITEMS.slice();
    }
    if (unitId === 'wrong_book') {
      const wSet = new Set(wrongIds || []);
      const list = ALL_ITEMS.filter((it) => wSet.has(it.id));
      return list.length > 0 ? list : ALL_ITEMS.slice(0, 8);
    }
    const unit = UNIT_MAP.get(unitId);
    if (!unit) return [];
    if (!lessonTag || lessonTag === 'all') {
      return unit.items.slice();
    }
    const filtered = unit.items.filter((it) => it.lessonTag === lessonTag);
    return filtered.length > 0 ? filtered : unit.items.slice();
  }

  /**
   * 全册秒级搜索小节、知识点、口诀或题目关键词
   */
  function searchLessons(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return [];

    const results = [];
    for (const unit of UNITS) {
      for (const lt of unit.lessonTabs) {
        const subItems = unit.items.filter((it) => it.lessonTag === lt.tag);
        const tagMatch =
          lt.tag.toLowerCase().includes(q) || unit.title.toLowerCase().includes(q);
        const contentMatch = subItems.some(
          (it) =>
            it.prompt.toLowerCase().includes(q) ||
            it.answer.toLowerCase().includes(q) ||
            (it.tip && it.tip.toLowerCase().includes(q))
        );

        if (tagMatch || contentMatch) {
          results.push({
            unitId: unit.id,
            unitNo: unit.unitNo,
            unitIcon: unit.icon,
            unitTitle: unit.title,
            lessonTag: lt.tag,
            count: lt.count,
            priority: lt.tag.toLowerCase() === q ? 0 : tagMatch ? 1 : 2
          });
        }
      }
    }

    return results.sort((a, b) => a.priority - b.priority || a.unitNo - b.unitNo);
  }

  const MathDataModule = {
    FORMULA_CARDS,
    UNITS,
    ALL_ITEMS,
    extractLessonTag,
    getUnitById,
    getItemById,
    getItemsByScope,
    searchLessons
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MathDataModule;
  } else {
    root.PEPMathtextbookData = MathDataModule;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
