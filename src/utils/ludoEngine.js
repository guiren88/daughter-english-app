import mathData from '../data/mathGrade2.json'
import { getWordEmoji } from './wordVisuals'

// Four Sanrio-themed Ludo teams on a 9x9 grid (rows 0..8, cols 0..8)
export const LUDO_PLAYERS = [
  {
    idx: 0,
    id: 'kuromi',
    name: '酷洛米号',
    emoji: '😈',
    color: '#a855f7',
    lightBg: 'rgba(168, 85, 247, 0.22)',
    printBg: '#f3e8ff',
    printBorder: '#9333ea',
    startRing: 0, // (0, 0)
    homeLane: [[4, 1], [4, 2], [4, 3]], // enters from ring 28 (4, 0)
    hangarSlots: [[1, 1], [1, 2], [2, 1], [2, 2]]
  },
  {
    idx: 1,
    id: 'melody',
    name: '美乐蒂号',
    emoji: '🐰',
    color: '#ec4899',
    lightBg: 'rgba(236, 72, 153, 0.22)',
    printBg: '#fce7f3',
    printBorder: '#db2777',
    startRing: 8, // (0, 8)
    homeLane: [[1, 4], [2, 4], [3, 4]], // enters from ring 4 (0, 4)
    hangarSlots: [[1, 6], [1, 7], [2, 6], [2, 7]]
  },
  {
    idx: 2,
    id: 'cinnamoroll',
    name: '大耳狗号',
    emoji: '☁️',
    color: '#38bdf8',
    lightBg: 'rgba(56, 189, 248, 0.22)',
    printBg: '#e0f2fe',
    printBorder: '#0284c7',
    startRing: 16, // (8, 8)
    homeLane: [[4, 7], [4, 6], [4, 5]], // enters from ring 12 (4, 8)
    hangarSlots: [[6, 6], [6, 7], [7, 6], [7, 7]]
  },
  {
    idx: 3,
    id: 'purin',
    name: '布丁狗号',
    emoji: '🍮',
    color: '#f59e0b',
    lightBg: 'rgba(245, 158, 11, 0.22)',
    printBg: '#fef3c7',
    printBorder: '#d97706',
    startRing: 24, // (8, 0)
    homeLane: [[7, 4], [6, 4], [5, 4]], // enters from ring 20 (8, 4)
    hangarSlots: [[6, 1], [6, 2], [7, 1], [7, 2]]
  }
];

// 32-tile clockwise outer ring around the 9x9 board
export const OUTER_RING = (() => {
  const coords = [];
  for (let c = 0; c <= 8; c++) coords.push([0, c]); // 0..8
  for (let r = 1; r <= 8; r++) coords.push([r, 8]); // 9..16
  for (let c = 7; c >= 0; c--) coords.push([8, c]); // 17..24
  for (let r = 7; r >= 1; r--) coords.push([r, 0]); // 25..31
  return coords;
})();

export const SAFE_RING_INDICES = new Set([0, 4, 8, 12, 16, 20, 24, 28]);
export const BOOST_RING_INDICES = new Set([3, 11, 19, 27]);
export const LUCKY_RING_INDICES = new Set([6, 14, 22, 30]);
export const STAR_RING_INDICES = new Set([2, 10, 18, 26]);

/**
 * Determine tile kind at a given outer ring index
 */
export function getRingTileType(ringIdx) {
  if (BOOST_RING_INDICES.has(ringIdx)) return 'boost';
  if (LUCKY_RING_INDICES.has(ringIdx)) return 'lucky';
  if (STAR_RING_INDICES.has(ringIdx)) return 'star';
  if (SAFE_RING_INDICES.has(ringIdx)) return 'safe';
  return 'normal';
}

/**
 * Compute board (row, col) for a piece given playerIdx and progress (-1 = hangar, 0..28 = ring, 29..31 = homeLane, 32 = castle)
 */
export function getPieceCoord(playerIdx, progress, planeIdx = 0) {
  const team = LUDO_PLAYERS[playerIdx];
  if (progress < 0) {
    return team.hangarSlots[planeIdx % team.hangarSlots.length];
  }
  if (progress <= 28) {
    const ringIdx = (team.startRing + progress) % 32;
    return OUTER_RING[ringIdx];
  }
  if (progress <= 31) {
    return team.homeLane[progress - 29];
  }
  return [4, 4]; // Central Starlight Castle
}

