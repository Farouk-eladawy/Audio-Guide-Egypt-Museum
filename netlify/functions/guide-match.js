function textOf(value) {
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join(" ");
  if (typeof value === "object") {
    if (typeof value.value === "string" || typeof value.value === "number") return String(value.value);
    return "";
  }
  return String(value);
}

function guideForBooking(fields, cell) {
  const read = typeof cell === "function" ? cell : textOf;
  const option = read(fields && fields["Option"]).toLowerCase();
  const trip = read(fields && fields["trip Name"]).toLowerCase();
  const tourType = read(fields && fields["Tour Type"]).toLowerCase();
  const text = [option, trip, tourType].join(" ");
  const pyramids = /pyramids?|giza|sphinx|أهرام|اهرام|جيز|ابو الهول|أبو الهول/.test(text);
  const museum = /museum|citadel|متحف|قلعة/.test(text) || tourType.includes("museum") || tourType.includes("citadel");
  if (pyramids && museum) return "";
  if (pyramids) return "PY";
  if (museum) return "GM";
  return "";
}

function decideAccess(input) {
  const status = String((input && input.status) || "").toLowerCase().trim();
  if (status !== "active" && status !== "confirmed" && status !== "paid") {
    return { success: false, error: "expired", message: "Ticket is not active" };
  }

  const expected = input && input.expected;
  if (expected !== "GM" && expected !== "PY") {
    return { success: false, error: "no_guide", message: "This option has no audio guide." };
  }

  const purpose = input && input.purpose === "link" ? "link" : "open";
  const requested = input && input.requested === "PY" ? "PY" : "GM";
  if (purpose === "open" && requested !== expected) {
    return {
      success: false,
      error: "wrong_guide",
      guide: expected,
      message: expected === "PY" ? "This booking opens the pyramids guide." : "This booking opens the museum guide."
    };
  }

  if (purpose === "open") {
    const tripDate = String((input && input.tripDate) || "");
    const today = String((input && input.today) || "");
    if (!tripDate) {
      return { success: false, error: "wrong_date", guide: expected, message: "The trip date is missing." };
    }
    if (tripDate !== today) {
      return {
        success: false,
        error: "wrong_date",
        guide: expected,
        message: "Your trip is scheduled for " + tripDate + ". Today is " + today + "."
      };
    }
  }

  return { success: true, guide: expected };
}

module.exports = { guideForBooking, decideAccess };
