export const TAX_TABLE_KEYWORDS = [
  "unrecognized tax benefits",
  "uncertain tax positions",
  "tax positions",
  "effective tax rate",
  "tax rate reconciliation",
  "valuation allowance",
  "reserve for income taxes",
  "tax contingencies",
  "income taxes"
];

export const TARGET_ROW_PATTERNS = [
  {
    key: "unrecognizedTaxBenefits",
    label: "Unrecognized tax benefits",
    patterns: [/unrecognized tax benefits?/i, /gross unrecognized tax benefits?/i]
  },
  {
    key: "uncertainTaxPositions",
    label: "Uncertain tax positions",
    patterns: [/uncertain tax positions?/i, /tax positions?/i]
  },
  {
    key: "effectiveTaxRate",
    label: "Effective tax rate",
    patterns: [/effective tax rate/i, /income tax rate reconciliation/i]
  },
  {
    key: "valuationAllowance",
    label: "Valuation allowance",
    patterns: [/valuation allowance/i]
  },
  {
    key: "interestAndPenalties",
    label: "Interest and penalties",
    patterns: [/interest and penalties/i]
  }
];
