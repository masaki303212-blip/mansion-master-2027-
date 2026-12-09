import icons from './icons.js';
import { supabaseUrl, supabaseKey } from './config.js';
import { topics, items, stages, initialState, japanDate, level, applyAnswer, studyStats, reviewQueue, buildQueue, spinBalance, claimSpin } from './game.js';
import { particles, sound, openReels, animateAnswer } from './arcade.js';

const storageKey = 'mansion-master-2027-v1';
const main = document.querySelector('#main');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const modes = {
  quiz: ['一問一答', 'BookOpen', 'purple', '過去問を中心に、1問ずつ学習'],
  review: ['復習', 'RotateCcw', 'mint', '苦手な問題を、最適なタイミングで'],
  boss: ['ボス戦', 'Swords', 'pink', '5問に挑戦。4問正解でボス撃破！'],
  mock: ['模擬試験', 'ClipboardList', 'blue', 'タイマー付きで実力チェック'],
  gacha: ['ごほうびスロット', 'Gift', 'gold', '3つのリールでアイテムとジェムを獲得'],
  stats: ['学習データ', 'ChartNoAxesColumnIncreasing', 'purple', '分野別の正答率と学習履歴']
};
const reelSymbols = [['Gem', 'ジェム'], ['Zap', 'ボーナス'], ['Star', 'スター']];
const tabs = {
  home: ['ホーム', 'House'], quiz: ['学習', 'BookOpen'], review: ['復習', 'RotateCcw'],
  mansion: ['マイマンション', 'Building2'], stats: ['成績', 'ChartNoAxesColumnIncreasing']
};
const activeModes = { quiz: '一問一答', review: '復習', boss: 'ボス戦', mock: '模擬試験' };
const defaultFilters = { exam: 'all', topic: 'all', source: 'all', archive: false };
const examNames = ['マンション管理士', '管理業務主任者'];
let filters = { ...defaultFilters };
let state = loadState();
let questions = [];
let bankReady = false;
let onlineBank = false;
let timer;
let toastTimer;

function loadState() {
  try {
    return { ...initialState(), ...JSON.parse(localStorage.getItem(storageKey)) };
  } catch {
    return initialState();
  }
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    notify('端末の容量やブラウザの設定により、学習履歴を保存できませんでした。');
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, letter => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[letter]);
}

function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`;
}

const chip = (name, color, size = 22) => `<span class="icon-chip ${color}">${icon(name, size)}</span>`;
const routeLink = (target, label, classes = '', trailing = '') => `<a class="${classes}" href="#${target}">${label}${trailing ? icon(trailing, 18) : ''}</a>`;
const action = (name, label, classes = 'button primary', disabled = false) => `<button type="button" class="${classes}" data-action="${name}"${disabled ? ' disabled' : ''}>${label}</button>`;
const progress = (value, label) => `<div class="progress" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}"><span style="width:${value}%"></span></div>`;

function route() {
  const name = location.hash.slice(1);
  return Object.hasOwn(tabs, name) || Object.hasOwn(modes, name) || ['play', 'results'].includes(name) ? name : 'home';
}

function go(name) {
  if (route() === name) render();
  else location.hash = name === 'home' ? '' : name;
}

function notify(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3800);
}

function renderChrome(page) {
  document.querySelector('#header').innerHTML = `
    <a href="#" class="brand" aria-label="マンションマスター ホーム">
      <span class="brand-icon">${icon('Building2', 24)}</span>
      <span>マンションマスター <small>2027</small></span>
    </a>
    <div class="header-actions">
      <a href="#gacha" class="gem-pill" aria-label="所持ジェム ${state.gems}">${icon('Gem', 18)} <strong>${state.gems}</strong></a>
      <button class="settings sound-control" type="button" data-action="sound" aria-label="効果音" aria-pressed="${Boolean(state.sound)}" title="${state.sound ? '効果音オン' : '効果音オフ'}">${icon(state.sound ? 'Volume2' : 'VolumeX', 19)}</button>
      <button class="settings" data-action="settings" aria-label="設定とアプリ情報">${icon('Settings', 20)}</button>
    </div>`;
  const selected = ['play','results'].includes(page) ? (state.active?.mode === 'review' ? 'review' : 'quiz')
    : ['boss','mock'].includes(page) ? 'quiz' : page === 'gacha' ? 'mansion' : page;
  document.querySelector('#nav').innerHTML = Object.entries(tabs).map(([key, [label, symbol]]) => `
    <a href="${key === 'home' ? '#' : '#' + key}" ${selected === key ? 'aria-current="page"' : ''}>
      <span>${icon(symbol, 21)}</span><b>${label}</b>
    </a>`).join('');
}

