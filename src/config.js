import { readFile } from "node:fs/promises";

export const DEFAULT_SCORING_CONFIG = {
  statutoryTaxRate: 0.21,
  synergyScore: {
    baseScore: 100,
    weights: {
      unrecognizedTaxBenefitsPerMillion: 1.2,
      uncertainTaxPositionsPerMillion: 1.0,
      effectiveTaxRateDeltaPerPoint: 1.6,
      tableMatchPenalty: 2.5,
      lawChangePenalty: 6,
      strategicFrictionPenalty: 5,
      utbReserveOverlayRate: 0.15,
      uncertainPositionReserveOverlayRate: 0.1,
      lawChangeIntegrationCostRate: 0.01,
      profileMismatchCostRate: 0.0005
    }
  }
};

export async function loadJsonConfig(filePath, fallback) {
  if (!filePath) {
    return structuredClone(fallback);
  }

  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw);
}
