import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const directory = fileURLToPath(new URL(".", import.meta.url));
const reportName = "RAPPORT_SMART_ENVIRONMENT";
const markdown = readFileSync(join(directory, reportName + ".md"), "utf8");
const chrome = process.env.CHROME_PATH;
assert.ok(chrome, "Définir CHROME_PATH avec le chemin de Chrome.");
const escape = (value: string) => value.replace(/[&<>"']/g, char =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
const row = (nodes: string[]) => `<div class="nodes">${nodes.map((node, index) =>
  (index ? '<span class="arrow" aria-hidden="true">→</span>' : "") + `<span class="node">${escape(node)}</span>`).join("")}</div>`;

const diagrams: Record<string, string> = {
  architecture: `<div class="diagram">
    <strong>Accès local · HTTP sur 127.0.0.1</strong>
    ${row(["Navigateur", "Nginx / Chart.js", "Backend FastAPI"])}
    <strong>Réseau interne · courtier unique</strong>
    ${row(["Simulateur", "Mosquitto", "Passerelle"])}
    ${row(["Mosquitto", "Backend FastAPI", "PostgreSQL"])}
    <p>MQTT bidirectionnel entre chaque client et le courtier. SQL entre FastAPI et PostgreSQL.</p>
    <p>Volumes persistants · simulator_state et postgres_data</p>
  </div>`,
  flow: `<div class="diagram">
    <strong>1. Télémesure · device/telemetry puis platform/telemetry</strong>
    ${row(["Simulateur", "Passerelle", "Backend", "PostgreSQL"])}
    <strong>2. Commande · platform/command puis device/command</strong>
    ${row(["Backend", "Passerelle", "Ventilateur simulé"])}
    <strong>3. Retour réel · device/state puis platform/state</strong>
    ${row(["Ventilateur simulé", "Passerelle", "Backend"])}
  </div>`,
};

function table(block: string) {
  const values = block.split("\n").map(line => line.trim().slice(1, -1).split("|").map(cell => cell.trim()));
  const cells = (parts: string[], tag: string) => parts.map(part => `<${tag}>${escape(part)}</${tag}>`).join("");
  return `<table><thead><tr>${cells(values[0], "th")}</tr></thead><tbody>${values.slice(2).map(parts =>
    `<tr>${cells(parts, "td")}</tr>`).join("")}</tbody></table>`;
}

function render(block: string) {
  if (block.startsWith("# ")) return `<h1>${escape(block.slice(2))}</h1>`;
  if (block.startsWith("## ")) return `<h2>${escape(block.slice(3))}</h2>`;
  if (block.startsWith("|")) return table(block);
  if (block.startsWith("@diagram ")) return diagrams[block.slice(9)];
  const figure = block.match(/^!\[([^\]]+)\]\((evidence\/[a-z0-9-]+\.png)\)$/);
  if (figure) {
    const data = readFileSync(join(directory, figure[2])).toString("base64");
    return `<figure><img alt="${escape(figure[1])}" src="data:image/png;base64,${data}"><figcaption>${escape(figure[1])}</figcaption></figure>`;
  }
  if (block.startsWith("Figure ")) return `<p class="caption">${escape(block)}</p>`;
  return `<p>${escape(block).replace(/ {2}\n/g, "<br>").replace(/\n(?=\[\d\])/g, "<br>")}</p>`;
}

const pages = markdown.trim().split(/\r?\n---\r?\n/);
assert.equal(pages.length, 12, "Couverture, dix pages principales et une annexe attendues.");
const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Smart Environment — Rapport technique</title>
<style>
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
body { margin:0; font: 11.25pt/1.46 "Segoe UI", sans-serif; color:#15283b; print-color-adjust:exact; }
section { position:relative; width:210mm; height:296.5mm; padding:19mm 18mm 18mm; break-after:page; }
section:last-child { break-after:auto; }
header { border-bottom:1px solid #cbd9df; padding-bottom:3mm; margin-bottom:9mm; color:#166458;
  font-size:9pt; font-weight:700; letter-spacing:.35pt; }
footer { position:absolute; left:18mm; right:18mm; bottom:10mm; display:flex; justify-content:space-between;
  border-top:1px solid #cbd9df; padding-top:2mm; color:#4b6275; font-size:9pt; }
h1,h2,p { margin:0; }
h1 { font-size:24pt; line-height:1.12; margin-bottom:5mm; letter-spacing:-.6pt; }
h2 { font-size:14pt; margin-top:5mm; margin-bottom:2mm; color:#166458; }
p { margin-bottom:3.4mm; }
.cover { padding-top:27mm; }
.cover header { padding-bottom:5mm; margin-bottom:22mm; }
.cover h1 { font-size:43pt; margin-bottom:4mm; }
.cover h2 { font-size:22pt; max-width:160mm; margin:0 0 15mm; line-height:1.22; }
.cover p { margin-bottom:10mm; }
table { margin:3mm 0 4.5mm; width:100%; border-collapse:collapse; font-size:9.7pt; line-height:1.26; }
th,td { text-align:left; vertical-align:top; padding:1.7mm 2.25mm; border-bottom:1px solid #dbe5eb; }
th { color:#fff; background:#155e56; font-weight:650; }
tr:nth-child(even) td { background:#f1f6f8; }
th:first-child { width:26%; }
figure { margin:3mm 0 4mm; }
figure img { display:block; width:auto; max-width:100%; height:auto; max-height:112mm; margin:0 auto; object-fit:contain;
  border:1px solid #dbe5eb; }
figcaption,.caption { margin:2mm 0 3.2mm; color:#43596e; font-size:9pt; line-height:1.3; }
.appendix figure img { max-height:86mm; }
.appendix figure:last-of-type img { width:100%; height:47mm; object-fit:cover; object-position:top left; }
.diagram { margin:4mm 0 2.5mm; padding:4mm; border:1px solid #b9d0d2; border-radius:2mm; background:#f1f7f8; }
.diagram strong { font-size:9pt; color:#155e56; }
.nodes { display:flex; gap:2mm; align-items:center; margin:1.5mm 0 3mm; }
.node { flex:1; min-width:0; background:white; border:1px solid #a9c8cf; text-align:center; padding:2mm 1mm;
  border-radius:1mm; font-size:9pt; font-weight:650; }
.arrow { color:#166458; font-weight:750; }
.diagram p { font-size:9pt; margin:1mm 0; }
</style><body>${pages.map((page, index) => `<section class="${index === 0 ? "cover" : index === 11 ? "appendix" : ""}">
<header>SMART ENVIRONMENT &nbsp; | &nbsp; RAPPORT TECHNIQUE S5</header>
${page.trim().replace(/\r/g, "").split(/\n\n+/).map(render).join("")}
<footer><span>Cloud Computing et Internet des Objets</span><span>${index === 0 ? "RC1" : index === 11 ? "Annexe A" : index}</span></footer>
</section>`).join("")}</body></html>`;

const temporary = mkdtempSync(join(tmpdir(), "smart-report-"));
const source = join(temporary, "report.html");
await Bun.write(source, html);
const pdf = resolve(process.argv[2] || join(directory, reportName + ".pdf"));
const cleanEnvironment = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  !/PASSWORD|TOKEN|SECRET/i.test(key)));
execFileSync(chrome, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-pdf-header-footer",
  `--user-data-dir=${join(temporary, "chrome")}`, `--print-to-pdf=${pdf}`, pathToFileURL(source).href],
{ env: cleanEnvironment, stdio: "pipe", timeout: 90000 });
assert.ok(readFileSync(pdf).subarray(0, 5).equals(Buffer.from("%PDF-")), "PDF produit");
console.log(pdf);