function home() {
  const { today, streak } = studyStats(state);
  const due = reviewQueue(questions, state, 'due').length;
  const streakText = streak ? 'この調子で続けよう' : '今日からスタート';
  const goal = Math.min(100, today * 10);
  return `
    <section class="hero">
      <img class="hero-image" src="/assets/mansion.webp" alt="">
      <span class="hero-orbit orbit-one"></span><span class="hero-orbit orbit-two"></span>
      <span class="hero-sparkle first">${icon('Sparkles',22)}</span><span class="hero-sparkle second">${icon('Sparkles',15)}</span>
      <div class="hero-copy">
        <div class="hero-tag">${icon('Sparkles', 15)} 2027年度 ダブル合格へ</div>
        <h1>学んで育てる、<br>合格マンション。</h1>
        <p>マンション管理士・管理業務主任者<br class="mobile-break">のダブル合格をめざそう。</p>
        ${action('quick', '学習をはじめる ' + icon('ArrowRight', 18))}
      </div>
    </section>
    <section class="status-grid" aria-label="今日の学習状況">
      <div class="stat-card">
        ${chip('Zap', 'purple')}<div class="stat-detail"><div class="stat-label">レベル</div>
        <div class="stat-value">Lv. ${level(state)}</div>${progress(state.xp % 100, 'レベルアップまでの経験値')}
        <div class="stat-note">${state.xp % 100} / 100 XP</div></div>
      </div>
      <div class="stat-card">
        ${chip('Flame', 'peach')}<div class="stat-detail"><div class="stat-label">連続学習</div>
        <div class="stat-value">${streak} <small>日</small></div><div class="stat-note streak-note">${streakText}</div></div>
      </div>
      <div class="stat-card">
        ${chip('Target', 'mint')}<div class="stat-detail"><div class="stat-label">今日の目標</div>
        <div class="stat-value">${today} <small>/ 10 問</small></div>${progress(goal, '今日の目標の進捗')}
        <div class="stat-note">${today >= 10 ? '目標達成！' : '毎日の積み重ねを応援'}</div></div>
      </div>
    </section>
    ${arcadeEntrance()}
    <section class="mode-section" aria-labelledby="mode-title">
      <div class="section-heading"><div><h2 id="mode-title">学習メニュー</h2><p>今日の学びを選ぼう</p></div></div>
      <div class="mode-grid">${Object.entries(modes).map(([key, row]) => key === 'gacha' ? modeCard('mansion', ['マンション育成', 'Building2', 'gold', 'ジェムとアイテムでグレードアップ']) : modeCard(key, row, key === 'review' && due ? `${due}問` : '')).join('')}</div>
    </section>`;
}

function arcadeEntrance() {
  const { tickets, charge, goal } = spinBalance(state);
  const available = tickets + Number(state.drawDay !== japanDate());
  const message = available ? `今すぐ回せる · ${available}回` : `正解でチャージ · ${charge}/${goal}`;
  return `<a class="arcade-entrance" href="#gacha">
    <span class="mini-reels" aria-hidden="true">${reelSymbols.map(([name]) => `<i>${icon(name,18)}</i>`).join('')}</span>
    <span><strong>ごほうびスロット</strong><small>${message}</small></span>
    ${icon('ChevronRight',20)}
  </a>`;
}

function modeCard(key, [label, symbol, color, description], badge = '') {
  return `<a class="mode-card" href="#${key}">
    ${chip(symbol, color, 23)}
    <span class="mode-text"><strong>${label} ${badge ? `<span class="mode-badge">${badge}</span>` : ''}
      </strong><small>${description}</small></span>
    <span class="card-arrow">${icon('ChevronRight', 17)}</span>
  </a>`;
}

function screen(title, description, symbol, color, body) {
  return `<section class="screen">
    ${routeLink('home', icon('ArrowLeft', 16) + ' ホーム', 'back-link')}
    <div class="screen-title">${chip(symbol, color, 26)}<div><h1>${title}</h1><p>${description}</p></div></div>
    ${body}
  </section>`;
}

function options(label, name, values) {
  return `<label class="field"><span>${label}</span><select name="${name}">${values.map(([key, text]) =>
    `<option value="${escapeHtml(key)}"${filters[name] === key ? ' selected' : ''}>${text}</option>`).join('')}</select></label>`;
}

