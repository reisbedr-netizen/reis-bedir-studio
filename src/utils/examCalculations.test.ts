import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateNet, clampQuestionCounts, computeExamSummary } from './examCalculations';

test('calculateNet computes 4 wrong = 1 right penalty and rounds to 2 decimals', () => {
  assert.equal(calculateNet(36, 4, 40), 35);
  assert.equal(calculateNet(30, 3, 40), 29.25);
});

test('clampQuestionCounts prevents exceeding maxQuestions', () => {
  const res = clampQuestionCounts(35, 10, 40);
  assert.equal(res.correct, 35);
  assert.equal(res.wrong, 5);
});

test('computeExamSummary calculates TYT totals and identifies strongest/weakest subjects', () => {
  const summary = computeExamSummary('TYT', [
    { name: 'Türkçe', maxQuestions: 40, correct: 34, wrong: 4 },
    { name: 'Sosyal Bilimler', maxQuestions: 20, correct: 15, wrong: 2 },
    { name: 'Temel Matematik', maxQuestions: 40, correct: 28, wrong: 4 },
    { name: 'Fen Bilimleri', maxQuestions: 20, correct: 8, wrong: 4 },
  ]);

  // Nets: 33 + 14.5 + 27 + 7 = 81.5
  assert.equal(summary.totalNet, 81.5);
  assert.equal(summary.maxTotalQuestions, 120);
  assert.equal(summary.strongestSubject, 'Türkçe');
  assert.equal(summary.weakestSubject, 'Fen Bilimleri');
  assert.ok(summary.estimatedScore > 360 && summary.estimatedScore <= 500);
});
