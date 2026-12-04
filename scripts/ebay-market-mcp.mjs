import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, isAbsolute } from "node:path";
import { parseEnv } from "node:util";

const entry = process.argv[2];
if (!entry || !isAbsolute(entry)) throw new Error("Provide the absolute path to the installed ebay-mcp entry point.");

const env = {};
for (const name of [".env", ".env.local"]) {
  const file = new URL(`../${name}`, import.meta.url);
  if (!existsSync(file)) continue;
  const values = parseEnv(readFileSync(file, "utf8"));
  for (const key of ["EBAY_CLIENT_ID", "EBAY_CLIENT_SECRET"]) {
    if (values[key]) env[key] = values[key];
  }
}

for (const key of ["EBAY_CLIENT_ID", "EBAY_CLIENT_SECRET"]) {
  if (process.env[key]) env[key] = process.env[key];
  if (!env[key]) throw new Error(`Missing ${key} for eBay market research.`);
}

const server = spawn(process.execPath, [entry], {
  cwd: dirname(entry),
  stdio: "inherit",
  env: {
    ...env,
    PATH: process.env.PATH,
    EBAY_ENVIRONMENT: "production",
    EBAY_MARKETPLACE_ID: "EBAY_US",
    EBAY_MCP_TOOLS: "browse,taxonomy",
    EBAY_READ_ONLY: "true",
  },
});
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.kill(signal));
server.once("exit", (code) => process.exitCode = code ?? 1);