function setup(mode) {
  const [title, symbol, color, description] = modes[mode];
  const mock = mode === 'mock';
  const boss = mode === 'boss';
  const config = (state.active?.mode === mode && !state.active.done)
    ? `<div class="resume panel">${icon('Clock', 20)} <span>進行中のセッションがあります。</span>${action('resume', '続きから', 'button secondary')}</div>` : '';
  return screen(title, description, symbol, color, `${config}
    ${boss ? battleScene() : ''}
    <form class="panel form-panel" data-mode="${mode}" id="setup">
      <h2>${boss ? '管理の守護者に挑戦' : '出題設定'}</h2>
      <p class="muted">${mock ? '20問・48分の短縮模試です。解説は提出後に表示します。' :
        boss ? '正解するとボスのHPが減少します。4回ダメージを与えて、討伐報酬のジェムを獲得しましょう。' :
        '1セット最大10問。解答するたびに解説と復習の予定を確認できます。'}</p>
      <div class="filter-grid">
        ${options('試験', 'exam', [['all', '両方の試験'], ...examNames.map(name => [name, name])])}
        ${options('分野', 'topic', [['all', 'すべての分野'], ...Object.entries(topics)])}
        ${options('問題の種類', 'source', [['all', 'すべての問題'], ['official','公式過去問・改題'], ['original','オリジナル']])}
      </div>
      <label class="check-field"><input name="archive" type="checkbox" ${filters.archive ? 'checked' : ''}>旧年度の法令問題も含める</label>
      <div class="form-footer"><span class="muted" id="pool-count" aria-live="polite"></span>
      <button type="submit" class="button primary">${mock ? '模擬試験を開始' : boss ? 'ボスに挑む' : '問題を解く'} ${icon('ArrowRight', 18)}</button></div>
    </form>`);
}

function review() {
  const due = reviewQueue(questions, state, 'due').length;
  const weak = reviewQueue(questions, state, 'weak').length;
  const future = Object.values(state.review).filter(row => row.due > Date.now()).sort((a,b) => a.due - b.due)[0];
  const date = future ? new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tokyo' }).format(future.due) : '';
  return screen('復習', '思い出すタイミングを見逃さない。', 'RotateCcw', 'mint', `
    ${state.active?.mode === 'review' && !state.active.done ? `<div class="resume panel">${icon('Clock', 20)} <span>進行中の復習があります。</span>${action('resume', '続きから', 'button secondary')}</div>` : ''}
    <div class="two-grid">
      <article class="panel feature">${chip('CalendarDays','mint')}<h2>予定された復習</h2><p class="muted">正解を重ねると、次の復習までの間隔が伸びます。</p><strong class="feature-number">${due} <small>問</small></strong>${action('due', '復習をはじめる', 'button primary', !due)}</article>
      <article class="panel feature">${chip('Target','peach')}<h2>苦手問題</h2><p class="muted">最後に間違えた問題を、今すぐ解き直せます。</p><strong class="feature-number">${weak} <small>問</small></strong>${action('weak', '苦手を克服する', 'button secondary', !weak)}</article>
    </div>
    <div class="panel note-panel">${icon('Info',20)}<div><strong>${future ? '次回の復習予定' : '復習のしくみ'}</strong><p>${future ? date + '（日本時間）' : '初回正解の翌日から、3・7・14・30・60日へ。間違えた問題は10分後の復習に追加されます。'}</p></div></div>`);
}

function gacha() {
  const ready = state.drawDay !== japanDate();
  const { tickets, charge, goal } = spinBalance(state);
  const last = items.find(item => item.id === state.lastSpin?.itemId);
  return screen('ごほうびスロット', 'リールを止めて、アイテムとジェムをゲット。', 'Gift', 'gold', `
    <section class="slot-machine" tabindex="-1" aria-label="スロット操作">
      <img class="slot-backdrop" src="/assets/slot-arena.webp" alt="">
      <div class="slot-machine-copy">
        <div class="slot-machine-reels" aria-hidden="true">${reelSymbols.map(([name]) => `<i>${icon(name,30)}</i>`).join('')}</div>
        <div class="slot-buttons">
          ${action('draw', icon('Gift', 19) + (ready ? ' 無料で1回引く' : ' 本日の無料分は使用済み'), 'button slot-spin', !ready)}
          ${action('ticket-spin', icon('Zap', 19) + ` 獲得した券で回す · ${tickets}枚`, 'button slot-ticket', !tickets)}
        </div>
        <div class="slot-charge"><span>正解チャージ</span><span>${charge} / ${goal} 問</span></div>
        ${progress(Math.floor(charge * 100 / goal), 'スロット券までの正解チャージ')}
        <p>3問正解で1枚。無料分は毎日0:00（日本時間）に更新。</p>
        ${last ? `<p class="slot-last">前回の獲得　${last.name} · +${state.lastSpin.gems}ジェム</p>` : ''}
      </div>
    </section>
    <div class="section-heading"><div><h2>アイテム図鑑</h2><p>${Object.keys(state.inventory).length} / ${items.length} 種類を収集</p></div></div>
    ${collection()}`);
}

