const fs = require("fs");
const path = require("path");

const src = path.join(__dirname, "..", "pyramids-site", "site");
const dest = path.join(__dirname, "..", "dist", "pyramids");
fs.cpSync(src, dest, { recursive: true });
console.log("pyramids copied");
