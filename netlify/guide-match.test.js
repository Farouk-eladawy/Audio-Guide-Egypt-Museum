const assert = require("assert");
const { guideForBooking, decideAccess } = require("./functions/guide-match");

const today = "2026-11-30";

assert.strictEqual(guideForBooking({ "trip Name": "Giza Pyramids", Option: "Morning", "Tour Type": "" }), "PY");
assert.strictEqual(guideForBooking({ "trip Name": "Grand Egyptian Museum", Option: "Private Tour", "Tour Type": "Museum" }), "GM");
assert.strictEqual(guideForBooking({ "trip Name": "Citadel visit", Option: "", "Tour Type": "Citadel" }), "GM");
assert.strictEqual(guideForBooking({ "trip Name": "Museum and Giza Pyramids", Option: "Best Price", "Tour Type": "" }), "");
assert.strictEqual(guideForBooking({ "trip Name": "Desert safari", Option: "Quad", "Tour Type": "" }), "");

assert.strictEqual(decideAccess({ status: "Active", expected: "PY", purpose: "open", requested: "PY", tripDate: today, today: today }).success, true);
assert.strictEqual(decideAccess({ status: "Confirmed", expected: "GM", purpose: "open", requested: "GM", tripDate: today, today: today }).guide, "GM");
assert.strictEqual(decideAccess({ status: "Active", expected: "PY", purpose: "open", requested: "PY", tripDate: "2026-12-01", today: today }).error, "wrong_date");
assert.strictEqual(decideAccess({ status: "Cancelled", expected: "PY", purpose: "open", requested: "PY", tripDate: today, today: today }).error, "expired");
assert.strictEqual(decideAccess({ status: "Active", expected: "GM", purpose: "open", requested: "PY", tripDate: today, today: today }).error, "wrong_guide");
assert.strictEqual(decideAccess({ status: "Active", expected: "PY", purpose: "open", requested: "GM", tripDate: today, today: today }).error, "wrong_guide");
assert.strictEqual(decideAccess({ status: "Active", expected: "", purpose: "open", requested: "PY", tripDate: today, today: today }).error, "no_guide");
assert.strictEqual(decideAccess({ status: "Active", expected: "PY", purpose: "link", requested: "GM", tripDate: "2026-12-01", today: today }).success, true);

console.log("ok");