function showSpin(reward) {
  dialog.classList.add('arcade-dialog');
  dialog.setAttribute('aria-labelledby', 'arcade-title');
  dialog.innerHTML = `<section class="slot-scene">
    <h2 id="arcade-title">リールを止めろ！</h2>
    <div class="slot-reels">${reelSymbols.map(([name, label], index) => `<div class="slot-column">
      <div class="slot-window rolling">${icon(name,24)}<strong data-reel aria-hidden="true">+?</strong></div>
      <button type="button" data-stop aria-label="${label}のリールを止める">${index + 1} STOP</button>
    </div>`).join('')}</div>
    <button type="button" class="slot-skip" data-skip>結果を見る</button>
  </section>`;
  dialog.showModal();
  dialog.addEventListener('close', () => {
    dialog.classList.remove('arcade-dialog');
    dialog.removeAttribute('aria-labelledby');
    if (route() === 'gacha') {
      render();
      main.querySelector('.slot-machine')?.focus({ preventScroll: true });
    }
  }, { once: true });
  openReels(dialog, reward.reelValues, () => {
    const item = items.find(row => row.id === reward.itemId);
    dialog.innerHTML = `<section class="slot-scene slot-result ${reward.tier}">
      <div class="slot-reward-icon">${chip(item.icon,item.color,45)}${particles(28)}</div>
      <h2 id="arcade-title">${reward.tier === 'jackpot' ? 'ジャックポット！' : item.rarity + '獲得！'}</h2>
      <strong class="slot-item-name">${item.name}</strong>
      <div class="slot-payout">${reward.reelValues.map(value => `<span>+${value}</span>`).join('')}</div>
      <p class="slot-total">${icon('Gem',24)} +${reward.gems} ジェム</p>
      ${action('close', '受け取る', 'button slot-spin')}
    </section>`;
    sound(reward.tier === 'jackpot' ? 'jackpot' : 'reveal', state.sound);
    dialog.querySelector('[data-action="close"]').focus();
  }, state.sound);
}

function collection() {
  return `<div class="collection">${items.map(item => `
    <article class="panel item-card ${state.inventory[item.id] ? '' : 'unowned'}">
      ${chip(item.icon, item.color, 25)}<strong>${item.name}</strong>
      <small>${state.inventory[item.id] ? `${item.rarity} · ×${state.inventory[item.id]}` : '未入手'}</small>
    </article>`).join('')}</div>`;
}

function mansion() {
  const next = stages[state.stage + 1];
  const cost = 15 * (state.stage + 1);
  const owned = items.filter(item => state.inventory[item.id]);
  return screen('マイマンション', '学習で集めたジェムとアイテムでマンションを育てよう。', 'Building2', 'purple', `
    <div class="panel mansion-panel">
      <div class="mansion-art stage-${state.stage}">
        <img src="/assets/mansion.webp" alt="マイマンションの外観">
        <div class="decorations">${owned.map(item => `<span title="${item.name}">${chip(item.icon,item.color,19)}</span>`).join('')}</div>
      </div>
      <div class="mansion-info"><span class="hero-tag">${icon('Building2',15)} グレード ${state.stage + 1}</span>
      <h2>${stages[state.stage]}</h2>
      <p class="muted">${next ? '次のグレード：' + next : '最高グレードに到達しました！'}</p>
      ${next ? action('upgrade', icon('Hammer',18) + ` グレードアップ · ${cost}ジェム`, 'button primary', state.gems < cost) : ''}
      ${next && state.gems < cost ? `<p class="fine">あと ${cost - state.gems} ジェム。クイズに正解すると3ジェム獲得。</p>` : ''}</div>
    </div>
    <div class="section-heading"><div><h2>コレクション</h2><p>入手したアイテムはマンションに飾られます。</p></div>${routeLink('gacha', '無料ガチャ', 'text-link', 'ChevronRight')}</div>
    ${collection()}`);
}

