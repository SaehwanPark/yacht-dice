import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const lock = JSON.parse(fs.readFileSync(path.join(root, "package-lock.json"), "utf8"));
const changelog = fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8");

const semverRegex = /^\d+\.\d+\.\d+$/;
if (!semverRegex.test(pkg.version)) {
  console.error(`Invalid package.json version: "${pkg.version}" (expected a.b.c SemVer)`);
  process.exit(1);
}

if (lock.version !== pkg.version) {
  console.error(
    `Version mismatch: package.json=${pkg.version} vs package-lock.json=${lock.version}`,
  );
  process.exit(1);
}

const escaped = pkg.version.replaceAll(".", "\\.");
const headingRegex = new RegExp(`^## \\[${escaped}\\](?:\\s|$)`, "m");
if (!headingRegex.test(changelog)) {
  console.error(`CHANGELOG.md is missing a "## [${pkg.version}]" release heading.`);
  process.exit(1);
}

console.log(
  `Release metadata verified: v${pkg.version} matches package-lock.json and CHANGELOG.md`,
);
