import { formatCurrency, formatPercent } from "./utils.js";

function renderCompanySnapshot(label, profile) {
  const flags = profile.executiveFlags.length
    ? profile.executiveFlags.map((item) => `- ${item}`).join("\n")
    : "- No medium- or high-severity tax flags were inferred from the current extraction.";

  const workstreams = profile.workstreams
    .map(
      (item) =>
        `### ${label}: ${item.area}\nSeverity: **${item.severity}**\n\nWhy it matters: ${item.rationale}\n\nDeal consideration: ${item.dealConsideration}\n\nBuyer diligence questions:\n- ${item.diligenceQuestions.join("\n- ")}`
    )
    .join("\n\n");

  const matchedTables = profile.tableMatches.length
    ? profile.tableMatches
        .map(
          (table) =>
            `### ${label} ${table.tableId} (${table.sectionLabel})\nMatched keywords: ${table.matchedKeywords.join(", ")}\n\nSample rows:\n\n${table.rows
              .slice(0, 5)
              .map((row) => `- ${row.join(" | ")}`)
              .join("\n")}`
        )
        .join("\n\n")
    : `No keyword-matched tables were found in the ${label.toLowerCase()} filing HTML.`;

  return {
    flags,
    workstreams,
    matchedTables
  };
}

export function renderMarkdownReport({
  filing,
  taxSignals,
  tableMatches,
  assessment
}) {
  const singleProfile = {
    filing,
    taxSignals,
    tableMatches,
    executiveFlags: assessment.executiveFlags,
    workstreams: assessment.workstreams
  };
  const snapshot = renderCompanySnapshot("Target", singleProfile);
  const matrixRows = assessment.riskMatrix
    .map((item) => {
      const signalText =
        item.signalType === "percent"
          ? formatPercent(item.signal)
          : item.signalType === "currency"
            ? formatCurrency(item.signal)
            : String(item.signal ?? "n/a");

      return `| ${item.factor} | ${item.severity} | ${signalText} |`;
    })
    .join("\n");

  const frictionPoints = assessment.strategicFrictionPoints.length
    ? assessment.strategicFrictionPoints
        .map(
          (item) =>
            `- **${item.title}:** ${item.implication} Diligence prompt: ${item.diligencePrompt}`
        )
        .join("\n")
    : "- No additional tax law watchlist items were supplied.";

  return `# Tax Risk Diligence Report

## Executive Summary
The latest analyzed 10-K for **${filing.companyName || filing.ticker || filing.cik}** surfaced **${tableMatches.length}** tax-relevant tables with references to unrecognized tax benefits, uncertain tax positions, effective tax rate drivers, or related tax contingencies.

This version is framed as a **tax diligence screening memo** rather than a generic SEC extractor. It estimates a **Synergy Realization Score of ${assessment.synergyRealizationScore.toFixed(1)}/100** and a **tax-adjusted synergy value of ${formatCurrency(assessment.taxAdjustedSynergyValue)}** on proposed pretax synergies of **${formatCurrency(assessment.pretaxSynergies)}**.

Key extracted signals include unrecognized tax benefits of **${formatCurrency(taxSignals.unrecognizedTaxBenefits)}**, uncertain tax positions of **${formatCurrency(taxSignals.uncertainTaxPositions)}**, and an effective tax rate of **${formatPercent(assessment.targetEffectiveTaxRate)}**.

Priority flags:
${snapshot.flags}

## Key Risk Matrix
| Risk Factor | Severity | Signal |
| --- | --- | --- |
${matrixRows}

## Deal Impact
Proposed pretax cost synergies: **${formatCurrency(assessment.pretaxSynergies)}**

Estimated tax drag at target effective tax rate: **${formatCurrency(assessment.taxDrag)}**

Estimated after-tax synergy capture: **${formatCurrency(assessment.afterTaxSynergies)}**

Difference versus buyer effective tax rate assumption: **${formatCurrency(assessment.buyerRateComparisonImpact)}**

Modeled reserve overlay for disclosed tax exposures: **${formatCurrency(assessment.reserveOverlay)}**

Estimated integration cost from active tax law change items: **${formatCurrency(assessment.lawChangeIntegrationCost)}**

Tax-adjusted synergy value: **${formatCurrency(assessment.taxAdjustedSynergyValue)}**

Estimated tax leakage ratio versus pretax synergy plan: **${formatPercent(assessment.taxLeakageRatio)}**

Strategic friction points:
${frictionPoints}

## Tax Diligence Workstreams
${snapshot.workstreams}

## Matched Tables
${snapshot.matchedTables}
`;
}