function stats() {
  const count = state.attempts.length;
  const hits = state.attempts.filter(a => a.correct).length;
  const dateFormat = new Intl.DateTimeFormat('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' });
  return screen('学習データ', '解答の記録はこの端末に自動保存されます。', 'ChartNoAxesColumnIncreasing', 'purple', `
    <div class="summary-grid">
      <div class="panel summary-tile"><small>累計解答</small><strong>${count}<span> 問</span></strong></div>
      <div class="panel summary-tile"><small>全体の正答率</small><strong>${count ? Math.round(100*hits/count) + '%' : '—'}</strong></div>
      <div class="panel summary-tile"><small>最高コンボ</small><strong>${state.best}<span> 連続</span></strong></div>
    </div>
    <div class="panel results-panel"><h2>分野別の正答率</h2>
      ${Object.entries(topics).map(([key,label]) => {
        const rows = state.attempts.filter(a => a.topic === key);
        const correct = rows.filter(a => a.correct).length;
        const percent = rows.length ? Math.round(correct*100/rows.length) : 0;
        return `<div class="topic-stat"><div><strong>${label}</strong><span>${rows.length ? `${percent}% · ${correct}/${rows.length}問` : '未学習'}</span></div>${progress(percent, label + 'の正答率')}</div>`;
      }).join('')}
    </div>
    <div class="panel results-panel"><h2>最近の解答</h2>
      ${count ? `<ul class="history">${state.attempts.slice(-15).reverse().map(row => {
        const q = questions.find(q => q.id === row.id);
        return `<li>${chip(row.correct ? 'Check' : 'X', row.correct ? 'mint' : 'pink',18)}<div><strong>${escapeHtml(q?.prompt || topics[row.topic] || '過去の問題')}</strong><small>${activeModes[row.mode]} · ${dateFormat.format(row.time)}</small></div></li>`;
      }).join('')}</ul>` : `<p class="muted">まだ解答履歴がありません。</p>${routeLink('quiz', '一問一答へ', 'button secondary', 'ArrowRight')}`}
    </div>`);
}

const getQuestion = id => questions.find(q => q.id === id);
const toPercent = (number, total) => total ? Math.round(number * 100 / total) : 0;

function sourceBadge(q) {
  return q.source ? `<span class="badge purple">公式過去問・改題</span>` : '<span class="badge mint">オリジナル</span>';
}

function explanation(q, selected, outcome = {}) {
  const correct = selected === q.answer;
  return `<article class="explanation ${correct ? 'success' : 'incorrect'}">
    <h3>${icon(correct ? 'CircleCheck' : 'Info', 20)} ${correct ? '正解！' : selected === null ? '未解答' : '不正解'} ${outcome.xp ? `<span class="reward">+${outcome.xp} XP</span>` : ''}</h3>
    <p><strong>正解　${escapeHtml(q.options[q.answer])}</strong></p>
    <p>${escapeHtml(q.explanation)}</p>
    ${q.source ? `<p class="fine">${escapeHtml(q.source.agency)}　${escapeHtml(q.source.label)} ${escapeHtml(q.source.exam)}試験 問${q.source.number} 改題<br>
    <a target="_blank" rel="noopener" href="${escapeHtml(q.source.url)}">公式問題 ${icon('ExternalLink',13)}</a>
    <a target="_blank" rel="noopener" href="${escapeHtml(q.source.answers)}">公式正答 ${icon('ExternalLink',13)}</a></p>` : ''}
  </article>`;
}

function battleScene(hp = 4) {
  return `<div class="battle-scene">
    <img src="/assets/guardian.webp" alt="">
    <div class="battle-hud">
      <span>${icon('Swords',17)} ボス戦</span>
      <strong>管理の守護者</strong>
      <div class="battle-hp"><b>HP</b>${progress(hp * 25, 'ボスのHP')}<span>${hp} / 4</span></div>
    </div>
  </div>`;
}

