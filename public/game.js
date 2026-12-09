export const topics = {
  law: '法令・区分所有法',
  management: '管理規約・実務',
  building: '建物・設備',
  account: '会計・修繕積立金'
};

export const items = [
  { id: 'leaf', name: '桜の中庭', rarity: 'ノーマル', icon: 'Leaf', color: 'mint' },
  { id: 'chair', name: '大理石のラウンジ', rarity: 'ノーマル', icon: 'Armchair', color: 'purple' },
  { id: 'lamp', name: '光のエントランス', rarity: 'レア', icon: 'Lamp', color: 'gold' },
  { id: 'flowers', name: '屋上インフィニティプール', rarity: 'レア', icon: 'Waves', color: 'pink' },
  { id: 'star', name: '星降る大噴水', rarity: 'スーパーレア', icon: 'Star', color: 'gold' }
];

export const stages = ['ビギナー邸', 'ガーデンレジデンス', 'スカイレジデンス', 'マスタータワー'];
export const mansionImages = ['/assets/mansion.webp', '/assets/mansion-garden.webp', '/assets/mansion-sky.webp', '/assets/mansion-master.webp'];
export const comboRewards = { 3: 3, 5: 5, 10: 10 };
export const rushDuration = 60_000;
const day = 86_400_000;
const intervals = [1, 3, 7, 14, 30, 60];

export const japanDate = (time = Date.now()) => new Date(time + 9 * 3_600_000).toISOString().slice(0, 10);
export const level = state => 1 + Math.floor(state.xp / 100);
export const initialState = () => ({
  xp: 0, gems: 0, combo: 0, best: 0, attempts: [], review: {}, inventory: {},
  drawDay: '', spinsUsed: 0, bonusTickets: 0, lastSpin: null, sound: false, stage: 0,
  bosses: 0, rushBest: 0, missionClaims: {}, active: null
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
  const bonusGems = correct ? comboRewards[state.combo] || 0 : 0;
  if (correct) state.gems += 3 + bonusGems;
  state.review[question.id] = { successes, due: now + interval, weak: !correct };
  state.attempts.push({ id: question.id, topic: question.topic, selected, correct, time: now, mode });
  return { correct, xp, bonusGems };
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
    tickets: Math.max(0, Math.floor(correct / correctPerSpin) + state.bonusTickets - state.spinsUsed),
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
  state.lastSpin = { ...installItem(state, item), tier, reelValues, gems };
  return state.lastSpin;
}

export function mansionStage(state) {
  const owned = items.filter(item => state.inventory[item.id] > 0).length;
  const collectionStage = owned >= items.length ? 3 : owned >= 3 || state.inventory.star > 0 ? 2 : owned > 0 ? 1 : 0;
  return Math.max(state.stage, collectionStage);
}

function installItem(state, item) {
  const before = mansionStage(state);
  const isNew = !state.inventory[item.id];
  state.inventory[item.id] = (state.inventory[item.id] || 0) + 1;
  const after = mansionStage(state);
  return { itemId: item.id, isNew, before, after };
}

export const dailyMissions = [
  { id: 'correct', title: '5問正解する', target: 5, gems: 6, icon: 'Target' },
  { id: 'review', title: '復習を2問解く', target: 2, gems: 6, icon: 'RotateCcw' },
  { id: 'rush', title: 'ラッシュで3問解く', target: 3, gems: 8, icon: 'Zap' }
];

export function missionStatus(state, now = Date.now()) {
  const date = japanDate(now);
  const attempts = state.attempts.filter(attempt => attempt.selected !== null && japanDate(attempt.time) === date);
  const claims = Object.hasOwn(state.missionClaims, date) ? state.missionClaims[date] : [];
  const count = {
    correct: attempts.filter(attempt => attempt.correct).length,
    review: attempts.filter(attempt => attempt.mode === 'review').length,
    rush: attempts.filter(attempt => attempt.mode === 'rush').length
  };
  const missions = dailyMissions.map(mission => ({
    ...mission, count: Math.min(count[mission.id], mission.target), claimed: claims.includes(mission.id)
  }));
  return { date, missions, chestReady: missions.every(mission => mission.claimed), chestClaimed: claims.includes('chest') };
}

export function claimMission(state, id, now = Date.now(), random = Math.random) {
  const status = missionStatus(state, now);
  const mission = status.missions.find(row => row.id === id);
  if (id === 'chest' ? !status.chestReady || status.chestClaimed : !mission || mission.claimed || mission.count < mission.target) {
    return null;
  }
  const claims = state.missionClaims[status.date] || [];
  state.missionClaims = { [status.date]: [...claims, id] };
  if (mission) {
    state.gems += mission.gems;
    return { gems: mission.gems };
  }
  const missing = items.filter(item => !state.inventory[item.id]);
  const pool = missing.length ? missing : items;
  const item = pool[Math.floor(random() * pool.length)];
  state.gems += 12;
  state.bonusTickets += 1;
  return { ...installItem(state, item), gems: 12 };
}

export function scoreRush(outcomes) {
  let combo = 0;
  let score = 0;
  for (const outcome of Object.values(outcomes)) {
    combo = outcome.correct ? combo + 1 : 0;
    if (combo) score += 10 + Math.min(combo - 1, 5) * 5;
  }
  return score;
}

export function rushRank(score) {
  if (score >= 120) return 'S';
  if (score >= 70) return 'A';
  if (score >= 35) return 'B';
  return 'C';
}
