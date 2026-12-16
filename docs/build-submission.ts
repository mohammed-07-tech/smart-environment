import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const destination = join(root, "submission", "Smart_Environment_S5_Final.zip");
const checksum = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");
const manifest = readFileSync(join(root, "docs/BATCH6_RC1.sha256"), "utf8").trim().split(/\r?\n/);
const entries = new Set<string>();

function include(name: string) {
  assert.match(name, /^(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+$/);
  assert.ok(!name.split("/").some(part => part === "." || part === ".."));
  const path = resolve(root, name);
  const withinRepository = relative(root, realpathSync(path));
  assert.ok(withinRepository && !withinRepository.startsWith("..") && !isAbsolute(withinRepository));
  assert.ok(lstatSync(path).isFile() && !entries.has(name), name);
  entries.add(name);
  return path;
}

for (const entry of manifest) {
  const [digest, name] = entry.split("  ");
  assert.match(digest, /^[0-9a-f]{64}$/);
  assert.equal(checksum(include(name)), digest, `RC1 modifié : ${name}`);
}
assert.equal(entries.size, 60);
for (const name of ["README.md", ".gitattributes"]) include(name);
for (const name of [
  "ARCHITECTURE.md", "BACKEND.md", "BATCH6_RC1.sha256", "DASHBOARD.md", "DEMONSTRATION.md",
  "GATEWAY.md", "IMPLEMENTATION_PLAN.md", "Projet_Cloud_IoT_S5.pdf", "RAPPORT_SMART_ENVIRONMENT.md",
  "RAPPORT_SMART_ENVIRONMENT.pdf", "RELEASE_VERIFICATION.md", "REMISE.md", "SIMULATOR.md",
  "SPECIFICATION.md", "build-submission.ts", "render-report.ts",
]) include("docs/" + name);
for (const name of ["alerts", "comparison", "critical-auto", "dashboard", "offline-timeout", "recovery", "services", "thresholds"]) {
  include(`docs/evidence/batch6-${name}.png`);
}

const temporary = join(root, "submission", `.smart-submission-${randomUUID()}.tmp`);
mkdirSync(join(root, "submission"), { recursive: true });
const zip = `
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$names=[string[]](ConvertFrom-Json -InputObject $env:SMART_ZIP_ENTRIES)
$zip=[IO.Compression.ZipFile]::Open($env:SMART_ZIP_TEMP,[IO.Compression.ZipArchiveMode]::Create)
try {
  foreach ($name in $names) {
    $path=Join-Path $env:SMART_ZIP_ROOT $name
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$path,$name,[IO.Compression.CompressionLevel]::Optimal)
  }
} finally { $zip.Dispose() }
$zip=[IO.Compression.ZipFile]::OpenRead($env:SMART_ZIP_TEMP)
try {
  if ($zip.Entries.Count -ne $names.Count) { throw 'Unexpected ZIP entry count' }
  foreach ($name in $names) {
    $entry=$zip.GetEntry($name)
    if ($null -eq $entry) { throw "Missing ZIP entry: $name" }
    $data=$entry.Open()
    $sha=[Security.Cryptography.SHA256]::Create()
    try {
      $actual=[BitConverter]::ToString($sha.ComputeHash($data)).Replace('-','')
      $source=[IO.File]::OpenRead((Join-Path $env:SMART_ZIP_ROOT $name))
      try { $expected=[BitConverter]::ToString($sha.ComputeHash($source)).Replace('-','') }
      finally { $source.Dispose() }
      if ($actual -ne $expected) { throw "ZIP entry checksum mismatch: $name" }
    } finally { $sha.Dispose(); $data.Dispose() }
  }
} finally { $zip.Dispose() }
`;
try {
  execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", zip], {
    env: { ...process.env, SMART_ZIP_ROOT: root, SMART_ZIP_TEMP: temporary, SMART_ZIP_ENTRIES: JSON.stringify([...entries].sort()) },
    stdio: "inherit", timeout: 90000,
  });
  renameSync(temporary, destination);
} finally {
  rmSync(temporary, { force: true });
}
console.log(`${entries.size} fichiers vérifiés, dont les 60 fichiers RC1.`);
console.log(`${destination}\nSHA-256 ${checksum(destination)}`);
