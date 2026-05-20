import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runAnalysis } from "./analyzer.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, "..", "web");

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  response.end(`${JSON.stringify(payload)}\n`);
}

async function readRequestBody(request) {
  const chunks = [];

  for await (const chunk of request) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks).toString("utf8");
}

function normalizeWebInput(input) {
  const args = {
    provider: input.provider || "edgar",
    "output-dir": input.outputDir || "output",
    watchlist: input.watchlist || "config/tax-law-watchlist.sample.json"
  };

  const assign = (key, value) => {
    if (value !== undefined && value !== null && value !== "") {
      args[key] = String(value);
    }
  };

  assign("buyer-ticker", input.buyerTicker);
  assign("buyer-cik", input.buyerCik);
  assign("buyer-company", input.buyerCompany);
  assign("target-ticker", input.targetTicker);
  assign("target-cik", input.targetCik);
  assign("target-company", input.targetCompany);
  assign("pretax-synergies", input.pretaxSynergies);
  assign("buyer-tax-rate", input.buyerTaxRate);
  assign("target-tax-rate", input.targetTaxRate);
  assign("edgar-user-agent", input.edgarUserAgent);
  assign("api-key", input.apiKey);

  return args;
}

function getMimeType(filePath) {
  if (filePath.endsWith(".css")) {
    return "text/css; charset=utf-8";
  }

  if (filePath.endsWith(".js")) {
    return "text/javascript; charset=utf-8";
  }

  if (filePath.endsWith(".json")) {
    return "application/json; charset=utf-8";
  }

  return "text/html; charset=utf-8";
}

const server = createServer(async (request, response) => {
  try {
    const requestUrl = new URL(request.url || "/", "http://127.0.0.1");

    if (request.method === "GET" && requestUrl.pathname === "/api/health") {
      return sendJson(response, 200, { ok: true });
    }

    if (request.method === "POST" && requestUrl.pathname === "/api/analyze") {
      const rawBody = await readRequestBody(request);
      const payload = rawBody ? JSON.parse(rawBody) : {};
      const result = await runAnalysis(normalizeWebInput(payload));

      return sendJson(response, 200, {
        ok: true,
        summary: result.summary,
        markdown: result.markdown,
        payload: result.payload,
        jsonPath: result.jsonPath,
        mdPath: result.mdPath
      });
    }

    if (request.method !== "GET") {
      return sendJson(response, 405, { ok: false, error: "Method not allowed" });
    }

    const relativePath = requestUrl.pathname === "/" ? "index.html" : requestUrl.pathname.slice(1);
    const filePath = path.join(publicDir, relativePath);

    if (!filePath.startsWith(publicDir)) {
      return sendJson(response, 403, { ok: false, error: "Forbidden" });
    }

    const fileContents = await readFile(filePath);
    response.writeHead(200, { "Content-Type": getMimeType(filePath) });
    response.end(fileContents);
  } catch (error) {
    const statusCode =
      error.code === "ENOENT" ? 404 : 500;
    sendJson(response, statusCode, {
      ok: false,
      error: error.message
    });
  }
});

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "0.0.0.0";

server.listen(port, host, () => {
  process.stdout.write(
    `Tax Diligence web app running at http://localhost:${port}\n` +
      `Network access: http://${host === "0.0.0.0" ? "<your-local-ip>" : host}:${port}\n`
  );
});
