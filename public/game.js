export const topics = {
  law: '法令・区分所有法',
  management: '管理規約・実務',
  building: '建物・設備',
  account: '会計・修繕積立金'
};

export const items = [
  { id: 'leaf', name: 'エントランスの植栽', rarity: 'ノーマル', icon: 'Leaf', color: 'mint' },
  { id: 'chair', name: 'ロビーのソファ', rarity: 'ノーマル', icon: 'Armchair', color: 'purple' },
  { id: 'lamp', name: 'ガーデンライト', rarity: 'レア', icon: 'Lamp', color: 'gold' },
  { id: 'flowers', name: '屋上の花壇', rarity: 'レア', icon: 'Flower2', color: 'pink' },
  { id: 'star', name: '星の噴水', rarity: 'スーパーレア', icon: 'Star', color: 'gold' }
];

export const stages = ['ビギナー邸', 'ガーデンレジデンス', 'スカイレジデンス', 'マスタータワー'];
const day = 86_400_000;
const intervals = [1, 3, 7, 14, 30, 60];

export const japanDate = (time = Date.now()) => new Date(time + 9 * 3_600_000).toISOString().slice(0, 10);
export const level = state => 1 + Math.floor(state.xp / 100);
export const initialState = () => ({
  xp: 0, gems: 0, combo: 0, best: 0, attempts: [], review: {}, inventory: {},
  drawDay: '', spinsUsed: 0, lastSpin: null, sound: false, stage: 0, bosses: 0, active: null
});

export function applyAnswer(state, question, selected, mode, now = Date.now()) {
  const correct = selected === question.answer;
  const previous = state.review[question.id] || { successes: 0 };
  const successes = correct ? previous.successes + 1 : 0;
  const interval = correct ? intervals[Math.min(successes - 1, intervals.length - 1)] * day : 10 * 60_000;
  state.combo = correct ? state.combo + 1 : 0;
  state.best = Math.max(state.combo, state.best);
  const xp = correct ? 20 + Math.min(state.combo - 1, 5) * 5 : selected === null ? 0 : 5;
  state.xp += xp;
  if (correct) state.gems += 3;
  state.review[question.id] = { successes, due: now + interval, weak: !correct };
  state.attempts.push({ id: question.id, topic: question.topic, selected, correct, time: now, mode });
  return { correct, xp };
}

export function studyStats(state, now = Date.now()) {
  const dates = new Set(state.attempts.map(attempt => japanDate(attempt.time)));
  let current = now;
  if (!dates.has(japanDate(now))) current -= day;
  let streak = 0;
  while (dates.has(japanDate(current))) {
    streak += 1;
    current -= day;
  }
  return {
    today: state.attempts.filter(attempt => japanDate(attempt.time) === japanDate(now)).length,
    streak
  };
}

export function reviewQueue(questions, state, kind, now = Date.now()) {
  return questions.filter(question => {
    const entry = state.review[question.id];
    return entry && (kind === 'weak' ? entry.weak : entry.due <= now);
  }).sort((a, b) => state.review[a.id].due - state.review[b.id].due);
}

export function buildQueue(questions, state, filters, count) {
  const filtered = questions.filter(q =>
    (filters.exam === 'all' || !q.source || q.source.exam === filters.exam) &&
    (filters.source === 'all' || (filters.source === 'official' ? q.source : !q.source)) &&
    (filters.topic === 'all' || q.topic === filters.topic) &&
    (q.status !== 'historical' || filters.archive)
  );
  const buckets = new Map();
  for (const key of Object.keys(topics)) {
    buckets.set(key, filtered.filter(q => q.topic === key)
      .map(q => ({ q, seen: state.review[q.id] ? 1 : 0, tie: Math.random() }))
      .sort((a,b) => a.seen - b.seen || Number(!a.q.source) - Number(!b.q.source) || a.tie - b.tie)
      .map(row => row.q));
  }
  const queue = [];
  while (queue.length < Math.min(count, filtered.length)) {
    for (const bucket of buckets.values()) {
      if (bucket.length && queue.length < count) queue.push(bucket.shift());
    }
  }
  return queue;
}

const correctPerSpin = 3;

export function spinBalance(state) {
  const correct = state.attempts.filter(attempt => attempt.correct).length;
  return {
    tickets: Math.max(0, Math.floor(correct / correctPerSpin) - state.spinsUsed),
    charge: correct % correctPerSpin,
    goal: correctPerSpin
  };
}

export function claimSpin(state, source, now = Date.now(), random = Math.random) {
  const date = japanDate(now);
  if (source === 'daily') {
    if (state.drawDay === date) return null;
    state.drawDay = date;
  } else if (source === 'ticket' && spinBalance(state).tickets > 0) {
    state.spinsUsed = state.spinsUsed + 1;
  } else {
    return null;
  }

  const roll = random();
  const item = items[roll < .35 ? 0 : roll < .70 ? 1 : roll < .84 ? 2 : roll < .97 ? 3 : 4];
  const tier = item.rarity === 'スーパーレア' ? 'jackpot' : item.rarity === 'レア' ? 'rare' : 'normal';
  const reelValues = Array.from({ length: 3 }, () => {
    const base = tier === 'jackpot' ? 8 : tier === 'rare' ? 4 : 1;
    return base + Math.floor(random() * 4);
  });
  const gems = reelValues.reduce((sum, value) => sum + value, 0);
  state.gems += gems;
  state.inventory[item.id] = (state.inventory[item.id] || 0) + 1;
  state.lastSpin = { itemId: item.id, tier, reelValues, gems };
  return state.lastSpin;
}
