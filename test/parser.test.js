import assert from "node:assert/strict";
import { extractTaxTables, summarizeTaxSignals } from "../src/parser.js";

const html = `
  <html>
    <body>
      <h2>Note 14. Income Taxes</h2>
      <table>
        <tr><th>Description</th><th>Amount</th></tr>
        <tr><td>Gross unrecognized tax benefits</td><td>$125 million</td></tr>
        <tr><td>Interest and penalties</td><td>$8 million</td></tr>
      </table>
      <table>
        <tr><th>Metric</th><th>Rate</th></tr>
        <tr><td>Effective tax rate</td><td>24.5%</td></tr>
      </table>
    </body>
  </html>
`;

function run(name, fn) {
  try {
    fn();
    process.stdout.write(`PASS ${name}\n`);
  } catch (error) {
    process.stderr.write(`FAIL ${name}\n${error.stack}\n`);
    process.exitCode = 1;
  }
}

run("extractTaxTables finds tax-related tables", () => {
  const matches = extractTaxTables(html);

  assert.equal(matches.length, 2);
  assert.equal(matches[0].matchedKeywords.includes("unrecognized tax benefits"), true);
});

run("summarizeTaxSignals lifts key metrics from matched tables", () => {
  const summary = summarizeTaxSignals(extractTaxTables(html));

  assert.equal(summary.unrecognizedTaxBenefits, 125000000);
  assert.equal(summary.interestAndPenalties, 8000000);
  assert.equal(summary.effectiveTaxRate, 0.245);
});