export function getRingIndexFromProgress(playerIdx, progress) {
  if (progress < 0 || progress > 28) return null;
  return (LUDO_PLAYERS[playerIdx].startRing + progress) % 32;
}

// Family Lucky Blind-Box Events (Kid-friendly + Parent Interaction + Oral English)
export const LUCKY_EVENTS = [
  {
    id: 'luck_1',
    emoji: '🌈',
    title: '英语大声公挑战！',
    desc: '大声、自信地朗读这句话 1 遍：',
    readSentence: 'What a wonderful world!',
    readCn: '多么美妙的世界啊！',
    rewardText: '🎁 奖励：前进 3 格 + 2 颗星星 ⭐！',
    moveDelta: 3,
    stars: 2,
    extraTurn: false
  },
  {
    id: 'luck_2',
    emoji: '🤗',
    title: '温暖亲子抱抱卡！',
    desc: '给身边的爸爸或妈妈一个大大的拥抱，再说一句 “I love my family!”',
    readSentence: 'I love my family!',
    readCn: '我爱我的家人！',
    rewardText: '🎁 奖励：前进 2 格 + 2 颗星星 ⭐！',
    moveDelta: 2,
    stars: 2,
    extraTurn: false
  },
  {
    id: 'luck_3',
    emoji: '🎲',
    title: '超级幸运星连投卡！',
    desc: '说出 3 种你喜欢的水果英文名称（如 apple, banana, grape），立刻解锁连续投掷权限！',
    readSentence: 'I love fruit plates!',
    readCn: '我喜欢水果拼盘！',
    rewardText: '🎁 奖励：再掷一次骰子 🎲 + 1 ⭐！',
    moveDelta: 0,
    stars: 1,
    extraTurn: true
  },
  {
    id: 'luck_4',
    emoji: '🐸',
    title: '小小青蛙运动卡！',
    desc: '学小青蛙原地快乐跳 3 下，边跳边用英语数 “One, two, three!”',
    readSentence: 'I can jump high!',
    readCn: '我能跳得高！',
    rewardText: '🎁 奖励：向前飞跃 3 格 + 1 ⭐！',
    moveDelta: 3,
    stars: 1,
    extraTurn: false
  },
  {
    id: 'luck_5',
    emoji: '🐬',
    title: '海洋小导游播报卡！',
    desc: '听一听并跟读下面这句话，向大家介绍海洋朋友：',
    readSentence: 'Dolphins live in the sea.',
    readCn: '海豚生活在海里。',
    rewardText: '🎁 奖励：前进 2 格 + 再掷一次 🎲！',
    moveDelta: 2,
    stars: 1,
    extraTurn: true
  },
  {
    id: 'luck_6',
    emoji: '❄️',
    title: '四季魔法变身卡！',
    desc: '说出你最喜欢的季节，用英语读出来：',
    readSentence: 'I love spring! Smell the flowers.',
    readCn: '我喜欢春天！闻闻花香。',
    rewardText: '🎁 奖励：前进 2 格 + 2 颗星星 ⭐！',
    moveDelta: 2,
    stars: 2,
    extraTurn: false
  },
  {
    id: 'luck_7',
    emoji: '🍓',
    title: '酷洛米的草莓大福！',
    desc: '哇！你捡到了酷洛米藏起来的草莓大福，今天运气爆棚！',
    readSentence: 'Thank you, Kuromi!',
    readCn: '谢谢你，酷洛米！',
    rewardText: '🎁 奖励：直接前进 4 格 + 1 ⭐！',
    moveDelta: 4,
    stars: 1,
    extraTurn: false
  },
  {
    id: 'luck_8',
    emoji: '🌟',
    title: '五官小侦探挑战！',
    desc: '指一指自己的眼睛和鼻子，并大声说出对应的英文单词（eyes, nose）！',
    readSentence: 'I use my eyes to see!',
    readCn: '我用眼睛看！',
    rewardText: '🎁 奖励：前进 2 格 + 2 颗星星 ⭐！',
    moveDelta: 2,
    stars: 2,
    extraTurn: false
  }
];

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5);
}

/**
 * Generate a 2A English question (Listening or Meaning Match) from units data
 */
