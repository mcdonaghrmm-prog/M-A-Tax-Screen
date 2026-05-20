export function normalizeWhitespace(value) {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function slugify(value) {
  return normalizeWhitespace(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "report";
}

export function ensurePercent(value) {
  if (value == null || Number.isNaN(value)) {
    return null;
  }

  return value > 1 ? value / 100 : value;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function formatCurrency(value) {
  if (value == null || Number.isNaN(value)) {
    return "n/a";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(value);
}

export function formatPercent(value) {
  if (value == null || Number.isNaN(value)) {
    return "n/a";
  }

  return `${(value * 100).toFixed(1)}%`;
}

export function coerceNumber(text) {
  if (!text) {
    return null;
  }

  const normalized = normalizeWhitespace(text)
    .replace(/\$/g, "")
    .replace(/,/g, "");
  const match = normalized.match(/\(?-?\d+(?:\.\d+)?\)?/);

  if (!match) {
    return null;
  }

  const raw = match[0];
  const numeric = Number(raw.replace(/[()]/g, ""));

  if (Number.isNaN(numeric)) {
    return null;
  }

  return raw.startsWith("(") && raw.endsWith(")") ? -numeric : numeric;
}

export function findFirstPercent(text) {
  if (!text) {
    return null;
  }

  const match = normalizeWhitespace(text).match(/-?\d+(?:\.\d+)?\s*%/);

  if (!match) {
    return null;
  }

  return ensurePercent(Number(match[0].replace("%", "").trim()));
}

export function parseMoneyLikeValue(text) {
  if (!text) {
    return null;
  }

  const normalized = normalizeWhitespace(text);
  const number = coerceNumber(normalized);

  if (number == null) {
    return null;
  }

  if (/million/i.test(normalized)) {
    return number * 1_000_000;
  }

  if (/billion/i.test(normalized)) {
    return number * 1_000_000_000;
  }

  if (/thousand/i.test(normalized)) {
    return number * 1_000;
  }

  return number;
}
