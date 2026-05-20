const form = document.querySelector("#analysis-form");
const submitButton = document.querySelector("#submit-button");
const status = document.querySelector("#status");
const reportOutput = document.querySelector("#report-output");
const memoOutput = document.querySelector("#memo-output");
const markdownPanel = document.querySelector("#markdown-panel");
const metrics = document.querySelector("#metrics");
const artifactLinks = document.querySelector("#artifact-links");
const resultSummary = document.querySelector("#result-summary");
const highlightGrid = document.querySelector("#highlight-grid");
const findingStrip = document.querySelector("#finding-strip");
const sampleDealButton = document.querySelector("#sample-deal-button");
const sampleOutputButton = document.querySelector("#sample-output-button");
const clearButton = document.querySelector("#clear-button");
const toggleButtons = [...document.querySelectorAll(".toggle-button")];

const sampleResult = {
  ok: true,
  summary: {
    provider: "sample",
    dealMode: true,
    buyerMatchedTables: 4,
    targetMatchedTables: 6,
    synergyRealizationScore: 71.4
  },
  jsonPath: "output/sample-tax-diligence-report.json",
  mdPath: "output/sample-tax-diligence-report.md",
  payload: {
    assessment: {
      buyerEffectiveTaxRate: 0.23,
      targetEffectiveTaxRate: 0.27,
      taxAdjustedSynergyValue: 143500000,
      pretaxSynergies: 250000000,
      taxLeakageRatio: 0.426,
      executiveFlags: [
        "Buyer: Effective tax rate sustainability: The buyer rate appears relatively stable but still warrants validation against post-close structure assumptions.",
        "Target: Tax contingencies and FIN 48 reserves: Matched disclosures indicate elevated unrecognized tax benefits requiring deeper diligence support.",
        "Effective tax rate alignment: Buyer and target effective tax rates are meaningfully different, which may reduce modeled synergy conversion."
      ]
    }
  },
  markdown: `# Tax Synergy And Friction Report

## Executive Summary
This sample deal screen compares **Buyer Co.** and **Target Co.** using mock 10-K extraction outputs to illustrate how the memo reads after a completed run.

The current model estimates a **Synergy Realization Score of 71.4/100** and a **tax-adjusted synergy value of $143,500,000** on proposed pretax synergies of **$250,000,000**.

The buyer effective tax rate is **23.0%** versus the target effective tax rate of **27.0%**, with disclosed tax exposures suggesting a moderate reserve burden and meaningful ETR dispersion.

Priority flags:
- Buyer: Effective tax rate sustainability warrants validation against the post-close structure.
- Target: Unrecognized tax benefit disclosures suggest elevated contingency review.
- Effective tax rate alignment: Buyer and target rates may convert synergies to cash tax at different levels after integration.

## Key Risk Matrix
| Comparison Area | Severity | Signal | Deal Implication |
| --- | --- | --- | --- |
| Effective tax rate alignment | Medium | 23.0% vs 27.0% | Different tax profiles may reduce the durability of modeled savings. |
| Combined reserve burden | Medium | $85,000,000 / $15,000,000 | The combined exposure profile may require additional diligence and purchase agreement protection. |
| Tax law change friction | Medium | 3 | Current law changes could increase compliance and integration costs. |
| Public-disclosure complexity | Medium | 4 / 6 | Higher matched-table counts suggest a more disclosure-heavy tax profile. |

## Deal Impact
Proposed pretax cost synergies: **$250,000,000**

Estimated tax drag at target effective tax rate: **$67,500,000**

Estimated after-tax synergy capture: **$182,500,000**

Modeled reserve overlay for combined disclosed tax exposures: **$24,000,000**

Estimated integration cost from active tax law change items: **$7,500,000**

Estimated profile mismatch cost from buyer-target tax rate dispersion: **$7,500,000**

Tax-adjusted synergy value: **$143,500,000**

Estimated tax leakage ratio versus pretax synergy plan: **42.6%**

## Buyer Tax Workstreams
### Buyer: Effective tax rate sustainability
Severity: **Medium**

Why it matters: The buyer's rate appears manageable, but diligence should confirm whether the current profile survives integration and financing changes.

Deal consideration: Validate whether the buyer's tax profile can absorb target operations without unexpected cash tax leakage.

Buyer diligence questions:
- Is the buyer's rate dependent on discrete items or jurisdiction mix that may not persist?
- Would the post-close structure move income into higher-tax footprints?

## Target Tax Workstreams
### Target: Tax contingencies and FIN 48 reserves
Severity: **High**

Why it matters: The sample target's disclosed UTB balance suggests legacy positions that may require deeper support and negotiation around indemnities or escrow.

Deal consideration: Review whether the reserve is driven by recurring controversies, cross-border positions, or older filing years that remain open.

Buyer diligence questions:
- Which jurisdictions and tax years drive the reserve balance?
- How much of the reserve would affect cash taxes if settled?
`
};

