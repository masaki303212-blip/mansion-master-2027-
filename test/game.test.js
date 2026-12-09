import test from 'node:test';
import assert from 'node:assert/strict';
import { questions } from '../scripts/questions.mjs';
import { applyAnswer, buildQueue, initialState, japanDate, level, reviewQueue, studyStats, spinBalance, claimSpin, mansionStage, missionStatus, claimMission, dailyQuestionSet, claimChallengePrize, freeSpinsLeft, quickQuestionSet } from '../public/game.js';

import { newBattle, armGuard, battleTurn, battleResult } from '../public/battle.js';

const day = 86_400_000;
const now = Date.parse('2026-12-09T14:59:00Z');
const question = questions[0];

test('an incorrect answer resets combo and adds immediate weak review and a delayed review', () => {
  const state = initialState();
  applyAnswer(state, question, question.answer, 'quiz', now);
  const wrong = (question.answer + 1) % 4;
  applyAnswer(state, question, wrong, 'quiz', now + 1000);
  assert.equal(state.combo, 0);
  assert.equal(state.best, 1);
  assert.equal(state.gems, 3);
  assert.deepEqual(reviewQueue(questions, state, 'weak', now), [question]);
  assert.deepEqual(reviewQueue(questions, state, 'due', now), []);
  assert.deepEqual(reviewQueue(questions, state, 'due', now + 601_000), [question]);
});

test('successive correct reviews widen intervals and increase experience and combo', () => {
  const state = initialState();
  for (const [daysSince, daysNext] of [[0,1],[1,3],[4,7],[11,14],[25,30],[55,60]]) {
    const answeredAt = now + daysSince * day;
    applyAnswer(state, question, question.answer, 'review', answeredAt);
    assert.equal(state.review[question.id].due, answeredAt + daysNext * day);
  }
  assert.equal(state.best, 6);
  assert.ok(level(state) > 1);
  assert.equal(state.gems, 26);
});

test('the daily goal and learning streak change at midnight in Japan', () => {
  const state = initialState();
  applyAnswer(state, question, question.answer, 'quiz', now - day);
  applyAnswer(state, question, question.answer, 'quiz', now);
  assert.equal(japanDate(now), '2026-12-09');
  assert.deepEqual(studyStats(state, now), { today: 1, streak: 2 });
  assert.deepEqual(studyStats(state, now + 60_000), { today: 0, streak: 2 });
  assert.deepEqual(studyStats(state, now + 2*day), { today: 0, streak: 0 });
});

test('exam practice filters support both exams and exclude archived law by default', () => {
  for (const exam of ['マンション管理士', '管理業務主任者']) {
    const queue = buildQueue(questions, initialState(), { exam, source: 'all', topic: 'all', archive: false }, 20);
    assert.equal(queue.length, 20);
    assert.equal(new Set(queue.map(q => q.id)).size, 20);
    assert.ok(queue.every(q => q.status !== 'historical' && (!q.source || q.source.exam === exam)));
  }
});

test('a free spin and a ticket spin each preserve their payout and prevent repeat claims', () => {
  const state = initialState();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    applyAnswer(state, question, question.answer, 'quiz', now);
  }
  assert.deepEqual(spinBalance(state), { tickets: 1, charge: 0, goal: 3 });
  const daily = claimSpin(state, 'daily', now, () => .98);
  assert.equal(daily.tier, 'jackpot');
  assert.equal(daily.reelValues.reduce((sum, value) => sum + value, 0), daily.gems);
  assert.equal(freeSpinsLeft(state, now), 2);
  assert.equal(spinBalance(state).tickets, 1);
  const ticket = claimSpin(state, 'ticket', now, () => .5);
  assert.equal(ticket.tier, 'normal');
  assert.equal(state.gems, 12 + daily.gems + ticket.gems);
  assert.equal(state.inventory[daily.itemId], 1);
  assert.equal(state.inventory[ticket.itemId], 1);
  assert.equal(claimSpin(state, 'ticket', now), null);
  assert.deepEqual(state.lastSpin, ticket);
  assert.ok(claimSpin(state, 'daily', now, () => .2));
  assert.ok(claimSpin(state, 'daily', now, () => .2));
  assert.equal(claimSpin(state, 'daily', now), null);
  assert.equal(freeSpinsLeft(state, now + 60_000), 3);
  assert.ok(claimSpin(state, 'daily', now + 60_000, () => .8));
});

test('mansion appearance upgrades with installed items and retains previous manual upgrades', () => {
  const state = initialState();
  const first = claimSpin(state, 'daily', now, () => .2);
  assert.deepEqual([first.isNew, first.before, first.after], [true, 0, 1]);
  assert.equal(mansionStage(state), 1);
  const duplicate = claimSpin(state, 'daily', now + day, () => .2);
  assert.deepEqual([duplicate.isNew, duplicate.before, duplicate.after], [false, 1, 1]);
  assert.equal(claimSpin(state, 'daily', now + 2 * day, () => .98).after, 2);
  for (const [index, roll] of [.5, .75, .9].entries()) claimSpin(state, 'daily', now + (3 + index) * day, () => roll);
  assert.equal(mansionStage(state), 3);
  assert.equal(mansionStage({ ...initialState(), stage: 2 }), 2);
});

