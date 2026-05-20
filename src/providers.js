import secApi from "sec-api";

const SEC_ARCHIVES_BASE_URL = "https://www.sec.gov/Archives/edgar/data";
const SEC_SUBMISSIONS_BASE_URL = "https://data.sec.gov/submissions";
const SEC_TICKER_MAP_URL = "https://www.sec.gov/files/company_tickers.json";

function normalizeCik(value) {
  return String(value).replace(/\D/g, "").padStart(10, "0");
}

function buildSecHeaders(userAgent) {
  if (!userAgent) {
    throw new Error(
      "EDGAR_USER_AGENT or --edgar-user-agent is required for EDGAR requests. Example: TaxDiligenceProject your.email@example.com"
    );
  }

  return {
    "User-Agent": userAgent,
    "Accept-Encoding": "gzip, deflate",
    Accept: "application/json, text/html;q=0.9,*/*;q=0.8"
  };
}

async function fetchJson(url, { userAgent }) {
  const response = await fetch(url, {
    headers: buildSecHeaders(userAgent)
  });

  if (!response.ok) {
    throw new Error(`SEC request failed: ${response.status} ${response.statusText} for ${url}`);
  }

  return response.json();
}

async function fetchText(url, { userAgent }) {
  const response = await fetch(url, {
    headers: buildSecHeaders(userAgent)
  });

  if (!response.ok) {
    throw new Error(`SEC request failed: ${response.status} ${response.statusText} for ${url}`);
  }

  return response.text();
}

async function resolveCikFromTicker(ticker, { userAgent }) {
  const tickerMap = await fetchJson(SEC_TICKER_MAP_URL, { userAgent });
  const entry = Object.values(tickerMap).find(
    (item) => String(item.ticker).toUpperCase() === ticker.toUpperCase()
  );

  if (!entry) {
    throw new Error(`Unable to resolve ticker ${ticker} to a CIK using SEC company_tickers.json`);
  }

  return normalizeCik(entry.cik_str);
}

function findLatest10KFromSubmissions(submissions) {
  const forms = submissions?.filings?.recent?.form ?? [];
  const accessionNumbers = submissions?.filings?.recent?.accessionNumber ?? [];
  const primaryDocuments = submissions?.filings?.recent?.primaryDocument ?? [];
  const filingDates = submissions?.filings?.recent?.filingDate ?? [];

  for (let index = 0; index < forms.length; index += 1) {
    if (forms[index] !== "10-K") {
      continue;
    }

    const accessionNumber = accessionNumbers[index];
    const primaryDocument = primaryDocuments[index];
    const filedAt = filingDates[index];

    if (!accessionNumber || !primaryDocument) {
      continue;
    }

    const cik = normalizeCik(submissions.cik);
    const accessionNoDashes = accessionNumber.replace(/-/g, "");
    const filingUrl = `${SEC_ARCHIVES_BASE_URL}/${Number(cik)}/${accessionNoDashes}/${primaryDocument}`;
    const detailUrl = `${SEC_ARCHIVES_BASE_URL}/${Number(cik)}/${accessionNoDashes}/${accessionNumber}-index.html`;

    return {
      provider: "edgar",
      cik,
      ticker: submissions.tickers?.[0] ?? null,
      companyName: submissions.name ?? null,
      filedAt,
      accessionNumber,
      primaryDocument,
      filingHtmlUrl: filingUrl,
      linkToFilingDetails: detailUrl
    };
  }

  throw new Error("No 10-K filing found in the SEC submissions feed for the supplied issuer.");
}

async function getLatest10KFromEdgar({ ticker, cik, userAgent }) {
  let resolvedCik = cik ? normalizeCik(cik) : null;

  if (!resolvedCik) {
    if (!ticker) {
      throw new Error("EDGAR mode currently requires --ticker or --cik.");
    }

    resolvedCik = await resolveCikFromTicker(ticker, { userAgent });
  }

  const submissionsUrl = `${SEC_SUBMISSIONS_BASE_URL}/CIK${resolvedCik}.json`;
  const submissions = await fetchJson(submissionsUrl, { userAgent });
  return findLatest10KFromSubmissions(submissions);
}

function buildEntityQuery({ ticker, cik, company }) {
  if (ticker) {
    return `ticker:${ticker.toUpperCase()} AND formType:"10-K"`;
  }

  if (cik) {
    return `cik:${String(cik)} AND formType:"10-K"`;
  }

  if (company) {
    return `companyName:"${company}" AND formType:"10-K"`;
  }

  throw new Error("Provide --ticker, --cik, or --company.");
}

async function getLatest10KFromSecApi({ apiKey, ticker, cik, company }) {
  if (!apiKey) {
    throw new Error("SEC_API_KEY or --api-key is required for --provider sec-api.");
  }

  const { queryApi } = secApi;
  queryApi.setApiKey(apiKey);

  const query = {
    query: {
      query_string: {
        query: buildEntityQuery({ ticker, cik, company })
      }
    },
    from: "0",
    size: "1",
    sort: [{ filedAt: { order: "desc" } }]
  };

  const response = await queryApi.getFilings(query);
  const filings = Array.isArray(response?.filings) ? response.filings : response;

  if (!Array.isArray(filings) || filings.length === 0) {
    throw new Error("No 10-K filing found for the supplied issuer.");
  }

  return {
    ...filings[0],
    provider: "sec-api",
    filingHtmlUrl: filings[0].linkToFilingDetails
  };
}

async function downloadFilingHtmlFromEdgar({ filingUrl, userAgent }) {
  if (!filingUrl) {
    throw new Error("EDGAR filing URL is missing.");
  }

  return fetchText(filingUrl, { userAgent });
}

async function downloadFilingHtmlFromSecApi({ apiKey, filingUrl }) {
  const { renderApi } = secApi;
  renderApi.setApiKey(apiKey);

  const html = await renderApi.getFilingContent(filingUrl);

  if (!html) {
    throw new Error(`Unable to download filing content from ${filingUrl}`);
  }

  return html;
}

export async function getLatest10K({
  provider = "edgar",
  apiKey,
  ticker,
  cik,
  company,
  edgarUserAgent
}) {
  if (provider === "sec-api") {
    return getLatest10KFromSecApi({ apiKey, ticker, cik, company });
  }

  return getLatest10KFromEdgar({ ticker, cik, userAgent: edgarUserAgent });
}

export async function downloadFilingHtml({
  provider = "edgar",
  apiKey,
  filingUrl,
  edgarUserAgent
}) {
  if (provider === "sec-api") {
    return downloadFilingHtmlFromSecApi({ apiKey, filingUrl });
  }

  return downloadFilingHtmlFromEdgar({ filingUrl, userAgent: edgarUserAgent });
}

export const __testExports = {
  buildSecHeaders,
  normalizeCik,
  findLatest10KFromSubmissions
};