export function generateEnglishQuestion(units = []) {
  const cleanUnits = (units || []).filter(u => u && Array.isArray(u.words) && u.words.length > 0);
  // Prefer Units 1–9 (core Grade 2A covered so far), fallback to all available units
  const coreUnits = cleanUnits.filter(u => /Unit [1-9]$/.test(u.unit));
  const poolUnits = coreUnits.length > 0 ? coreUnits : cleanUnits;

  const allWords = [];
  poolUnits.forEach(u => {
    u.words.forEach(w => {
      // Filter clean single words or short phrases suitable for quick Ludo challenges
      if (w.word && !w.word.includes('->') && !w.word.includes('...') && w.word.length <= 22) {
        allWords.push({ ...w, unit: u.unit });
      }
    });
  });

  if (allWords.length < 4) {
    return {
      subject: 'english',
      isListening: false,
      prompt: '英语小考验：“fruit plate” 的中文意思是？',
      audioText: 'fruit plate',
      options: ['水果拼盘', '玩具火车', '铅笔盒', '海洋动物'],
      answer: '水果拼盘',
      explanation: 'fruit plate 是水果拼盘，Put the grape on the plate!'
    };
  }

  const picked = shuffle(allWords).slice(0, 4);
  const target = picked[0];
  const modeRoll = Math.random();

  if (modeRoll < 0.45) {
    // AI Listening Question!
    return {
      subject: 'english',
      isListening: true,
      unitTag: target.unit,
      audioText: target.word,
      prompt: '🎧 听一听考官读的英语单词，选出正确的图片和中文意思：',
      options: shuffle(picked).map(w => `${getWordEmoji(w.word, w.translation)} ${w.translation.split('（')[0]}`),
      answer: `${getWordEmoji(target.word, target.translation)} ${target.translation.split('（')[0]}`,
      explanation: `录音读的是 "${target.word}"（${target.translation}）！`
    };
  } else if (modeRoll < 0.75) {
    // CN -> EN
    const shortCn = target.translation.split('（')[0];
    return {
      subject: 'english',
      isListening: false,
      unitTag: target.unit,
      audioText: target.word,
      prompt: `🔤 请选出【${shortCn} ${getWordEmoji(target.word, target.translation)}】对应的英语单词：`,
      options: shuffle(picked).map(w => w.word),
      answer: target.word,
      explanation: `${shortCn} 的英语是 "${target.word}"！点击右上角小喇叭可以再听一遍发音哦。`
    };
  } else {
    // EN -> CN
    return {
      subject: 'english',
      isListening: false,
      unitTag: target.unit,
      audioText: target.word,
      prompt: `🔎 英语单词 "${target.word}" 是什么意思？`,
      options: shuffle(picked).map(w => `${getWordEmoji(w.word, w.translation)} ${w.translation.split('（')[0]}`),
      answer: `${getWordEmoji(target.word, target.translation)} ${target.translation.split('（')[0]}`,
      explanation: `"${target.word}" 的意思是：${target.translation}！`
    };
  }
}

/**
 * Generate a Grade 2 Math question (dynamic mental math + curated taxonomy pool)
 */
