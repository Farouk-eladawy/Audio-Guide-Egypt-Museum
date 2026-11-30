const { cell, token, bookingsTableId, tableRows } = require("./baserow");
const { guideForBooking, decideAccess } = require("./guide-match");

function cairoTripDate(value) {
  const raw = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw.slice(0, 10);
  return parsed.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
}

exports.cairoTripDate = cairoTripDate;

function pyramidsGuideUrl() {
  const fallback = "/pyramids/library/";
  const raw = String(process.env.PYRAMIDS_GUIDE_URL || fallback).trim();
  if (raw.startsWith("/")) return raw;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return fallback;
    return url.toString();
  } catch (error) {
    return fallback;
  }
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  try {
    const body = JSON.parse(event.body);
    const { ticketId } = body;
    const guide = String(body.guide || "").toUpperCase() === "PY" ? "PY" : "GM";
    const tableId = bookingsTableId();
    if (!token()) {
      console.error("Missing BASEROW_TOKEN");
      return {
        statusCode: 500,
        body: JSON.stringify({ success: false, message: "Server configuration error: BASEROW_TOKEN is not available to the function" })
      };
    }
    if (typeof ticketId !== "string" || !ticketId.trim()) {
      return {
        statusCode: 200,
        body: JSON.stringify({ success: false, error: "invalid_ticket", message: "Ticket not found" })
      };
    }

    const records = await tableRows(tableId, {
      size: 1,
      onePage: true,
      filters: {
        filter_type: "AND",
        filters: [{ type: "equal", field: "Booking Nr.", value: ticketId.trim() }]
      }
    });

    if (records.length === 0) {
      return {
        statusCode: 200,
        body: JSON.stringify({ success: false, error: "invalid_ticket", message: "Ticket not found" })
      };
    }

    const fields = records[0];
    const statusRaw = cell(fields["Booking Status"]);
    const tripDateRaw = cell(fields["Date Trip"]);
    const tripDate = tripDateRaw ? cairoTripDate(tripDateRaw) : "";
    const todayCairo = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
    const decided = decideAccess({
      status: statusRaw,
      expected: guideForBooking(fields, cell),
      purpose: body.purpose,
      requested: guide,
      tripDate: tripDate,
      today: todayCairo
    });
    if (!decided.success) {
      if (decided.error === "wrong_date") console.log(`Date Mismatch: Trip(${tripDate}) vs Cairo(${todayCairo})`);
      return { statusCode: 200, body: JSON.stringify(decided) };
    }

    const guideMap = {
      ar: "ar", arab: "ar", arabic: "ar",
      en: "en", english: "en", uk: "en", us: "en",
      fr: "fr", french: "fr", france: "fr", francais: "fr",
      es: "es", spanish: "es", spain: "es", espanol: "es",
      de: "de", german: "de", germany: "de", deutsch: "de",
      it: "it", italian: "it", italy: "it", italiano: "it",
      ru: "ru", russian: "ru",
      zh: "zh", chinese: "zh", china: "zh",
      ja: "ja", japanese: "ja", japan: "ja"
    };
    const guideRaw = cell(fields["Guide"]).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    const languageCode = guideMap[guideRaw] || "en";

    let tourType = cell(fields["Tour Type"]) || "Both";
    if (tourType.toLowerCase().includes("museum")) tourType = "Museum";
    else if (tourType.toLowerCase().includes("citadel")) tourType = "Citadel";
    else tourType = "Both";

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        ticket: {
          ticketId: cell(fields["Booking Nr."]),
          customerName: cell(fields["Customer Name"]),
          dateTrip: tripDate,
          language: languageCode,
          tourType: tourType,
          status: statusRaw,
          guide: decided.guide,
          guideUrl: decided.guide === "PY" ? pyramidsGuideUrl().replace(/\/?$/, "/") + "?PY/ticketId=" + encodeURIComponent(cell(fields["Booking Nr."])) + "&r=11" : ""
        }
      })
    };
  } catch (error) {
    console.error("Verify Ticket Error:", error);
    return {
      statusCode: 500,
      body: JSON.stringify({ success: false, error: "server_error", message: error.message })
    };
  }
};