test('daily missions count attempts, pay once, and give a missing item and ticket on completion', () => {
  const state = initialState();
  state.inventory.leaf = 1;
  assert.equal(claimMission(state, 'correct', now), null);
  assert.equal(claimMission(state, 'chest', now), null);
  for (const mode of ['review','review','challenge','challenge','rush']) {
    applyAnswer(state, question, question.answer, mode, now);
  }
  assert.equal(claimMission(state, 'correct', now).gems, 6);
  assert.equal(claimMission(state, 'correct', now), null);
  assert.equal(claimMission(state, 'review', now).gems, 6);
  assert.equal(claimMission(state, 'challenge', now).gems, 8);
  const chest = claimMission(state, 'chest', now, () => 0);
  assert.equal(chest.itemId, 'chair');
  assert.equal(chest.gems, 12);
  assert.equal(spinBalance(state).tickets, 2);
  assert.equal(claimMission(state, 'chest', now), null);
  assert.equal(missionStatus(state, now + 60_000).chestReady, false);
  assert.equal(missionStatus(state, now + 60_000).missions[0].count, 0);
});

test('today’s five questions stay stable throughout the day and credit the reward once', () => {
  const state = initialState();
  const date = japanDate(now);
  const queue = dailyQuestionSet(questions, date);
  assert.equal(queue.length, 5);
  assert.equal(new Set(queue.map(question => question.topic)).size, 4);
  assert.deepEqual(dailyQuestionSet([...questions].reverse(), date), queue);
  assert.notDeepEqual(dailyQuestionSet(questions, japanDate(now + day)), queue);
  assert.equal(claimChallengePrize(state, date, 2, 5), false);
  assert.equal(claimChallengePrize(state, date, 3, 5), true);
  assert.equal(claimChallengePrize(state, date, 5, 5), false);
  assert.deepEqual([state.gems, state.bonusTickets], [8, 1]);
});

test('quick study mixes up to two due questions into a five-question set', () => {
  const state = initialState();
  const date = now - 11 * 60_000;
  const wrong = (question.answer + 1) % 4;
  applyAnswer(state, question, wrong, 'quiz', date);
  const filters = { exam:'all', topic:'all', source:'all', archive:false };
  const quick = quickQuestionSet(questions, state, filters, 5, now);
  assert.equal(quick[0].id, question.id);
  assert.equal(new Set(quick.map(row => row.id)).size, 5);
});

test('free spins carry over the existing daily use without banning remaining spins', () => {
  const state = { ...initialState(), drawDay: japanDate(now) };
  assert.equal(freeSpinsLeft(state, now), 2);
  assert.ok(claimSpin(state, 'daily', now, () => .5));
  assert.equal(freeSpinsLeft(state, now), 1);
});

test('three consecutive attacks deal a critical blow and end the battle immediately', () => {
  const battle = newBattle();
  assert.equal(battleTurn(battle, true).damage, 2);
  assert.equal(battleTurn(battle, true).damage, 2);
  assert.deepEqual(battleTurn(battle, true), { kind:'critical', damage:4, dragonBefore:4, playerBefore:3 });
  assert.equal(battleResult(battle, 3), 'win');
  assert.equal(battle.playerHP, 3);
  assert.equal(battleTurn(battle, false), null);
});

test('guard stays armed through a correct answer and can stop one enraged counter', () => {
  const battle = newBattle();
  battleTurn(battle, true);
  assert.equal(armGuard(battle), true);
  battleTurn(battle, true);
  assert.equal(battle.guard, 'armed');
  assert.equal(battleTurn(battle, false).kind, 'guard');
  assert.equal(battle.playerHP, 3);
  assert.equal(battle.chain, 0);
  assert.equal(armGuard(battle), false);
  assert.equal(battleTurn(battle, false).damage, 2);
  assert.equal(battle.playerHP, 1);
  assert.equal(battleTurn(battle, false).damage, 1);
  assert.equal(battleResult(battle, 5), 'loss');
});

test('a surviving player can still lose on the round limit if the dragon has HP left', () => {
  const battle = newBattle();
  armGuard(battle);
  for (const correct of [true, false, true, false, false]) battleTurn(battle, correct);
  assert.equal(battle.dragonHP, 4);
  assert.equal(battle.playerHP, 0);
  assert.equal(battleResult(battle, 5), 'loss');
  const survivor = newBattle();
  armGuard(survivor);
  for (const correct of [false, true, false, false, true]) battleTurn(survivor, correct);
  assert.equal(survivor.playerHP, 1);
  assert.equal(battleResult(survivor, 4), null);
  assert.equal(battleResult(survivor, 5), 'loss');
});

test('the frost dragon has its own HP and a two-damage ice attack in its second phase', () => {
  const battle = newBattle('frost');
  assert.equal(battle.dragonHP, 10);
  for (let i = 0; i < 3; i += 1) battleTurn(battle, true);
  assert.equal(battle.dragonHP, 2);
  assert.equal(battleResult(battle, 3), null);
  assert.equal(battleTurn(battle, false).kind, 'frost');
  assert.equal(battle.playerHP, 1);
  assert.equal(battleTurn(battle, true).damage, 2);
  assert.equal(battleResult(battle, 5), 'win');
});

test('duplicate slot items keep the item count and credit the tier bonus once', () => {
  const state = initialState();
  const first = claimSpin(state, 'daily', now, () => .98);
  const duplicate = claimSpin(state, 'daily', now, () => .98);
  assert.equal(first.duplicateBonus, 0);
  assert.equal(duplicate.duplicateBonus, 12);
  assert.equal(duplicate.gems, duplicate.reelValues.reduce((sum, value) => sum + value, 12));
  assert.equal(state.inventory.star, 2);
  assert.equal(state.gems, first.gems + duplicate.gems);
});
