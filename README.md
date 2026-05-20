# Tax Diligence Deal Screen

Tax-first M&A screening tool built from public 10-K filings. It extracts tax disclosures such as unrecognized tax benefits, uncertain tax positions, and effective tax rate signals, then turns them into a transaction-oriented memo about tax friction, diligence questions, and synergy leakage.

## Why this project exists

This project is meant to bridge tax technical knowledge into transaction thinking. Instead of stopping at disclosure extraction, it translates tax footnotes into buyer-style deal questions:

- Could the target's tax profile reduce synergy conversion?
- Are there reserve or uncertain-position issues that may need purchase agreement protection?
- Does the effective tax rate look sustainable after integration?
- Could recent tax law changes create friction in the deal thesis?

## Fastest way to understand it

If you need to explain or demo the project quickly, use this order:

1. Open [portfolio.html](./portfolio.html)
2. Open the sample memo in [samples/sample-tax-diligence-report.md](./samples/sample-tax-diligence-report.md)
3. If needed, show the structured output in [samples/sample-tax-diligence-report.json](./samples/sample-tax-diligence-report.json)
4. Only run the live app if there is time

That gives you an instant demo path without depending on a local server or live filing pull.

## What it does

- Pulls the latest 10-K from `EDGAR` by default, with optional `sec-api` support
- Extracts tax-relevant tables and tax-risk signals
- Supports single-company analysis or buyer-versus-target deal screens
- Writes structured JSON for downstream use
- Writes markdown memos for human review
- Includes a local web UI for demos and exploration

## Core outputs

- Executive summary
- Key risk matrix
- Deal impact section
- Tax diligence workstreams
- Synergy realization score
- Tax-adjusted synergy value

## Project structure

- [src/](./src) - analysis engine, providers, scoring, report generation, server
- [web/](./web) - local browser UI
- [samples/](./samples) - static sample memo and JSON for portfolio/demo use
- [config/](./config) - scoring config and tax law watchlist sample
- [portfolio.html](./portfolio.html) - static shareable overview page

## Live app quick start

1. Install dependencies:

```bash
npm install
```

2. Set your EDGAR `User-Agent`:

```bash
set EDGAR_USER_AGENT=TaxDiligenceProject your.email@example.com
```

3. Start the local web app:

```bash
npm run web
```

4. Open:

```text
http://localhost:3000
```

## CLI example

Deal mode:

```bash
npm run analyze -- --buyer-ticker GME --target-ticker EBAY --pretax-synergies 250000000 --watchlist config/tax-law-watchlist.sample.json
```

## Web app notes

The web app is useful for demos, but it is not the only way to present the project. The repo is intentionally set up so you can:

- send someone the static sample memo
- walk through the portfolio page
- optionally run the live UI

That keeps the project easy to explain on short notice.

## Deployment

This repo includes:

- [Dockerfile](./Dockerfile)
- [.dockerignore](./.dockerignore)
- `/api/health` for container/service checks

Local container test:

```bash
docker build -t tax-diligence-deal-screen .
docker run --rm -p 3000:3000 -e EDGAR_USER_AGENT="TaxDiligenceProject your.email@example.com" tax-diligence-deal-screen
```

Then open:

```text
http://localhost:3000
```

## Suggested resume framing

Built a tax-focused M&A diligence analyzer using SEC filing data to extract uncertain tax position and effective tax rate signals, estimate tax friction on proposed synergies, and generate transaction-oriented markdown reports for deal screening.

## Notes

- This is a diligence aid, not legal or tax advice.
- Keyword and row-pattern extraction works best on reasonably structured filing HTML.
- Effective tax rate extraction currently prioritizes explicit table labels such as `effective tax rate` and `income tax rate reconciliation`.