function setStatus(message) {
  status.textContent = message;
}

function createMetric(title, value) {
  const container = document.createElement("article");
  container.className = "metric";

  const titleNode = document.createElement("span");
  titleNode.className = "metric-title";
  titleNode.textContent = title;

  const valueNode = document.createElement("span");
  valueNode.className = "metric-value";
  valueNode.textContent = value;

  container.append(titleNode, valueNode);
  return container;
}

function renderMetrics(summary) {
  metrics.innerHTML = "";

  if (!summary) {
    return;
  }

  metrics.append(
    createMetric("Mode", summary.dealMode ? "Deal" : "Single"),
    createMetric("Provider", summary.provider || "edgar"),
    createMetric("Synergy Score", Number(summary.synergyRealizationScore ?? 0).toFixed(1)),
    createMetric(
      summary.dealMode ? "Tables" : "Matched Tables",
      summary.dealMode
        ? `${summary.buyerMatchedTables ?? 0} / ${summary.targetMatchedTables ?? 0}`
        : String(summary.matchedTables ?? 0)
    )
  );
}

function renderSummary(title, body) {
  resultSummary.innerHTML = `
    <div>
      <span class="summary-label">Current state</span>
      <strong class="summary-value">${title}</strong>
    </div>
    <p class="summary-copy">${body}</p>
  `;
}

function renderHighlights(result) {
  const summary = result.summary ?? {};
  const assessment = result.payload?.assessment ?? {};
  const cards = [
    {
      label: "Memo Type",
      value: summary.dealMode ? "Buyer vs Target" : "Single Company",
      copy: summary.dealMode
        ? "Side-by-side transaction screen with combined tax friction output."
        : "Standalone tax diligence memo."
    },
    {
      label: "Tax-Adjusted Value",
      value:
        assessment.taxAdjustedSynergyValue == null
          ? "Pending"
          : new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: "USD",
              maximumFractionDigits: 0
            }).format(assessment.taxAdjustedSynergyValue),
      copy: "Modeled after-tax synergy value after reserve, law-change, and profile-friction adjustments."
    },
    {
      label: "ETR Comparison",
      value:
        assessment.buyerEffectiveTaxRate == null || assessment.targetEffectiveTaxRate == null
          ? "n/a"
          : `${(assessment.buyerEffectiveTaxRate * 100).toFixed(1)}% vs ${(assessment.targetEffectiveTaxRate * 100).toFixed(1)}%`,
      copy: "Quick view of buyer-target effective tax rate dispersion."
    }
  ];

  highlightGrid.innerHTML = cards
    .map(
      (card) => `
        <article class="highlight-card">
          <span class="highlight-label">${card.label}</span>
          <strong class="highlight-value">${card.value}</strong>
          <p class="highlight-copy">${card.copy}</p>
        </article>
      `
    )
    .join("");

  const flags = assessment.executiveFlags ?? [];
  findingStrip.innerHTML = flags
    .slice(0, 3)
    .map((flag) => `<span class="finding-pill">${flag}</span>`)
    .join("");
  findingStrip.classList.toggle("hidden", flags.length === 0);
}

function downloadLink(label, filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.textContent = label;
  return link;
}

