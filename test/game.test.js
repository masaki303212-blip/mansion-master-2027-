import test from 'node:test';
import assert from 'node:assert/strict';
import { questions } from '../scripts/questions.mjs';
import { applyAnswer, buildQueue, initialState, japanDate, level, reviewQueue, studyStats } from '../public/game.js';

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
  assert.equal(state.gems, 18);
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
