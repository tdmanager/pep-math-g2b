/**
 * 二年级下册数学 · 趣味闯关核心逻辑引擎
 * 支持：
 * 1. 九大单元 × 三大闯关模式 = 27 颗星星进度追踪
 * 2. 智能错题本自动收录与答对消除（针对数学易错题强化记忆）
 * 3. 兼容汉字、数字、数学符号（÷ × = + -）混合积木拼装
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'pep_grade2b_math_v1';
  const GAME_MODES = ['bubble', 'spell', 'match'];

  function createDefaultState() {
    return {
      soundOn: true,
      unitModesCleared: {},
      wrongItemIds: []
    };
  }

  function normalizeState(raw) {
    const def = createDefaultState();
    if (!raw || typeof raw !== 'object') return def;

    const cleaned = {};
    if (raw.unitModesCleared && typeof raw.unitModesCleared === 'object') {
      for (const [uid, val] of Object.entries(raw.unitModesCleared)) {
        if (val && typeof val === 'object') {
          cleaned[uid] = {
            bubble: Boolean(val.bubble),
            spell: Boolean(val.spell),
            match: Boolean(val.match)
          };
        }
      }
    }

    const wrongItemIds = Array.isArray(raw.wrongItemIds)
      ? Array.from(new Set(raw.wrongItemIds.filter((x) => typeof x === 'string' && x.trim())))
      : [];

    return {
      soundOn: typeof raw.soundOn === 'boolean' ? raw.soundOn : true,
      unitModesCleared: cleaned,
      wrongItemIds
    };
  }

  function recordWrongItem(state, itemId) {
    if (!itemId) return false;
    if (!Array.isArray(state.wrongItemIds)) state.wrongItemIds = [];
    if (!state.wrongItemIds.includes(itemId)) {
      state.wrongItemIds.push(itemId);
      return true;
    }
    return false;
  }

  function resolveWrongItem(state, itemId) {
    if (!itemId || !Array.isArray(state.wrongItemIds)) return false;
    const idx = state.wrongItemIds.indexOf(itemId);
    if (idx !== -1) {
      state.wrongItemIds.splice(idx, 1);
      return true;
    }
    return false;
  }

  function getUnitStarCount(state, unitId) {
    const rec = state?.unitModesCleared?.[unitId];
    if (!rec) return 0;
    return GAME_MODES.reduce((sum, m) => sum + (rec[m] ? 1 : 0), 0);
  }

  function getTotalStarProgress(state, units) {
    let earned = 0;
    const total = (units || []).length * 3;
    for (const u of units || []) {
      earned += getUnitStarCount(state, u.id);
    }
    return { earned, total };
  }

  function markUnitModeCleared(state, unitId, mode) {
    if (
      !unitId ||
      unitId === 'book_all' ||
      unitId === 'wrong_book' ||
      !GAME_MODES.includes(mode)
    ) {
      return { newlyLit: false, unitStars: 0 };
    }
    if (!state.unitModesCleared[unitId]) {
      state.unitModesCleared[unitId] = { bubble: false, spell: false, match: false };
    }
    const wasCleared = Boolean(state.unitModesCleared[unitId][mode]);
    state.unitModesCleared[unitId][mode] = true;
    return {
      newlyLit: !wasCleared,
      unitStars: getUnitStarCount(state, unitId)
    };
  }

  function shuffle(arr, rng = Math.random) {
    const list = Array.isArray(arr) ? arr.slice() : [];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  /**
   * 生成「🫧 戳泡泡」题目队列（全单元默认 8 题，单节专练按实际题数全考）
   */
  function buildBubbleRound(items, opts = {}) {
    const rng = opts.rng || Math.random;
    const count = Math.min(items.length, Math.max(1, Number(opts.count) || 8));
    const picked = shuffle(items, rng).slice(0, count);
    const themes = ['coral', 'sky', 'mint', 'amber'];

    return picked.map((item) => {
      const ans = String(item.answer).trim();
      const seen = new Set([ans]);
      const wrongs = [];
      for (const d of item.distractors || []) {
        const txt = String(d || '').trim();
        if (txt && !seen.has(txt)) {
          seen.add(txt);
          wrongs.push(txt);
        }
        if (wrongs.length >= 3) break;
      }

      const rawOptions = shuffle(
        [
          { text: ans, isCorrect: true },
          ...wrongs.map((t) => ({ text: t, isCorrect: false }))
        ],
        rng
      );

      const bubbles = rawOptions.map((opt, idx) => ({
        text: opt.text,
        isCorrect: opt.isCorrect,
        theme: themes[idx % themes.length],
        delay: Number(((idx * 0.38) % 1.52).toFixed(2))
      }));

      return { item, bubbles };
    });
  }

  /**
   * 生成单个知识点的「🧩 拼口诀 / 拼算式」积木谜题（智能匹配数字、算符与汉字干扰块）
   */
  function createSpellPuzzle(item, rng = Math.random) {
    const cleanTarget = String(item.spellTarget || '')
      .replace(/[，。！？、\s]/g, '')
      .trim();
    const chars = Array.from(cleanTarget);
    const usedChars = new Set(chars);

    const hasDigitOrOp = /[0-9÷×=+\-<>]/.test(cleanTarget);
    const noiseCandidates = [];

    for (const d of item.distractors || []) {
      const cleanedDist = String(d).replace(/[，。！？、（）()\s]/g, '');
      for (const ch of Array.from(cleanedDist)) {
        if (/[0-9\u4e00-\u9fa5÷×=+\-]/.test(ch) && !usedChars.has(ch)) {
          usedChars.add(ch);
          noiseCandidates.push(ch);
        }
      }
    }

    const mathPool = hasDigitOrOp
      ? ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '÷', '×', '=', '克', '个']
      : ['商', '余', '除', '乘', '加', '减', '千', '万', '克', '大', '小', '等'];

    for (const ch of shuffle(mathPool, rng)) {
      if (noiseCandidates.length >= 3) break;
      if (!usedChars.has(ch)) {
        usedChars.add(ch);
        noiseCandidates.push(ch);
      }
    }

    const noiseCount = chars.length >= 6 ? 2 : 3;
    const noisePicked = shuffle(noiseCandidates, rng).slice(0, noiseCount);

    const tiles = shuffle(
      [
        ...chars.map((ch, idx) => ({ tileId: `c_${idx}_${ch}`, text: ch, isNoise: false })),
        ...noisePicked.map((ch, idx) => ({ tileId: `n_${idx}_${ch}`, text: ch, isNoise: true }))
      ],
      rng
    );

    return {
      item,
      targetText: cleanTarget,
      chars,
      tiles
    };
  }

  /**
   * 生成「🧩 拼口诀」一局队列
   */
  function buildSpellRound(items, opts = {}) {
    const rng = opts.rng || Math.random;
    let eligible = (items || []).filter(
      (it) => it.spellTarget && String(it.spellTarget).trim().length >= 1
    );

    if (eligible.length === 0 && Array.isArray(opts.fallbackItems)) {
      eligible = opts.fallbackItems.filter(
        (it) => it.spellTarget && String(it.spellTarget).trim().length >= 1
      );
    }

    const count = Math.min(eligible.length, Math.max(1, Number(opts.count) || 6));
    return shuffle(eligible, rng)
      .slice(0, count)
      .map((it) => createSpellPuzzle(it, rng));
  }

  function checkSpellTiles(puzzle, chosenTiles) {
    const actual = (chosenTiles || []).map((t) => t.text).join('');
    return {
      isCorrect: actual === puzzle.targetText,
      expected: puzzle.targetText,
      actual
    };
  }

  /**
   * 生成「🃏 算式消消乐」双色配对卡组（自动去重补齐）
   */
  function buildMatchDeck(items, opts = {}) {
    const rng = opts.rng || Math.random;
    const maxPairs = Math.max(2, Number(opts.pairCount) || 6);
    const minPairs = Math.min(maxPairs, Number(opts.minPairs) || 4);
    const supplement = Array.isArray(opts.supplementItems) ? opts.supplementItems : [];

    const primaryList = shuffle(items, rng);
    const chosen = [];
    const seenIds = new Set();
    const seenText = new Set();

    const tryPickFrom = (source, targetCap) => {
      for (const it of source) {
        if (chosen.length >= targetCap) break;
        if (!it || seenIds.has(it.id)) continue;
        const left = String(it.pairLeft || '').trim();
        const right = String(it.pairRight || '').trim();
        if (!left || !right || left === right) continue;
        if (seenText.has(left) || seenText.has(right)) continue;

        seenIds.add(it.id);
        seenText.add(left);
        seenText.add(right);
        chosen.push(it);
      }
    };

    tryPickFrom(primaryList, maxPairs);
    if (chosen.length < minPairs && supplement.length > 0) {
      tryPickFrom(shuffle(supplement, rng), minPairs);
    }

    const cards = [];
    for (const it of chosen) {
      cards.push({
        cardId: `${it.id}_L`,
        pairId: it.id,
        side: 'left',
        text: String(it.pairLeft).trim(),
        item: it
      });
      cards.push({
        cardId: `${it.id}_R`,
        pairId: it.id,
        side: 'right',
        text: String(it.pairRight).trim(),
        item: it
      });
    }

    return shuffle(cards, rng);
  }

  const GameLogic = {
    STORAGE_KEY,
    GAME_MODES,
    createDefaultState,
    normalizeState,
    recordWrongItem,
    resolveWrongItem,
    getUnitStarCount,
    getTotalStarProgress,
    markUnitModeCleared,
    shuffle,
    buildBubbleRound,
    createSpellPuzzle,
    buildSpellRound,
    checkSpellTiles,
    buildMatchDeck
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GameLogic;
  } else {
    root.MathGameLogic = GameLogic;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
