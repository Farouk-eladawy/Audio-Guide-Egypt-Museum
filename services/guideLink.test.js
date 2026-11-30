const assert = require("assert");
const { readGuideLink, guideQuery } = require("./guideLink");

assert.deepStrictEqual(readGuideLink("?GM/ticketId=235743768"), {
  ticketId: "235743768",
  guide: "GM"
});
assert.deepStrictEqual(readGuideLink("?PY/ticketId=FTS-100"), {
  ticketId: "FTS-100",
  guide: "PY"
});
assert.deepStrictEqual(readGuideLink("?ticketId=plain"), {
  ticketId: "plain",
  guide: "GM"
});
assert.strictEqual(readGuideLink(""), null);
assert.strictEqual(readGuideLink("?PY/ticketId="), null);
assert.strictEqual(guideQuery("PY", "FTS-100"), "?PY/ticketId=FTS-100");
assert.strictEqual(guideQuery("GM", "235743768"), "?GM/ticketId=235743768");
assert.strictEqual(guideQuery("other", "1"), "?GM/ticketId=1");

console.log("ok");
