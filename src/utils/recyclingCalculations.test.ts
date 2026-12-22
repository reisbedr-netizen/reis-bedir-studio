import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRecyclingImpact, calculateVocabProgress } from './recyclingCalculations';
import type { VocabCard } from '../types/portal';

test('calculateRecyclingImpact computes non-negative CO2, water, energy and trees', () => {
  const impact = calculateRecyclingImpact({
    plasticKg: 2,
    paperKg: 10,
    glassKg: 5,
    metalKg: 1,
    eWasteKg: 1,
  });

  assert.equal(impact.totalKg, 19);
  assert.equal(impact.co2SavedKg, 23);
  assert.equal(impact.treesSaved, 0.17);
  assert.ok(impact.waterSavedLiters > 0);
  assert.ok(impact.ecoPoints > 0);
});

test('calculateVocabProgress calculates exact completion percentage', () => {
  const sampleCards: VocabCard[] = [
    {
      id: 'v1',
      word: 'Algorithm',
      pronunciation: '/ˈæl.ɡə.rɪ.ðəm/',
      partOfSpeech: 'noun',
      turkish: 'Algoritma',
      category: 'Technology & AI',
      exampleEn: 'An algorithm solves a problem step by step.',
      exampleTr: 'Bir algoritma bir sorunu adım adım çözer.',
    },
    {
      id: 'v2',
      word: 'Recycle',
      pronunciation: '/ˌriːˈsaɪ.kəl/',
      partOfSpeech: 'verb',
      turkish: 'Geri dönüştürmek',
      category: 'Recycling & Eco',
      exampleEn: 'We recycle electronic waste at school.',
      exampleTr: 'Okulda elektronik atıkları geri dönüştürüyoruz.',
    },
  ];

  const progress = calculateVocabProgress(sampleCards, ['v1']);
  assert.equal(progress.masteredCount, 1);
  assert.equal(progress.totalCount, 2);
  assert.equal(progress.percent, 50);
});
