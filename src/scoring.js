import { clamp, ensurePercent } from "./utils.js";

function toMillions(value) {
  if (value == null) {
    return 0;
  }

  return Math.abs(value) / 1_000_000;
}

function roundMoney(value) {
  if (value == null) {
    return null;
  }

  return Math.round(value * 100) / 100;
}

function severityFromMillionExposure(value, mediumThreshold, highThreshold) {
  const exposure = toMillions(value);

  if (exposure >= highThreshold) {
    return "High";
  }

  if (exposure >= mediumThreshold) {
    return "Medium";
  }

  return "Low";
}

function severityFromPoints(value, mediumThreshold, highThreshold) {
  if (value >= highThreshold) {
    return "High";
  }

  if (value >= mediumThreshold) {
    return "Medium";
  }

  return "Low";
}

function buildSingleCompanyWorkstreams({
  taxSignals,
  companyRate,
  benchmarkRate,
  activeLawChanges,
  benchmarkLabel
}) {
  const etrDeltaPoints =
    companyRate == null || benchmarkRate == null
      ? 0
      : Math.abs((companyRate - benchmarkRate) * 100);

  return [
    {
      area: "Tax contingencies and FIN 48 reserves",
      severity: severityFromMillionExposure(taxSignals.unrecognizedTaxBenefits, 25, 100),
      rationale:
        taxSignals.unrecognizedTaxBenefits == null
          ? "No explicit unrecognized tax benefit amount was extracted from the matched tables."
          : `Matched disclosures indicate approximately ${roundMoney(
              taxSignals.unrecognizedTaxBenefits / 1_000_000
            )} million of unrecognized tax benefits, which may require deeper support analysis and purchase agreement protection.`,
      dealConsideration:
        "Review whether the reserve reflects legacy positions, recurring transfer pricing issues, or filing-method uncertainties that could survive close.",
      diligenceQuestions: [
        "Which jurisdictions and tax years drive the reserve balance?",
        "How much of the reserve would affect the effective tax rate versus cash taxes if settled?",
        "Are any exposures expected to reverse or crystallize within the transaction horizon?"
      ]
    },
    {
      area: "Uncertain tax positions and audit posture",
      severity: severityFromMillionExposure(taxSignals.uncertainTaxPositions, 20, 75),
      rationale:
        taxSignals.uncertainTaxPositions == null
          ? "No discrete uncertain tax position amount was extracted; supporting footnote review is still recommended."
          : `Disclosed uncertain tax positions of about ${roundMoney(
              taxSignals.uncertainTaxPositions / 1_000_000
            )} million suggest potential exposure to audit settlements, interest, and penalties.`,
      dealConsideration:
        "Assess whether historic filing positions, nexus assumptions, or legal-entity structuring decisions could create post-close leakage.",
      diligenceQuestions: [
        "Have recent audits, appeals, or competent authority matters changed management's reserve view?",
        "Are there open positions tied to state apportionment, transfer pricing, or permanent establishment assertions?",
        "Would a step-up, pushdown, or integration plan change the sustainability of these positions?"
      ]
    },
    {
      area: "Effective tax rate sustainability",
      severity: severityFromPoints(etrDeltaPoints, 3, 8),
      rationale:
        companyRate == null
          ? "No effective tax rate was extracted from the matched tables."
          : `The extracted effective tax rate of ${roundMoney(
              companyRate * 100
            )}% differs by ${roundMoney(etrDeltaPoints)} points from the ${benchmarkLabel}.`,
      dealConsideration:
        "A low or unusually volatile effective tax rate can overstate synergy conversion if benefits depend on temporary attributes, discrete items, or jurisdiction mix that does not survive integration.",
      diligenceQuestions: [
        "What portion of the rate is driven by discrete items, valuation allowance releases, or nonrecurring benefits?",
        "How does the jurisdictional earnings mix compare with the post-close operating model?",
        "Which tax attributes or structural features are required to preserve the current rate?"
      ]
    },
    {
      area: "Tax law change and integration friction",
      severity: activeLawChanges.length >= 3 ? "High" : activeLawChanges.length >= 1 ? "Medium" : "Low",
      rationale:
        activeLawChanges.length === 0
          ? "No active tax law watchlist items were supplied."
          : `${activeLawChanges.length} active tax law watchlist items were mapped to the transaction, creating possible integration friction around cash taxes, compliance, and legal-entity design.`,
      dealConsideration:
        "Recent law changes can reduce the portability of historic tax planning and create new compliance costs that dilute modeled synergies.",
      diligenceQuestions: [
        "Which synergy initiatives rely on R&D, cross-border structuring, or tax attributes that may be affected by recent law changes?",
        "Are there jurisdictions where the combined group could trigger new minimum tax or reporting obligations?",
        "Does the integration thesis assume tax outcomes that may no longer be available under current law?"
      ]
    }
  ];
}

