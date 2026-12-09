import { moveLabels } from './battle.js';

const pitches = {
  toggle: [660, 990],
  correct: [520, 660, 780],
  combo: [523, 659, 784, 1047, 1318],
  miss: [294, 220],
  attack: [156, 235, 470, 720],
  critical: [156, 330, 494, 740, 990],
  dragon: [164, 130, 82, 62],
  frost: [784, 622, 466, 311],
  shield: [294, 440, 587],
  start: [280, 420, 560],
  stop: [520],
  reveal: [523, 659, 784, 1047, 1318],
  jackpot: [392, 494, 587, 784, 988, 1175, 1568],
  upgrade: [440, 554, 659, 880]
};

let audio;
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');

export function sound(cue, enabled) {
  if (!enabled) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio ||= new Audio();
    const play = () => {
      const start = audio.currentTime;
      const step = cue === 'jackpot' ? 0.095 : 0.070;
      pitches[cue].forEach((frequency, index) => {
        const time = start + index * step;
        const tone = audio.createOscillator();
        const volume = audio.createGain();
        tone.type = cue === 'attack' ? 'triangle' : 'sine';
        tone.frequency.setValueAtTime(frequency, time);
        volume.gain.setValueAtTime(.001, time);
        volume.gain.exponentialRampToValueAtTime(.14, time + .016);
        volume.gain.exponentialRampToValueAtTime(.001, time + .16);
        tone.connect(volume).connect(audio.destination);
        tone.start(time);
        tone.stop(time + .17);
      });
    };
    if (audio.state === 'running') play();
    else audio.resume().then(play).catch(() => {});
  } catch {
    // Sound is optional on browsers without Web Audio.
  }
}

export function particles(count = 18) {
  return `<span class="burst" aria-hidden="true">${Array.from({ length: count }, (_, i) => {
    const angle = i * Math.PI * 2 / count;
    const distance = 68 + (i % 5) * 18;
    return `<i style="--dx:${Math.cos(angle) * distance}px;--dy:${Math.sin(angle) * distance}px;--delay:${(i % 4) * 26}ms;--hue:${i % 2 ? 48 : 297}"></i>`;
  }).join('')}</span>`;
}

export function animateAnswer({ correct, combo, xp, leveled, bonusGems }, displaySound) {
  const anchor = document.querySelector('.answer.is-correct');
  const fever = correct && combo >= 3;
  sound(correct ? (fever || leveled ? 'combo' : 'correct') : 'miss', displaySound);
  if (!correct || !anchor) return;
  anchor.classList.add('reward-hit');
  const banner = document.createElement('span');
  banner.className = `impact-text ${fever || leveled ? 'impact-big' : ''}`;
  banner.setAttribute('aria-hidden','true');
  banner.innerHTML = `<b>${leveled ? 'LEVEL UP' : fever ? combo + ' COMBO' : '正解！'}</b><small>+${xp} XP${bonusGems ? ' · +' + bonusGems + 'ジェム' : ''}</small>${particles(fever || leveled ? 24 : 12)}`;
  anchor.append(banner);
  setTimeout(() => {
    banner.remove();
    anchor.classList.remove('reward-hit');
  }, 1350);
}

export function animateBattle(scene, move, displaySound) {
  if (!scene || !move) return;
  const { kind, damage, dragonBefore } = move;
  const heroAttack = kind === 'strike' || kind === 'critical';
  sound(heroAttack ? (kind === 'critical' ? 'critical' : 'attack') :
    kind === 'guard' ? 'shield' : kind === 'frost' ? 'frost' : 'dragon', displaySound);
  if (motionQuery.matches) return;

  scene.dataset.move = kind;
  const target = scene.querySelector(heroAttack ? '.dragon-fighter' : '.player-fighter');
  const number = document.createElement('span');
  number.className = 'battle-damage';
  number.setAttribute('aria-hidden', 'true');
  number.innerHTML = `<strong>${damage ? '−' + damage : 'BLOCK'}</strong><small>${moveLabels[kind]}</small>`;
  target.append(number);
  if (heroAttack) {
    const bar = scene.querySelector('.dragon-meter > span');
    bar.animate?.([
      { width: `${dragonBefore / Number(bar.parentElement.getAttribute('aria-valuemax')) * 100}%` },
      { width: bar.style.width }
    ], { duration: 550, easing: 'cubic-bezier(.21, .6, .25, 1)' });
  }
  setTimeout(() => {
    number.remove();
    delete scene.dataset.move;
  }, 1050);
}

export function openReels(dialog, values, reveal, displaySound) {
  const stops = [...dialog.querySelectorAll('[data-stop]')];
  const outputs = [...dialog.querySelectorAll('[data-reel]')];
  const timers = [];
  const frames = [];
  let completed = 0;

  function finishReel(index) {
    if (stops[index].disabled) return;
    clearTimeout(timers[index]);
    clearInterval(frames[index]);
    stops[index].disabled = true;
    stops[index].textContent = '✓';
    outputs[index].textContent = '+' + values[index];
    outputs[index].parentElement.classList.remove('rolling');
    outputs[index].parentElement.classList.add('landed');
    sound('stop', displaySound);
    completed += 1;
    if (completed === values.length) timers.push(setTimeout(finish, motionQuery.matches ? 0 : 220));
  }

  function cleanup() {
    timers.forEach(timer => clearTimeout(timer));
    frames.forEach(timer => clearInterval(timer));
    dialog.removeEventListener('cancel', cancel);
    dialog.removeEventListener('close', cleanup);
  }

  function finish() {
    cleanup();
    if (dialog.open) reveal();
  }

  function cancel(event) {
    event.preventDefault();
    finish();
  }

  dialog.addEventListener('cancel', cancel);
  dialog.addEventListener('close', cleanup, { once: true });
  dialog.querySelector('[data-skip]').addEventListener('click', finish, { once: true });
  sound('start', displaySound);
  stops.forEach((button, index) => {
    button.addEventListener('click', () => finishReel(index));
    if (!motionQuery.matches) {
      frames[index] = setInterval(() => {
        outputs[index].textContent = '+' + (1 + Math.floor(Math.random() * 11));
      }, 65 + 13 * index);
    }
    timers[index] = setTimeout(() => finishReel(index), motionQuery.matches ? 0 : 1150 + 650 * index);
  });
}
