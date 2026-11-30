const { cell, token, bookingsTableId, tableRows } = require("./baserow");

function cairoTripDate(value) {
  const raw = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw.slice(0, 10);
  return parsed.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
}

exports.cairoTripDate = cairoTripDate;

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
    const status = statusRaw.toLowerCase().trim();
    const validStatuses = ["active", "confirmed", "paid"];
    if (!validStatuses.includes(status)) {
      return {
        statusCode: 200,
        body: JSON.stringify({ success: false, error: "expired", status: statusRaw, message: "Ticket is not active" })
      };
    }

    const getCairoDate = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
    const tripDateRaw = cell(fields["Date Trip"]);
    const tripDate = tripDateRaw ? cairoTripDate(tripDateRaw) : "";
    if (tripDate) {
      const todayCairo = getCairoDate();
      if (tripDate !== todayCairo) {
        console.log(`Date Mismatch: Trip(${tripDate}) vs Cairo(${todayCairo})`);
        return {
          statusCode: 200,
          body: JSON.stringify({
            success: false,
            error: "wrong_date",
            message: `Your trip is scheduled for ${tripDate}. Today is ${todayCairo}.`
          })
        };
      }
    }

    const guideMap = {
      arab: "ar", arabic: "ar",
      english: "en", uk: "en", us: "en",
      french: "fr", france: "fr",
      spanish: "es", spain: "es",
      german: "de", germany: "de",
      italian: "it", italy: "it",
      chinese: "zh", china: "zh",
      japanese: "ja", japan: "ja"
    };
    const guideRaw = (cell(fields["Guide"]) || "English").toLowerCase().trim();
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
          guide: guide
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