function renderArtifacts(result) {
  artifactLinks.innerHTML = "";
  artifactLinks.append(
    downloadLink("Download Markdown", "tax-diligence-report.md", result.markdown, "text/markdown"),
    downloadLink("Download JSON", "tax-diligence-report.json", JSON.stringify(result.payload, null, 2), "application/json")
  );
}

function collectPayload(formData) {
  return Object.fromEntries(formData.entries());
}

function setFormValues(values) {
  for (const [key, value] of Object.entries(values)) {
    const field = form.elements.namedItem(key);

    if (field) {
      field.value = value;
    }
  }
}

function validatePayload(payload) {
  const errors = [];
  const provider = payload.provider || "edgar";
  const hasBuyer =
    payload.buyerTicker || payload.buyerCik || payload.buyerCompany;
  const hasTarget =
    payload.targetTicker || payload.targetCik || payload.targetCompany;

  if (!payload.pretaxSynergies || Number(payload.pretaxSynergies) < 0) {
    errors.push("Enter a non-negative pretax synergy estimate.");
  }

  if (provider === "edgar" && !payload.edgarUserAgent?.trim()) {
    errors.push("Add an EDGAR User-Agent before running a live EDGAR screen.");
  }

  if (provider === "sec-api" && !payload.apiKey?.trim()) {
    errors.push("Add a sec-api key before running a live sec-api screen.");
  }

  if (!hasBuyer) {
    errors.push("Add at least a buyer ticker, CIK, or company name.");
  }

  if (!hasTarget) {
    errors.push("Add at least a target ticker, CIK, or company name.");
  }

  return errors;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function applyInlineFormatting(text) {
  return escapeHtml(text).replaceAll(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

function renderMarkdownTable(lines) {
  const rows = lines.map((line) =>
    line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => applyInlineFormatting(cell.trim()))
  );

  const [header, , ...body] = rows;
  const headHtml = `<tr>${header.map((cell) => `<th>${cell}</th>`).join("")}</tr>`;
  const bodyHtml = body
    .map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`)
    .join("");

  return `<table><thead>${headHtml}</thead><tbody>${bodyHtml}</tbody></table>`;
}

function markdownToHtml(markdown) {
  const lines = markdown.split(/\r?\n/);
  const html = [];

  for (let index = 0; index < lines.length; index += 1) {
    const trimmed = lines[index].trim();

    if (!trimmed) {
      continue;
    }

    if (trimmed.startsWith("|")) {
      const tableLines = [];

      while (index < lines.length && lines[index].trim().startsWith("|")) {
        tableLines.push(lines[index]);
        index += 1;
      }

      index -= 1;
      html.push(renderMarkdownTable(tableLines));
      continue;
    }

    if (trimmed.startsWith("# ")) {
      html.push(`<h1>${applyInlineFormatting(trimmed.slice(2))}</h1>`);
      continue;
    }

    if (trimmed.startsWith("## ")) {
      html.push(`<h2>${applyInlineFormatting(trimmed.slice(3))}</h2>`);
      continue;
    }

    if (trimmed.startsWith("### ")) {
      html.push(`<h3>${applyInlineFormatting(trimmed.slice(4))}</h3>`);
      continue;
    }

    if (trimmed.startsWith("- ")) {
      const items = [];

      while (index < lines.length && lines[index].trim().startsWith("- ")) {
        items.push(`<li>${applyInlineFormatting(lines[index].trim().slice(2))}</li>`);
        index += 1;
      }

      index -= 1;
      html.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    const paragraphLines = [trimmed];

    while (
      index + 1 < lines.length &&
      lines[index + 1].trim() &&
      !/^(#|##|###|\- |\|)/.test(lines[index + 1].trim())
    ) {
      paragraphLines.push(lines[index + 1].trim());
      index += 1;
    }

    html.push(`<p>${applyInlineFormatting(paragraphLines.join(" "))}</p>`);
  }

  return html.join("");
}

function renderMemo(markdown) {
  memoOutput.innerHTML = markdown
    ? markdownToHtml(markdown)
    : '<div class="memo-empty">Your formatted memo will appear here.</div>';
}

function setView(view) {
  const showMemo = view === "memo";
  memoOutput.classList.toggle("hidden", !showMemo);
  markdownPanel.classList.toggle("hidden", showMemo);

  for (const button of toggleButtons) {
    button.classList.toggle("active", button.dataset.view === view);
  }
}

for (const button of toggleButtons) {
  button.addEventListener("click", () => setView(button.dataset.view));
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = collectPayload(new FormData(form));
  const validationErrors = validatePayload(payload);

  if (validationErrors.length) {
    const message = validationErrors.join(" ");
    setStatus(message);
    renderSummary("Missing required inputs", message);
    renderMemo(`# Input Check\n\n- ${validationErrors.join("\n- ")}`);
    reportOutput.value = `Input check:\n- ${validationErrors.join("\n- ")}`;
    renderHighlights({
      summary: { dealMode: true },
      payload: { assessment: { executiveFlags: validationErrors } }
    });
    return;
  }

  submitButton.disabled = true;
  setStatus("Running EDGAR and report analysis. This can take a bit for two-company screens.");
  reportOutput.value = "";
  renderSummary("Running analysis", "Pulling filings, extracting tax signals, and building a transaction memo.");
  metrics.innerHTML = "";
  artifactLinks.innerHTML = "";

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (!response.ok || !result.ok) {
      throw new Error(result.error || "Analysis failed.");
    }

    renderMetrics(result.summary);
    renderArtifacts(result);
    reportOutput.value = result.markdown;
    renderMemo(result.markdown);
    renderSummary(
      result.summary.dealMode ? "Deal screen completed" : "Single-company screen completed",
      result.summary.dealMode
        ? "The app built a buyer-versus-target memo and saved both markdown and JSON artifacts."
        : "The app built a single-company tax diligence memo and saved both markdown and JSON artifacts."
    );
    setStatus(`Analysis complete. Files saved to ${result.mdPath} and ${result.jsonPath}.`);
  } catch (error) {
    setStatus(error.message);
    reportOutput.value = `Error: ${error.message}`;
    renderMemo(`# Error\n\n${error.message}`);
    renderSummary("Analysis failed", error.message);
  } finally {
    submitButton.disabled = false;
  }
});

