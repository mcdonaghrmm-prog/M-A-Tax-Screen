import assert from "node:assert/strict";
import { __testExports } from "../src/providers.js";

function run(name, fn) {
  try {
    fn();
    process.stdout.write(`PASS ${name}\n`);
  } catch (error) {
    process.stderr.write(`FAIL ${name}\n${error.stack}\n`);
    process.exitCode = 1;
  }
}

run("buildSecHeaders requires a user agent", () => {
  assert.throws(
    () => __testExports.buildSecHeaders(""),
    /EDGAR_USER_AGENT or --edgar-user-agent is required/
  );
});

run("normalizeCik pads SEC identifiers", () => {
  assert.equal(__testExports.normalizeCik("320193"), "0000320193");
});

run("findLatest10KFromSubmissions selects the first 10-K", () => {
  const filing = __testExports.findLatest10KFromSubmissions({
    cik: "320193",
    name: "Apple Inc.",
    tickers: ["AAPL"],
    filings: {
      recent: {
        form: ["8-K", "10-K", "10-Q"],
        accessionNumber: ["0001", "0000320193-24-000123", "0003"],
        primaryDocument: ["a.htm", "a10k.htm", "b.htm"],
        filingDate: ["2024-01-01", "2024-11-01", "2024-08-01"]
      }
    }
  });

  assert.equal(filing.provider, "edgar");
  assert.equal(filing.ticker, "AAPL");
  assert.equal(filing.filedAt, "2024-11-01");
  assert.match(filing.filingHtmlUrl, /a10k\.htm$/);
  assert.match(filing.linkToFilingDetails, /-index\.html$/);
});
