import { discover } from "./discover.mjs";
import { readFileSync } from "node:fs";
try {
  const catalog = await discover(
    process.env.QIZHI_URL,
    process.env.QIZHI_TOKEN,
  );
  const file = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
  const required = file
    ? JSON.parse(readFileSync(file, "utf8")).requiredCapabilities
    : [];
  const missing = required.filter(
    (id) => !catalog.capabilities.some((c) => c.capability === id),
  );
  const report = {
    role: catalog.role,
    ready: catalog.capabilities.length,
    knowledgeBases: catalog.datasets.length,
    missingCount: missing.length,
  };
  console.log(
    JSON.stringify(
      process.argv.includes("--details") ? { ...catalog, missing } : report,
      null,
      2,
    ),
  );
  if (missing.length) process.exitCode = 2;
} catch (e) {
  console.error(e instanceof SyntaxError ? "清单 JSON 格式错误" : e.message);
  process.exitCode = 1;
}