export function buildRiskAssessment({
  taxSignals,
  tableMatches,
  scoringConfig,
  dealAssumptions,
  taxLawWatchlist = []
}) {
  const statutoryTaxRate = scoringConfig.statutoryTaxRate ?? 0.21;
  const targetRate = ensurePercent(
    dealAssumptions.targetEffectiveTaxRateOverride ?? taxSignals.effectiveTaxRate
  );
  const buyerRate = ensurePercent(dealAssumptions.buyerEffectiveTaxRate ?? statutoryTaxRate);
  const pretaxSynergies = Number(dealAssumptions.pretaxSynergies ?? 0);
  const etrDeltaPoints = targetRate == null ? 0 : Math.abs(targetRate - statutoryTaxRate) * 100;
  const activeLawChanges = taxLawWatchlist.filter((item) => item.active !== false);

  const workstreams = buildSingleCompanyWorkstreams({
    taxSignals,
    companyRate: targetRate,
    benchmarkRate: buyerRate,
    activeLawChanges,
    benchmarkLabel: "buyer tax rate assumption"
  });

  const weights = scoringConfig.synergyScore.weights;
  const deductions =
    toMillions(taxSignals.unrecognizedTaxBenefits) * weights.unrecognizedTaxBenefitsPerMillion +
    toMillions(taxSignals.uncertainTaxPositions) * weights.uncertainTaxPositionsPerMillion +
    etrDeltaPoints * weights.effectiveTaxRateDeltaPerPoint +
    tableMatches.length * weights.tableMatchPenalty +
    activeLawChanges.length * weights.lawChangePenalty;

  const synergyRealizationScore = clamp(
    scoringConfig.synergyScore.baseScore - deductions,
    0,
    100
  );

  const taxDrag = targetRate == null ? null : roundMoney(pretaxSynergies * targetRate);
  const afterTaxSynergies = taxDrag == null ? null : roundMoney(pretaxSynergies - taxDrag);
  const buyerRateComparisonImpact =
    targetRate == null ? null : roundMoney(pretaxSynergies * (buyerRate - targetRate));
  const reserveOverlay =
    roundMoney(
      (taxSignals.unrecognizedTaxBenefits ?? 0) * (weights.utbReserveOverlayRate ?? 0) +
        (taxSignals.uncertainTaxPositions ?? 0) *
          (weights.uncertainPositionReserveOverlayRate ?? 0)
    ) || 0;
  const lawChangeIntegrationCost = roundMoney(
    pretaxSynergies * activeLawChanges.length * (weights.lawChangeIntegrationCostRate ?? 0)
  );
  const taxAdjustedSynergyValue = roundMoney(
    (afterTaxSynergies ?? 0) - reserveOverlay - lawChangeIntegrationCost
  );
  const taxLeakageRatio =
    pretaxSynergies > 0
      ? roundMoney(((pretaxSynergies - taxAdjustedSynergyValue) / pretaxSynergies) * 100) / 100
      : null;

  const riskMatrix = [
    {
      factor: "Unrecognized tax benefits",
      severity: severityFromMillionExposure(taxSignals.unrecognizedTaxBenefits, 25, 100),
      signal: taxSignals.unrecognizedTaxBenefits,
      signalType: "currency"
    },
    {
      factor: "Uncertain tax positions",
      severity: severityFromMillionExposure(taxSignals.uncertainTaxPositions, 20, 75),
      signal: taxSignals.uncertainTaxPositions,
      signalType: "currency"
    },
    {
      factor: "Effective tax rate dispersion",
      severity: severityFromPoints(etrDeltaPoints, 3, 8),
      signal: targetRate,
      signalType: "percent"
    },
    {
      factor: "Recent tax law change exposure",
      severity: activeLawChanges.length >= 3 ? "High" : activeLawChanges.length >= 1 ? "Medium" : "Low",
      signal: activeLawChanges.length,
      signalType: "count"
    }
  ];

  const executiveFlags = workstreams
    .filter((item) => item.severity !== "Low")
    .map((item) => `${item.area}: ${item.rationale}`);

  return {
    statutoryTaxRate,
    targetEffectiveTaxRate: targetRate,
    buyerEffectiveTaxRate: buyerRate,
    pretaxSynergies,
    afterTaxSynergies,
    taxDrag,
    buyerRateComparisonImpact,
    reserveOverlay,
    lawChangeIntegrationCost,
    taxAdjustedSynergyValue,
    taxLeakageRatio,
    synergyRealizationScore,
    riskMatrix,
    workstreams,
    executiveFlags,
    strategicFrictionPoints: activeLawChanges.map((item) => ({
      title: item.title,
      implication: item.implication,
      diligencePrompt: item.diligencePrompt
    }))
  };
}