export function generateMathQuestion() {
  const useCurated = Math.random() < 0.45 && Array.isArray(mathData?.questions) && mathData.questions.length > 0;
  if (useCurated) {
    const q = mathData.questions[Math.floor(Math.random() * mathData.questions.length)];
    return {
      subject: 'math',
      isListening: false,
      prompt: `🧮 数学小关：${q.prompt}`,
      options: shuffle(q.options),
      answer: q.answer,
      explanation: q.explanation
    };
  }

  // Dynamic crisp mental math tailored for Grade 2 (2A multiplication/division + 2B remainders/100 add-sub)
  const kind = Math.floor(Math.random() * 4);
  if (kind === 0) {
    // Multiplication table 2..9
    const a = 2 + Math.floor(Math.random() * 8);
    const b = 2 + Math.floor(Math.random() * 8);
    const ans = a * b;
    const distractors = new Set([ans]);
    while (distractors.size < 4) {
      const cand = ans + (Math.floor(Math.random() * 5) - 2) * (Math.random() < 0.5 ? a : 1) + (Math.random() < 0.5 ? 2 : -1);
      if (cand > 2 && cand < 95) distractors.add(cand);
    }
    return {
      subject: 'math',
      isListening: false,
      prompt: `✖️ 乘法小火车：${a} × ${b} = (   )`,
      options: shuffle(Array.from(distractors).map(String)),
      answer: String(ans),
      explanation: `背乘法口诀：${Math.min(a, b)} × ${Math.max(a, b)} = ${ans}！`
    };
  } else if (kind === 1) {
    // Exact division
    const divisor = 2 + Math.floor(Math.random() * 8);
    const quotient = 2 + Math.floor(Math.random() * 8);
    const dividend = divisor * quotient;
    const distractors = new Set([quotient]);
    while (distractors.size < 4) {
      const cand = 1 + Math.floor(Math.random() * 9);
      if (cand !== quotient) distractors.add(cand);
    }
    return {
      subject: 'math',
      isListening: false,
      prompt: `➗ 除法小能手：${dividend} ÷ ${divisor} = (   )`,
      options: shuffle(Array.from(distractors).map(String)),
      answer: String(quotient),
      explanation: `算除法想口诀：${divisor} × (${quotient}) = ${dividend}，所以商是 ${quotient}！`
    };
  } else if (kind === 2) {
    // Multiply + Add
    const a = 2 + Math.floor(Math.random() * 5);
    const b = 2 + Math.floor(Math.random() * 6);
    const c = 1 + Math.floor(Math.random() * 9);
    const ans = a * b + c;
    const distractors = new Set([ans, (a + c) * b, a * b - c]);
    while (distractors.size < 4) {
      distractors.add(ans + 1 + Math.floor(Math.random() * 5));
    }
    return {
      subject: 'math',
      isListening: false,
      prompt: `🧮 乘加小闯关（先算乘法哦！）：${a} × ${b} + ${c} = (   )`,
      options: shuffle(Array.from(distractors).slice(0, 4).map(String)),
      answer: String(ans),
      explanation: `先算乘法 ${a} × ${b} = ${a * b}，再算 ${a * b} + ${c} = ${ans}！`
    };
  } else {
    // Division with remainder
    const divisor = 3 + Math.floor(Math.random() * 6);
    const quotient = 2 + Math.floor(Math.random() * 7);
    const rem = 1 + Math.floor(Math.random() * (divisor - 1));
    const dividend = divisor * quotient + rem;
    const ansStr = `${quotient} …… ${rem}`;
    const optionsSet = new Set([
      ansStr,
      `${quotient - 1} …… ${rem + divisor}`,
      `${quotient} …… ${rem + 1 >= divisor ? Math.max(1, rem - 1) : rem + 1}`,
      `${quotient + 1} …… ${rem}`
    ]);
    while (optionsSet.size < 4) {
      optionsSet.add(`${quotient} …… ${Math.floor(Math.random() * (divisor - 1)) + 1}`);
    }
    return {
      subject: 'math',
      isListening: false,
      prompt: `🎁 有余数除法：${dividend} ÷ ${divisor} = (   )`,
      options: shuffle(Array.from(optionsSet).slice(0, 4)),
      answer: ansStr,
      explanation: `${divisor} × ${quotient} = ${divisor * quotient}，${dividend} - ${divisor * quotient} = ${rem}，余数 ${rem} < 除数 ${divisor}，所以商 ${quotient} 余 ${rem}！`
    };
  }
}

/**
 * Generate a question according to selected subjectMode: 'mixed' | 'english' | 'math'
 */
export function generateAdventureQuestion(subjectMode = 'mixed', units = []) {
  if (subjectMode === 'english') return generateEnglishQuestion(units);
  if (subjectMode === 'math') return generateMathQuestion();
  return Math.random() < 0.55 ? generateEnglishQuestion(units) : generateMathQuestion();
}

/**
 * Generate printable card deck (12 challenge cards: 6 EN + 6 Math, plus 6 lucky cards)
 */
export function generatePrintableDeck(units = []) {
  const challenges = [];
  for (let i = 0; i < 6; i++) {
    const en = generateEnglishQuestion(units);
    const ma = generateMathQuestion();
    // Clean prompt for printed cards
    challenges.push({
      id: `p_en_${i}`,
      type: 'english',
      badge: '🔤 英语挑战',
      prompt: en.isListening ? `读一读并说出中文意思："${en.audioText}"` : en.prompt.replace(/🎧|🔤|🔎/g, '').trim(),
      answer: en.isListening ? en.answer.replace(/^\S+\s+/, '') : en.answer
    });
    challenges.push({
      id: `p_ma_${i}`,
      type: 'math',
      badge: '🧮 数学挑战',
      prompt: ma.prompt.replace(/🧮|✖️|➗|🎁/g, '').trim(),
      answer: ma.answer
    });
  }
  const luckies = shuffle(LUCKY_EVENTS).slice(0, 6);
  return { challenges: shuffle(challenges), luckies };
}
