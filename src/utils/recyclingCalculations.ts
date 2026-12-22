import type { VocabCard } from '../types/portal';

export interface RecyclingInput {
  plasticKg: number;
  paperKg: number;
  glassKg: number;
  metalKg: number;
  eWasteKg: number;
}

export interface RecyclingImpact {
  totalKg: number;
  co2SavedKg: number;
  waterSavedLiters: number;
  energySavedKwh: number;
  treesSaved: number;
  ecoPoints: number;
}

export function calculateRecyclingImpact(input: RecyclingInput): RecyclingImpact {
  const plastic = Math.max(0, input.plasticKg || 0);
  const paper = Math.max(0, input.paperKg || 0);
  const glass = Math.max(0, input.glassKg || 0);
  const metal = Math.max(0, input.metalKg || 0);
  const eWaste = Math.max(0, input.eWasteKg || 0);

  const totalKg = Math.round((plastic + paper + glass + metal + eWaste) * 10) / 10;

  // Environmental conversion factors per kg recycled
  const co2SavedKg =
    Math.round((plastic * 1.5 + paper * 0.9 + glass * 0.3 + metal * 4.0 + eWaste * 5.5) * 10) / 10;
  const waterSavedLiters = Math.round(
    plastic * 45 + paper * 26 + glass * 12 + metal * 40 + eWaste * 80
  );
  const energySavedKwh =
    Math.round((plastic * 5.8 + paper * 4.1 + glass * 0.6 + metal * 14.0 + eWaste * 18.5) * 10) / 10;
  const treesSaved = Math.round((paper * 0.017) * 100) / 100;
  const ecoPoints = Math.round(co2SavedKg * 10 + eWaste * 25);

  return {
    totalKg,
    co2SavedKg,
    waterSavedLiters,
    energySavedKwh,
    treesSaved,
    ecoPoints,
  };
}

export function calculateVocabProgress(
  cards: VocabCard[],
  masteredIds: string[]
): { masteredCount: number; totalCount: number; percent: number } {
  const totalCount = cards.length;
  if (totalCount === 0) {
    return { masteredCount: 0, totalCount: 0, percent: 0 };
  }
  const idSet = new Set(masteredIds);
  const masteredCount = cards.filter((c) => idSet.has(c.id)).length;
  const percent = Math.round((masteredCount / totalCount) * 100);
  return { masteredCount, totalCount, percent };
}
