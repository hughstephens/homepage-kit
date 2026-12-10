import { readFileSync, writeFileSync } from "node:fs";
const wrangler = JSON.parse(readFileSync("node_modules/wrangler/package.json", "utf8")).version;
writeFileSync(
  "src/build-info.json",
  JSON.stringify({ wrangler, builtAt: new Date().toISOString() }),
);