function play() {
  const active = state.active;
  if (!active || active.done) return emptyPlay();
  const q = getQuestion(active.ids[active.index]);
  if (!q) return emptyPlay();
  const mock = active.mode === 'mock';
  const boss = active.mode === 'boss';
  const selected = active.answers[q.id];
  const revealed = !mock && selected !== undefined;
  const hitCount = Object.values(active.outcomes).filter(item => item.correct).length;
  const doneCount = Object.keys(active.answers).length;
  const { charge, goal, tickets } = spinBalance(state);
  return `<section class="screen quiz-screen">
    <button class="back-link" data-action="pause">${icon('ArrowLeft',16)} 中断する</button>
    <div class="quiz-meta"><span class="hero-tag">${icon(modes[active.mode][1],16)} ${activeModes[active.mode]}</span>
      ${mock ? `<span class="clock">${icon('Clock',19)} <strong id="timer">${formatTime(active.deadline - Date.now())}</strong></span>` :
        `<span class="combo ${state.combo >= 3 ? 'combo-fever' : ''}">${icon('Flame',19)} ${state.combo} コンボ${state.combo >= 3 ? ' · FEVER' : ''}</span>`}</div>
    ${boss ? battleScene(Math.max(0, 4 - hitCount)) : ''}
    ${mock ? '' : `<a href="#gacha" class="quiz-slot-link">${icon('Gift',15)} スロット券 <b>${tickets}枚</b><span>チャージ ${charge}/${goal}</span></a>`}
    <div class="quiz-progress"><span>問題 ${active.index + 1} / ${active.ids.length}</span><span>${doneCount}問解答済み</span></div>
    ${progress(toPercent(doneCount, active.ids.length), '解答の進捗')}
    <article class="panel question-panel">
      <div class="question-tags">${sourceBadge(q)}<span class="badge gray">${topics[q.topic]}</span>
      ${q.status === 'historical' ? '<span class="badge peach">旧年度基準</span>' : ''}
      ${q.source ? `<small title="出題基準日 ${escapeHtml(q.asOf)}">${escapeHtml(q.source.label)}・${escapeHtml(q.source.exam)}</small>` : ''}</div>
      <h1 tabindex="-1">${escapeHtml(q.prompt)}</h1>
      <div class="answer-list">${q.options.map((word, index) => {
        const className = revealed && index === q.answer ? ' is-correct' : selected === index ? (revealed ? ' is-wrong' : ' is-selected') : '';
        const marker = revealed && index === q.answer ? icon('Check', 19) : revealed && selected === index ? icon('X',18) : '';
        return `<button class="answer${className}" data-action="answer" data-choice="${index}" ${revealed ? 'disabled' : ''} aria-pressed="${selected === index}">
          <span>${['A','B','C','D'][index]}</span><strong>${escapeHtml(word)}</strong>${marker}
        </button>`;
      }).join('')}</div>
      ${revealed ? explanation(q, selected, active.outcomes[q.id]) : ''}
      <div class="quiz-actions">
      ${mock ? action('prev', icon('ArrowLeft',16) + ' 前の問題', 'button secondary', active.index === 0) : ''}
      ${active.index < active.ids.length - 1 ? action('next','次の問題 ' + icon('ArrowRight',18),'button primary',!mock && !revealed) :
        action('finish', mock ? '採点する' : '結果を見る ' + icon('ArrowRight',18), 'button primary', !mock && !revealed)}
      ${mock && active.index < active.ids.length - 1 ? action('finish','途中提出','button plain') : ''}
      </div>
      ${mock ? `<div class="question-index" aria-label="問題一覧">${active.ids.map((id,index) => `<button data-action="jump" data-index="${index}" aria-label="問題 ${index+1}" aria-current="${index===active.index}" class="${active.answers[id] !== undefined ? 'answered' : ''}">${index+1}</button>`).join('')}</div>` : ''}
    </article>
  </section>`;
}

function emptyPlay() {
  return screen('学習をはじめよう','学習メニューから問題を選べます。','BookOpen','purple',
    `<div class="panel form-panel">${routeLink('quiz','一問一答へ','button primary','ArrowRight')}</div>`);
}

function results() {
  const active = state.active;
  if (!active?.done) return emptyPlay();
  const outcomes = Object.values(active.outcomes);
  const hits = outcomes.filter(a => a.correct).length;
  const xp = outcomes.reduce((sum, row) => sum + row.xp, 0);
  const boss = active.mode === 'boss';
  const heading = boss ? (hits >= 4 ? 'ボス撃破！' : 'もう一度挑戦！') : 'おつかれさまでした！';
  return screen('学習結果', activeModes[active.mode] + (active.timedOut ? ' · 制限時間終了' : ''), 'Trophy', 'gold', `
    <div class="panel result-hero ${boss && hits >= 4 ? 'battle-win' : ''}">${chip('Trophy','gold',32)}<h2>${heading}</h2>
      <strong>${hits} <small>/ ${active.ids.length} 問正解</small></strong>
      <p>${toPercent(hits,active.ids.length)}% · +${xp} XP${boss && hits >= 4 ? ' · 討伐報酬 +15ジェム' : ''}</p>
      <div>${routeLink('home','ホームへ','button secondary')}${routeLink(active.mode,'もう一度挑戦','button primary','ArrowRight')}</div>
    </div>
    <div class="panel results-panel"><h2>問題と解説</h2>
      ${active.ids.map((id,index) => {
        const q = getQuestion(id);
        if (!q) return '';
        const selected = active.answers[id] ?? null;
        return `<details class="result-detail"><summary><span class="${selected === q.answer ? 'text-green' : 'text-red'}">${icon(selected === q.answer ? 'Check' : 'X',17)}</span> 第${index+1}問 <span>${escapeHtml(q.prompt)}</span></summary>
          <div>${sourceBadge(q)}<p class="muted">あなたの解答　${selected === null ? '未解答' : escapeHtml(q.options[selected])}</p>${explanation(q, selected)}</div></details>`;
      }).join('')}
    </div>`);
}