sampleDealButton.addEventListener("click", () => {
  setFormValues({
    provider: "edgar",
    pretaxSynergies: "250000000",
    watchlist: "config/tax-law-watchlist.sample.json",
    buyerTicker: "GME",
    targetTicker: "EBAY",
    buyerTaxRate: "",
    targetTaxRate: ""
  });
  setStatus("Sample deal loaded. Add your EDGAR User-Agent and run the screen.");
  renderSummary(
    "Sample deal loaded",
    "A GameStop / eBay-style buyer-target setup is ready as a practice scenario. Add your EDGAR User-Agent before running."
  );
});

sampleOutputButton.addEventListener("click", () => {
  renderMetrics(sampleResult.summary);
  renderArtifacts(sampleResult);
  reportOutput.value = sampleResult.markdown;
  renderMemo(sampleResult.markdown);
  renderHighlights(sampleResult);
  renderSummary(
    "Sample memo preview",
    "This demo output shows what the app looks like after a completed buyer-target tax diligence screen, without making any live API calls."
  );
  setStatus("Sample memo loaded. This is a built-in demo, not a live filing pull.");
});

clearButton.addEventListener("click", () => {
  form.reset();
  setFormValues({
    provider: "edgar",
    pretaxSynergies: "250000000",
    watchlist: "config/tax-law-watchlist.sample.json"
  });
  metrics.innerHTML = "";
  artifactLinks.innerHTML = "";
  reportOutput.value = "";
  renderMemo("");
  renderHighlights({
    summary: { dealMode: true },
    payload: { assessment: { executiveFlags: [] } }
  });
  renderSummary(
    "Ready for a new screen",
    "Run a buyer-target comparison to populate the memo, metrics, and downloadable artifacts."
  );
  setStatus("Inputs cleared.");
});

setView("memo");
renderHighlights({
  summary: { dealMode: true },
  payload: { assessment: { executiveFlags: [] } }
});