export function renderDealMarkdownReport({ buyer, target, assessment }) {
  const buyerSnapshot = renderCompanySnapshot("Buyer", assessment.buyerProfile);
  const targetSnapshot = renderCompanySnapshot("Target", assessment.targetProfile);
  const executiveFlags = assessment.executiveFlags.length
    ? assessment.executiveFlags.map((item) => `- ${item}`).join("\n")
    : "- No medium- or high-severity deal-level tax flags were inferred from the current extraction.";
  const comparisonRows = assessment.comparisonPoints
    .map((item) => {
      let signal = "n/a";

      if (item.metrics.buyerEffectiveTaxRate != null || item.metrics.targetEffectiveTaxRate != null) {
        signal = `${formatPercent(item.metrics.buyerEffectiveTaxRate)} vs ${formatPercent(item.metrics.targetEffectiveTaxRate)}`;
      } else if (item.metrics.combinedUTB != null || item.metrics.combinedUTP != null) {
        signal = `${formatCurrency(item.metrics.combinedUTB)} / ${formatCurrency(item.metrics.combinedUTP)}`;
      } else if (item.metrics.activeLawChangeCount != null) {
        signal = String(item.metrics.activeLawChangeCount);
      } else if (item.metrics.buyerMatchedTables != null || item.metrics.targetMatchedTables != null) {
        signal = `${item.metrics.buyerMatchedTables ?? 0} / ${item.metrics.targetMatchedTables ?? 0}`;
      }

      return `| ${item.title} | ${item.severity} | ${signal} | ${item.implication} |`;
    })
    .join("\n");

  const frictionPoints = assessment.strategicFrictionPoints.length
    ? assessment.strategicFrictionPoints
        .map(
          (item) =>
            `- **${item.title}:** ${item.implication} Diligence prompt: ${item.diligencePrompt}`
        )
        .join("\n")
    : "- No additional tax law watchlist items were supplied.";

  return `# Tax Synergy And Friction Report

## Executive Summary
This deal screen compares **${buyer.filing.companyName || buyer.filing.ticker || buyer.filing.cik}** as the buyer and **${target.filing.companyName || target.filing.ticker || target.filing.cik}** as the target using their latest analyzed 10-K filings.

The current model estimates a **Synergy Realization Score of ${assessment.synergyRealizationScore.toFixed(1)}/100** and a **tax-adjusted synergy value of ${formatCurrency(assessment.taxAdjustedSynergyValue)}** on proposed pretax synergies of **${formatCurrency(assessment.pretaxSynergies)}**.

The buyer effective tax rate is **${formatPercent(assessment.buyerEffectiveTaxRate)}** versus the target effective tax rate of **${formatPercent(assessment.targetEffectiveTaxRate)}**, with a gap of **${assessment.etrGapPoints.toFixed(1)} points**. Combined disclosed UTBs and uncertain tax positions total **${formatCurrency(assessment.combinedUTB)}** and **${formatCurrency(assessment.combinedUTP)}** respectively.

Priority flags:
${executiveFlags}

## Key Risk Matrix
| Comparison Area | Severity | Signal | Deal Implication |
| --- | --- | --- | --- |
${comparisonRows}

## Deal Impact
Proposed pretax cost synergies: **${formatCurrency(assessment.pretaxSynergies)}**

Estimated tax drag at target effective tax rate: **${formatCurrency(assessment.taxDrag)}**

Estimated after-tax synergy capture: **${formatCurrency(assessment.afterTaxSynergies)}**

Modeled reserve overlay for combined disclosed tax exposures: **${formatCurrency(assessment.reserveOverlay)}**

Estimated integration cost from active tax law change items: **${formatCurrency(assessment.lawChangeIntegrationCost)}**

Estimated profile mismatch cost from buyer-target tax rate dispersion: **${formatCurrency(assessment.profileMismatchCost)}**

Tax-adjusted synergy value: **${formatCurrency(assessment.taxAdjustedSynergyValue)}**

Estimated tax leakage ratio versus pretax synergy plan: **${formatPercent(assessment.taxLeakageRatio)}**

Strategic friction points:
${frictionPoints}

## Buyer Tax Workstreams
${buyerSnapshot.workstreams}

## Target Tax Workstreams
${targetSnapshot.workstreams}

## Buyer Matched Tables
${buyerSnapshot.matchedTables}

## Target Matched Tables
${targetSnapshot.matchedTables}
`;
}