function settings() {
  dialog.innerHTML = `<div class="dialog-inner"><div class="dialog-header"><h2>設定・アプリ情報</h2><button class="settings" data-action="close" aria-label="閉じる">${icon('X',20)}</button></div>
    <h3>${icon('Smartphone',19)} iPhoneに追加</h3><p>Safariでこのページを開き、共有ボタンから「ホーム画面に追加」を選び、「追加」を押します。</p>
    <h3>${icon('ShieldCheck',19)} 2027年度の法令対応</h3>
    <p>2026年4月施行の改正区分所有法を反映した問題を収録しています。2027年度試験の出題基準日・追加改正は公式発表後に確認が必要です。</p>
    <p><a href="https://laws.e-gov.go.jp/law/337AC0000000069" target="_blank" rel="noopener">区分所有法（e-Gov） ${icon('ExternalLink',14)}</a></p>
    <p>過去問の改題は出典と年度を明示しています。法令等は問題ごとの年度や基準日に従ってください。</p>
    <h3>${icon('Cloud',19)} 問題バンクと学習履歴</h3><p>${questions.length}問を収録。問題バンクは${onlineBank ? 'Supabaseから取得済み' : '端末で利用できる版を使用中'}です。解答履歴と収集アイテムはこのブラウザに自動保存されます。</p>
    <div class="source-links"><a href="https://www.mankan.org/kakomondai.html" target="_blank" rel="noopener">マンション管理士の公式問題 ${icon('ExternalLink',14)}</a>
    <a href="https://www.kanrikyo.or.jp/kanri/mondaiseikai/index.html" target="_blank" rel="noopener">管理業務主任者の公式問題 ${icon('ExternalLink',14)}</a></div>
    ${action('close','閉じる','button secondary')}
    </div>`;
  dialog.showModal();
}

function start(ids, mode) {
  if (!ids.length) return;
  if (state.active && !state.active.done && !window.confirm('進行中のセッションを終了して、新しいセットをはじめますか？')) return;
  state.active = { ids: ids.map(q => q.id), mode, index: 0, answers: {}, outcomes: {}, done: false,
    deadline: mode === 'mock' ? Date.now() + ids.length * 144_000 : null };
  save();
  go('play');
}

function finish(timedOut = false) {
  const active = state.active;
  if (!active || active.done) return;
  if (active.mode === 'mock') {
    for (const id of active.ids) {
      const question = getQuestion(id);
      if (question) active.outcomes[id] = applyAnswer(state, question, active.answers[id] ?? null, 'mock');
    }
  }
  if (active.mode === 'boss' && Object.values(active.outcomes).filter(row => row.correct).length >= 4) {
    state.gems += 15;
    state.bosses += 1;
    sound('jackpot', state.sound);
  }
  active.timedOut = timedOut;
  active.done = true;
  save();
  go('results');
}

function formatTime(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
}

function updateTimer() {
  const active = state.active;
  if (active?.mode !== 'mock' || active.done) return;
  if (Date.now() >= active.deadline) {
    finish(true);
    return;
  }
  const clock = document.querySelector('#timer');
  if (clock) clock.textContent = formatTime(active.deadline - Date.now());
}

function readFilters(form) {
  const data = new FormData(form);
  filters = { exam: data.get('exam'), topic: data.get('topic'), source: data.get('source'), archive: data.has('archive') };
  const count = buildQueue(questions, state, filters, Infinity).length;
  const min = form.dataset.mode === 'mock' ? 20 : form.dataset.mode === 'boss' ? 5 : 1;
  const info = form.querySelector('#pool-count');
  info.textContent = count >= min ? `対象 ${count} 問` : `対象 ${count} 問 · ${min}問以上必要です`;
  form.querySelector('[type=submit]').disabled = count < min;
}

function render() {
  const page = route();
  renderChrome(page);
  if (!bankReady && ['play','results','quiz','review','mock','boss'].includes(page)) return;
  const screens = { home, review, gacha, mansion, stats, play, results };
  main.innerHTML = screens[page] ? screens[page]() : setup(page);
  const form = document.querySelector('#setup');
  if (form) readFilters(form);
  clearInterval(timer);
  timer = setInterval(updateTimer, 1000);
  updateTimer();
}

main.addEventListener('change', event => {
  const form = event.target.closest('#setup');
  if (form) readFilters(form);
});

main.addEventListener('submit', event => {
  if (event.target.id !== 'setup') return;
  event.preventDefault();
  const mode = event.target.dataset.mode;
  const count = mode === 'mock' ? 20 : mode === 'boss' ? 5 : 10;
  const results = buildQueue(questions, state, filters, count);
  if (mode === 'quiz' || results.length === count) start(results, mode);
});

