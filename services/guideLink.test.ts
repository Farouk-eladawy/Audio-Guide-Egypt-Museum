import assert from "node:assert/strict";
import { guideQuery, readGuideLink } from "./guideLink.ts";

assert.deepEqual(readGuideLink("?GM/ticketId=235743768"), {
  ticketId: "235743768",
  guide: "GM"
});
assert.deepEqual(readGuideLink("?PY/ticketId=FTS-100"), {
  ticketId: "FTS-100",
  guide: "PY"
});
assert.deepEqual(readGuideLink("?ticketId=plain"), {
  ticketId: "plain",
  guide: "GM"
});
assert.equal(readGuideLink(""), null);
assert.equal(readGuideLink("?PY/ticketId="), null);
assert.equal(guideQuery("PY", "FTS-100"), "?PY/ticketId=FTS-100");
assert.equal(guideQuery("GM", "235743768"), "?GM/ticketId=235743768");
assert.equal(guideQuery("other", "1"), "?GM/ticketId=1");

console.log("ok");
