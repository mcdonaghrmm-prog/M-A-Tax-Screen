import * as cheerio from "cheerio";
import { TARGET_ROW_PATTERNS, TAX_TABLE_KEYWORDS } from "./keywords.js";
import {
  coerceNumber,
  findFirstPercent,
  normalizeWhitespace,
  parseMoneyLikeValue
} from "./utils.js";

function collectRows($table) {
  const rows = [];

  $table.find("tr").each((_, row) => {
    const cells = [];

    cheerio.load(row).root().find("th, td").each((__, cell) => {
      cells.push(normalizeWhitespace(cheerio.load(cell).text()));
    });

    if (cells.some(Boolean)) {
      rows.push(cells);
    }
  });

  return rows;
}

function inferSectionLabel($table) {
  const heading = $table
    .prevAll("h1, h2, h3, h4, b, strong, p")
    .toArray()
    .map((node) => normalizeWhitespace(cheerio.load(node).text()))
    .find(Boolean);

  return heading || "Unknown section";
}

function findMatchedKeywords(text) {
  const lowered = text.toLowerCase();
  return TAX_TABLE_KEYWORDS.filter((keyword) => lowered.includes(keyword));
}

function extractMetricsFromRows(rows) {
  const metrics = [];

  for (const row of rows) {
    const rowText = normalizeWhitespace(row.join(" | "));

    for (const target of TARGET_ROW_PATTERNS) {
      if (!target.patterns.some((pattern) => pattern.test(rowText))) {
        continue;
      }

      const percentValue = findFirstPercent(rowText);
      const numericValues = row
        .map((cell) => parseMoneyLikeValue(cell) ?? coerceNumber(cell))
        .filter((value) => value != null);

      metrics.push({
        key: target.key,
        label: target.label,
        sourceRow: row,
        extractedValue: percentValue ?? numericValues.at(-1) ?? null,
        unit: percentValue != null ? "ratio" : "currency_or_numeric"
      });
    }
  }

  return metrics;
}

export function extractTaxTables(filingHtml) {
  const $ = cheerio.load(filingHtml);
  const matches = [];

  $("table").each((index, table) => {
    const $table = $(table);
    const tableText = normalizeWhitespace($table.text());
    const matchedKeywords = findMatchedKeywords(tableText);

    if (matchedKeywords.length === 0) {
      return;
    }

    const rows = collectRows($table);
    matches.push({
      tableId: `table-${index + 1}`,
      sectionLabel: inferSectionLabel($table),
      matchedKeywords,
      textExcerpt: tableText.slice(0, 500),
      rows,
      metrics: extractMetricsFromRows(rows)
    });
  });

  return matches;
}

export function summarizeTaxSignals(tableMatches) {
  const summary = {
    matchedTableCount: tableMatches.length,
    unrecognizedTaxBenefits: null,
    uncertainTaxPositions: null,
    effectiveTaxRate: null,
    valuationAllowance: null,
    interestAndPenalties: null
  };

  for (const table of tableMatches) {
    for (const metric of table.metrics) {
      if (summary[metric.key] == null && metric.extractedValue != null) {
        summary[metric.key] = metric.extractedValue;
      }
    }
  }

  return summary;
}