function buildCompanyProfile({
  role,
  filing,
  taxSignals,
  tableMatches,
  statutoryTaxRate,
  taxLawWatchlist
}) {
  const effectiveTaxRate = ensurePercent(taxSignals.effectiveTaxRate);
  const etrVsStatutoryPoints =
    effectiveTaxRate == null ? null : roundMoney(Math.abs((effectiveTaxRate - statutoryTaxRate) * 100));
  const activeLawChanges = taxLawWatchlist.filter((item) => item.active !== false);
  const workstreams = buildSingleCompanyWorkstreams({
    taxSignals,
    companyRate: effectiveTaxRate,
    benchmarkRate: statutoryTaxRate,
    activeLawChanges,
    benchmarkLabel: "baseline statutory rate"
  });

  return {
    role,
    filing,
    taxSignals,
    tableMatches,
    matchedTableCount: tableMatches.length,
    effectiveTaxRate,
    etrVsStatutoryPoints,
    workstreams,
    executiveFlags: workstreams
      .filter((item) => item.severity !== "Low")
      .map((item) => `${item.area}: ${item.rationale}`)
  };
}

function makeComparisonPoint(title, severity, implication, metrics = {}) {
  return { title, severity, implication, metrics };
}

export function buildDealAssessment({
  buyer,
  target,
  scoringConfig,
  dealAssumptions,
  taxLawWatchlist = []
}) {
  const statutoryTaxRate = scoringConfig.statutoryTaxRate ?? 0.21;
  const weights = scoringConfig.synergyScore.weights;
  const activeLawChanges = taxLawWatchlist.filter((item) => item.active !== false);
  const pretaxSynergies = Number(dealAssumptions.pretaxSynergies ?? 0);

  const buyerProfile = buildCompanyProfile({
    role: "buyer",
    filing: buyer.filing,
    taxSignals: buyer.taxSignals,
    tableMatches: buyer.tableMatches,
    statutoryTaxRate,
    taxLawWatchlist
  });
  const targetProfile = buildCompanyProfile({
    role: "target",
    filing: target.filing,
    taxSignals: target.taxSignals,
    tableMatches: target.tableMatches,
    statutoryTaxRate,
    taxLawWatchlist
  });

  const buyerRate = ensurePercent(
    dealAssumptions.buyerEffectiveTaxRate ?? buyerProfile.effectiveTaxRate ?? statutoryTaxRate
  );
  const targetRate = ensurePercent(
    dealAssumptions.targetEffectiveTaxRateOverride ?? targetProfile.effectiveTaxRate
  );
  const etrGapPoints =
    buyerRate == null || targetRate == null ? 0 : Math.abs((targetRate - buyerRate) * 100);

  const combinedUTB =
    (buyerProfile.taxSignals.unrecognizedTaxBenefits ?? 0) +
    (targetProfile.taxSignals.unrecognizedTaxBenefits ?? 0);
  const combinedUTP =
    (buyerProfile.taxSignals.uncertainTaxPositions ?? 0) +
    (targetProfile.taxSignals.uncertainTaxPositions ?? 0);
  const reserveOverlay = roundMoney(
    combinedUTB * (weights.utbReserveOverlayRate ?? 0) +
      combinedUTP * (weights.uncertainPositionReserveOverlayRate ?? 0)
  );
  const taxDrag = targetRate == null ? null : roundMoney(pretaxSynergies * targetRate);
  const afterTaxSynergies = taxDrag == null ? null : roundMoney(pretaxSynergies - taxDrag);
  const lawChangeIntegrationCost = roundMoney(
    pretaxSynergies * activeLawChanges.length * (weights.lawChangeIntegrationCostRate ?? 0)
  );
  const profileMismatchCost = roundMoney(
    pretaxSynergies * Math.max(etrGapPoints, 0) * (weights.profileMismatchCostRate ?? 0)
  );
  const taxAdjustedSynergyValue = roundMoney(
    (afterTaxSynergies ?? 0) - reserveOverlay - lawChangeIntegrationCost - profileMismatchCost
  );
  const taxLeakageRatio =
    pretaxSynergies > 0
      ? roundMoney(((pretaxSynergies - taxAdjustedSynergyValue) / pretaxSynergies) * 100) / 100
      : null;

  const deductions =
    toMillions(combinedUTB) * weights.unrecognizedTaxBenefitsPerMillion +
    toMillions(combinedUTP) * weights.uncertainTaxPositionsPerMillion +
    etrGapPoints * weights.effectiveTaxRateDeltaPerPoint +
    (buyer.tableMatches.length + target.tableMatches.length) * weights.tableMatchPenalty +
    activeLawChanges.length * weights.lawChangePenalty;
  const synergyRealizationScore = clamp(
    scoringConfig.synergyScore.baseScore - deductions,
    0,
    100
  );

  const comparisonPoints = [
    makeComparisonPoint(
      "Effective tax rate alignment",
      severityFromPoints(etrGapPoints, 2, 5),
      `Buyer and target effective tax rates are ${roundMoney(etrGapPoints)} points apart, which may indicate that modeled savings convert to cash tax at different rates after integration.`,
      { buyerEffectiveTaxRate: buyerRate, targetEffectiveTaxRate: targetRate }
    ),
    makeComparisonPoint(
      "Combined reserve burden",
      severityFromMillionExposure(combinedUTB + combinedUTP, 50, 150),
      "Combined tax contingencies and uncertain positions may require purchase agreement protections, reserve true-ups, or additional diligence around historical filing positions.",
      { combinedUTB, combinedUTP }
    ),
    makeComparisonPoint(
      "Tax law change friction",
      activeLawChanges.length >= 3 ? "High" : activeLawChanges.length >= 1 ? "Medium" : "Low",
      activeLawChanges.length
        ? "Recent tax law developments could create integration friction across structure, compliance, and cash tax modeling."
        : "No active tax law change items were supplied for this screen.",
      { activeLawChangeCount: activeLawChanges.length }
    ),
    makeComparisonPoint(
      "Public-disclosure complexity",
      severityFromPoints(buyer.tableMatches.length + target.tableMatches.length, 5, 10),
      "Higher counts of matched tax tables can indicate a more disclosure-heavy tax profile requiring broader diligence coverage.",
      {
        buyerMatchedTables: buyer.tableMatches.length,
        targetMatchedTables: target.tableMatches.length
      }
    )
  ];

  const executiveFlags = [
    ...buyerProfile.executiveFlags.map((item) => `Buyer: ${item}`),
    ...targetProfile.executiveFlags.map((item) => `Target: ${item}`),
    ...comparisonPoints
      .filter((item) => item.severity !== "Low")
      .map((item) => `${item.title}: ${item.implication}`)
  ];

  return {
    statutoryTaxRate,
    pretaxSynergies,
    buyerProfile,
    targetProfile,
    buyerEffectiveTaxRate: buyerRate,
    targetEffectiveTaxRate: targetRate,
    etrGapPoints,
    combinedUTB,
    combinedUTP,
    taxDrag,
    afterTaxSynergies,
    reserveOverlay,
    lawChangeIntegrationCost,
    profileMismatchCost,
    taxAdjustedSynergyValue,
    taxLeakageRatio,
    synergyRealizationScore,
    comparisonPoints,
    executiveFlags,
    strategicFrictionPoints: activeLawChanges.map((item) => ({
      title: item.title,
      implication: item.implication,
      diligencePrompt: item.diligencePrompt
    }))
  };
}