document.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  const what = button.dataset.action;
  const active = state.active;

  if (what === 'settings') settings();
  else if (what === 'close') dialog.close();
  else if (what === 'sound') {
    state.sound = !state.sound;
    save();
    sound('toggle', state.sound);
    button.setAttribute('aria-pressed', String(state.sound));
    button.title = state.sound ? '効果音オン' : '効果音オフ';
    button.innerHTML = icon(state.sound ? 'Volume2' : 'VolumeX', 19);
    notify(button.title);
  }
  else if (what === 'quick') {
    if (!bankReady) return go('quiz');
    if (active && !active.done) return go('play');
    start(buildQueue(questions, state, defaultFilters, 10), 'quiz');
  } else if (what === 'resume' && active) go('play');
  else if (what === 'due' || what === 'weak') start(reviewQueue(questions, state, what).slice(0,20), 'review');
  else if (what === 'pause' && active) go(active.mode);
  else if (what === 'answer' && active && !active.done) {
    const q = getQuestion(active.ids[active.index]);
    if (!q) return;
    const chosen = Number(button.dataset.choice);
    if (active.mode !== 'mock' && active.answers[q.id] !== undefined) return;
    if (active.mode === 'mock' && Date.now() >= active.deadline) return finish(true);
    const previousLevel = level(state);
    const previousTickets = active.mode === 'mock' ? 0 : spinBalance(state).tickets;
    active.answers[q.id] = chosen;
    if (active.mode !== 'mock') active.outcomes[q.id] = applyAnswer(state, q, chosen, active.mode);
    save();
    render();
    if (active.mode !== 'mock') {
      const outcome = active.outcomes[q.id];
      const damagingHit = active.mode === 'boss' && outcome.correct && Object.values(active.outcomes).filter(result => result.correct).length <= 4;
      animateAnswer({ ...outcome, combo: state.combo, boss: damagingHit, leveled: level(state) > previousLevel }, state.sound);
      if (spinBalance(state).tickets > previousTickets) notify('スロット券を1枚獲得！');
      const focus = damagingHit ? '.battle-scene' : '.explanation';
      main.querySelector(focus)?.scrollIntoView({ behavior: 'instant', block: 'nearest' });
    }
    else main.querySelector(`[data-choice="${chosen}"]`)?.focus({ preventScroll: true });
  } else if (active && ['next','prev','jump'].includes(what)) {
    active.index = what === 'jump' ? Number(button.dataset.index) : active.index + (what === 'next' ? 1 : -1);
    save();
    render();
    main.querySelector('h1')?.focus();
    window.scrollTo(0, 0);
  } else if (what === 'finish' && active) {
    if (active.mode === 'mock' && Object.keys(active.answers).length < active.ids.length &&
      !window.confirm('未解答の問題があります。提出しますか？')) return;
    finish();
  } else if (what === 'draw' || what === 'ticket-spin') {
    if (dialog.open) return;
    const reward = claimSpin(state, what === 'draw' ? 'daily' : 'ticket');
    if (!reward) return;
    save();
    render();
    showSpin(reward);
  } else if (what === 'upgrade') {
    const cost = 15 * (state.stage + 1);
    if (state.stage >= stages.length - 1 || state.gems < cost) return;
    state.gems -= cost;
    state.stage += 1;
    save();
    render();
    sound('upgrade', state.sound);
    const building = main.querySelector('.mansion-art');
    building.classList.add('mansion-upgrade');
    building.insertAdjacentHTML('beforeend', particles(24));
    notify(stages[state.stage] + 'にグレードアップ！');
  }
});

window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0,0);
  main.focus({ preventScroll: true });
});
window.addEventListener('storage', event => {
  if (event.key === storageKey) {
    state = loadState();
    render();
  }
});

function checkBank(rows) {
  return Array.isArray(rows) && rows.length > 0 && rows.every(q =>
    q && typeof q.id === 'string' && Object.hasOwn(topics, q.topic) && typeof q.prompt === 'string' &&
    Array.isArray(q.options) && q.options.length === 4 && typeof q.explanation === 'string' &&
    Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4 &&
    (!q.source || [q.source.url, q.source.answers].every(link =>
      typeof link === 'string' && /^https:\/\/(?:www\.mankan\.org|www\.kanrikyo\.or\.jp)\//.test(link))));
}

async function loadQuestions() {
  try {
    const local = await fetch('/questions.json').then(response => response.json());
    if (!checkBank(local)) throw new Error('Invalid question bank');
    questions = local;
  } catch {
    notify('問題を読み込めませんでした。通信を確認して再読み込みしてください。');
  }
  bankReady = true;
  render();
  try {
    const response = await fetch(supabaseUrl + '/rest/v1/mm2027_questions?select=content&order=id',
      { headers: { apikey: supabaseKey }, signal: AbortSignal.timeout(4500) });
    if (!response.ok) return;
    const remote = (await response.json()).map(row => row.content);
    if (!checkBank(remote)) return;
    const merged = new Map(questions.map(q => [q.id,q]));
    for (const q of remote) merged.set(q.id,q);
    questions = [...merged.values()];
    onlineBank = true;
    if (!['play','results'].includes(route())) render();
  } catch {
    // The bundled bank is also available offline.
  }
}

render();
loadQuestions();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
