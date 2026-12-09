export const dragons = {
  thunder: { id: 'thunder', name: '紫電竜', hp: 8, breath: '火炎', attack: 'flame', art: '/assets/battle-dragon.webp', trophy: '紫電の竜像' },
  frost: { id: 'frost', name: '氷牙竜', hp: 10, breath: '氷撃', attack: 'frost', art: '/assets/battle-frost.webp', trophy: '氷牙の竜像' }
};

export const dragonFor = battle => battle?.dragonId === 'frost' ? dragons.frost : dragons.thunder;
export const playerMaxHP = 3;
export const battleRounds = 5;

export function newBattle(dragonId) {
  const dragon = dragonFor({ dragonId });
  return { dragonId: dragon.id, dragonHP: dragon.hp, playerHP: playerMaxHP, chain: 0, guard: 'ready', last: null };
}

export function armGuard(battle) {
  if (battle.guard !== 'ready' || battle.playerHP === 0 || battle.dragonHP === 0) return false;
  battle.guard = 'armed';
  return true;
}

export function battleTurn(battle, correct) {
  if (battle.playerHP === 0 || battle.dragonHP === 0) return null;
  const dragonBefore = battle.dragonHP;
  const playerBefore = battle.playerHP;
  let kind;
  let damage;

  if (correct) {
    battle.chain += 1;
    kind = battle.chain === 3 ? 'critical' : 'strike';
    damage = Math.min(dragonBefore, kind === 'critical' ? 4 : 2);
    battle.dragonHP -= damage;
  } else {
    battle.chain = 0;
    if (battle.guard === 'armed') {
      kind = 'guard';
      damage = 0;
      battle.guard = 'spent';
    } else {
      const dragon = dragonFor(battle);
      kind = dragonBefore <= dragon.hp / 2 ? dragon.attack : 'counter';
      damage = Math.min(playerBefore, kind === 'counter' ? 1 : 2);
      battle.playerHP -= damage;
    }
  }
  battle.last = { kind, damage, dragonBefore, playerBefore };
  return battle.last;
}

export function battleResult(battle, answers, rounds = battleRounds) {
  if (battle.dragonHP === 0) return 'win';
  if (battle.playerHP === 0 || answers >= rounds) return 'loss';
  return null;
}

export const moveLabels = {
  strike: '斬撃',
  critical: '会心の一撃',
  counter: 'ドラゴンの反撃',
  flame: 'ドラゴンの火炎',
  frost: 'ドラゴンの氷撃',
  guard: 'ガード成功'
};
