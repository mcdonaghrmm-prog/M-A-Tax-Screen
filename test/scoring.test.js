import assert from "node:assert/strict";
import { buildDealAssessment, buildRiskAssessment } from "../src/scoring.js";
import { DEFAULT_SCORING_CONFIG } from "../src/config.js";

function run(name, fn) {
  try {
    fn();
    process.stdout.write(`PASS ${name}\n`);
  } catch (error) {
    process.stderr.write(`FAIL ${name}\n${error.stack}\n`);
    process.exitCode = 1;
  }
}

run("buildRiskAssessment computes after-tax synergy outputs", () => {
  const assessment = buildRiskAssessment({
    taxSignals: {
      unrecognizedTaxBenefits: 50000000,
      uncertainTaxPositions: 10000000,
      effectiveTaxRate: 0.27
    },
    tableMatches: [{}, {}],
    scoringConfig: DEFAULT_SCORING_CONFIG,
    taxLawWatchlist: [{ active: true, title: "A", implication: "B", diligencePrompt: "C" }],
    dealAssumptions: {
      pretaxSynergies: 100000000,
      buyerEffectiveTaxRate: 0.23
    }
  });

  assert.equal(assessment.taxDrag, 27000000);
  assert.equal(assessment.afterTaxSynergies, 73000000);
  assert.equal(assessment.buyerRateComparisonImpact, -4000000);
  assert.equal(assessment.reserveOverlay, 8500000);
  assert.equal(assessment.lawChangeIntegrationCost, 1000000);
  assert.equal(assessment.taxAdjustedSynergyValue, 63500000);
  assert.equal(assessment.riskMatrix.length, 4);
  assert.equal(assessment.workstreams.length, 4);
});

run("buildDealAssessment compares buyer and target tax profiles", () => {
  const assessment = buildDealAssessment({
    buyer: {
      filing: { companyName: "Buyer Co", ticker: "BUY" },
      taxSignals: {
        unrecognizedTaxBenefits: 20000000,
        uncertainTaxPositions: 5000000,
        effectiveTaxRate: 0.22
      },
      tableMatches: [{}, {}]
    },
    target: {
      filing: { companyName: "Target Co", ticker: "TGT" },
      taxSignals: {
        unrecognizedTaxBenefits: 50000000,
        uncertainTaxPositions: 10000000,
        effectiveTaxRate: 0.27
      },
      tableMatches: [{}, {}, {}]
    },
    scoringConfig: DEFAULT_SCORING_CONFIG,
    taxLawWatchlist: [{ active: true, title: "A", implication: "B", diligencePrompt: "C" }],
    dealAssumptions: {
      pretaxSynergies: 100000000
    }
  });

  assert.equal(assessment.buyerEffectiveTaxRate, 0.22);
  assert.equal(assessment.targetEffectiveTaxRate, 0.27);
  assert.equal(assessment.combinedUTB, 70000000);
  assert.equal(assessment.combinedUTP, 15000000);
  assert.equal(assessment.reserveOverlay, 12000000);
  assert.equal(assessment.profileMismatchCost, 250000);
  assert.equal(assessment.taxAdjustedSynergyValue, 59750000);
  assert.equal(assessment.comparisonPoints.length, 4);
});
