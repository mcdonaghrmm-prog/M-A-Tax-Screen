import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadJsonConfig, DEFAULT_SCORING_CONFIG } from "./config.js";
import { extractTaxTables, summarizeTaxSignals } from "./parser.js";
import { downloadFilingHtml, getLatest10K } from "./providers.js";
import { renderDealMarkdownReport, renderMarkdownReport } from "./report.js";
import { buildDealAssessment, buildRiskAssessment } from "./scoring.js";
import { slugify } from "./utils.js";

async function loadWatchlist(filePath) {
  if (!filePath) {
    return [];
  }

  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw);
}

function buildEntityArgs(args, prefix = "") {
  const get = (name) => args[`${prefix}${name}`];
  return {
    ticker: get("ticker"),
    cik: get("cik"),
    company: get("company")
  };
}

export function hasDealPair(args) {
  return Boolean(
    args["buyer-ticker"] ||
      args["buyer-cik"] ||
      args["buyer-company"] ||
      args["target-ticker"] ||
      args["target-cik"] ||
      args["target-company"]
  );
}

export async function analyzeIssuer({ provider, apiKey, edgarUserAgent, entity }) {
  const filing = await getLatest10K({
    provider,
    apiKey,
    ticker: entity.ticker,
    cik: entity.cik,
    company: entity.company,
    edgarUserAgent
  });

  const filingHtml = await downloadFilingHtml({
    provider,
    apiKey,
    filingUrl: filing.filingHtmlUrl || filing.linkToFilingDetails,
    edgarUserAgent
  });

  const tableMatches = extractTaxTables(filingHtml);
  const taxSignals = summarizeTaxSignals(tableMatches);

  return {
    filing,
    taxSignals,
    tableMatches
  };
}

export async function runAnalysis(args) {
  const provider = args.provider || "edgar";
  const apiKey = args["api-key"] || process.env.SEC_API_KEY;
  const edgarUserAgent = args["edgar-user-agent"] || process.env.EDGAR_USER_AGENT;
  const outputDir = path.resolve(args["output-dir"] || "output");
  const scoringConfig = await loadJsonConfig(args["scoring-config"], DEFAULT_SCORING_CONFIG);
  const taxLawWatchlist = await loadWatchlist(args.watchlist);

  await mkdir(outputDir, { recursive: true });

  if (hasDealPair(args)) {
    const buyerEntity = buildEntityArgs(args, "buyer-");
    const targetEntity = buildEntityArgs(args, "target-");

    if (!buyerEntity.ticker && !buyerEntity.cik && !buyerEntity.company) {
      throw new Error("Provide --buyer-ticker, --buyer-cik, or --buyer-company for deal mode.");
    }

    if (!targetEntity.ticker && !targetEntity.cik && !targetEntity.company) {
      throw new Error("Provide --target-ticker, --target-cik, or --target-company for deal mode.");
    }

    const [buyer, target] = await Promise.all([
      analyzeIssuer({ provider, apiKey, edgarUserAgent, entity: buyerEntity }),
      analyzeIssuer({ provider, apiKey, edgarUserAgent, entity: targetEntity })
    ]);

    const assessment = buildDealAssessment({
      buyer,
      target,
      scoringConfig,
      taxLawWatchlist,
      dealAssumptions: {
        pretaxSynergies: Number(args["pretax-synergies"] ?? 0),
        buyerEffectiveTaxRate:
          args["buyer-tax-rate"] == null ? null : Number(args["buyer-tax-rate"]),
        targetEffectiveTaxRateOverride:
          args["target-tax-rate"] == null ? null : Number(args["target-tax-rate"])
      }
    });

    const markdown = renderDealMarkdownReport({ buyer, target, assessment });
    const basename = slugify(
      `${buyer.filing.ticker || buyer.filing.companyName || buyer.filing.cik}-to-${target.filing.ticker || target.filing.companyName || target.filing.cik}-tax-deal-screen`
    );
    const jsonPath = path.join(outputDir, `${basename}.json`);
    const mdPath = path.join(outputDir, `${basename}.md`);

    const payload = {
      provider,
      dealMode: true,
      buyer,
      target,
      assessment,
      generatedAt: new Date().toISOString()
    };

    await writeFile(jsonPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
    await writeFile(mdPath, markdown, "utf8");

    return {
      payload,
      markdown,
      jsonPath,
      mdPath,
      summary: {
        provider,
        dealMode: true,
        buyerMatchedTables: buyer.tableMatches.length,
        targetMatchedTables: target.tableMatches.length,
        synergyRealizationScore: assessment.synergyRealizationScore
      }
    };
  }

  const entity = buildEntityArgs(args);
  const single = await analyzeIssuer({ provider, apiKey, edgarUserAgent, entity });
  const assessment = buildRiskAssessment({
    taxSignals: single.taxSignals,
    tableMatches: single.tableMatches,
    scoringConfig,
    taxLawWatchlist,
    dealAssumptions: {
      pretaxSynergies: Number(args["pretax-synergies"] ?? 0),
      buyerEffectiveTaxRate: args["buyer-tax-rate"] == null ? null : Number(args["buyer-tax-rate"]),
      targetEffectiveTaxRateOverride:
        args["target-tax-rate"] == null ? null : Number(args["target-tax-rate"])
    }
  });

  const markdown = renderMarkdownReport({
    filing: single.filing,
    taxSignals: single.taxSignals,
    tableMatches: single.tableMatches,
    assessment
  });

  const payload = {
    filing: single.filing,
    provider,
    taxSignals: single.taxSignals,
    tableMatches: single.tableMatches,
    assessment,
    generatedAt: new Date().toISOString()
  };

  const basename = slugify(
    `${single.filing.ticker || single.filing.companyName || single.filing.cik}-10k-tax-risk-${single.filing.filedAt || ""}`
  );
  const jsonPath = path.join(outputDir, `${basename}.json`);
  const mdPath = path.join(outputDir, `${basename}.md`);

  await writeFile(jsonPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  await writeFile(mdPath, markdown, "utf8");

  return {
    payload,
    markdown,
    jsonPath,
    mdPath,
    summary: {
      provider,
      dealMode: false,
      matchedTables: single.tableMatches.length,
      synergyRealizationScore: assessment.synergyRealizationScore
    }
  };
}
