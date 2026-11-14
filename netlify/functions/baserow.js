const DEFAULT_URL = "https://booking.tourcare.ai";

function cell(value) {
  if (value == null) return "";
  if (Array.isArray(value)) {
    return value.map(cell).filter((item) => item.length > 0).join("\n");
  }
  if (typeof value === "object") {
    if (typeof value.value === "string" || typeof value.value === "number") return String(value.value);
    if (typeof value.url === "string") return value.url;
    return "";
  }
  return String(value);
}

function apiBase() {
  return String(process.env.BASEROW_API_URL || process.env.BASEROW_URL || DEFAULT_URL).replace(/\/$/, "");
}

function token() {
  return process.env.BASEROW_TOKEN || process.env.BASEROW_API_TOKEN || process.env.BASEROW_API_KEY || "";
}

function contentTableId() {
  return process.env.BASEROW_CONTENT_TABLE_ID || "1223";
}

function bookingsTableId() {
  return process.env.BASEROW_BOOKINGS_TABLE_ID || "1214";
}

async function readJson(url) {
  const response = await fetch(url, {
    headers: {
      Authorization: "Token " + token(),
      Accept: "application/json"
    }
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.detail || body.error || ("Baserow " + response.status));
    error.status = response.status;
    throw error;
  }
  return body;
}

async function tableRows(tableId, options) {
  const params = new URLSearchParams();
  params.set("user_field_names", "true");
  params.set("size", String((options && options.size) || 200));
  if (options && options.filters) params.set("filters", JSON.stringify(options.filters));
  if (options && options.orderBy) params.set("order_by", options.orderBy);
  let url = apiBase() + "/api/database/rows/table/" + encodeURIComponent(tableId) + "/?" + params.toString();
  const rows = [];
  for (let page = 0; url && page < 20; page += 1) {
    const body = await readJson(url);
    if (Array.isArray(body.results)) rows.push(...body.results);
    url = options && options.onePage ? "" : (body.next || "");
  }
  return rows;
}

module.exports = { cell, token, contentTableId, bookingsTableId, tableRows };
