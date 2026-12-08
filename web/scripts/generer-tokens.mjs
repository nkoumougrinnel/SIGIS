// Génère src/styles/tokens.css depuis docs/design-system/tokens.json.
// À relancer (npm run tokens) après toute modification des tokens ; le fichier
// généré est versionné car le build Docker ne voit pas le dossier docs/.
//
// - Couleurs : variables --<nom> dans :root (clair) et .dark (sombre), exposées à
//   Tailwind sous --color-<nom> (bg-surface, text-ink, border-border, bg-nav-bg…).
// - Typographie, espacements, arrondis, ombres, mise en page : thème Tailwind
//   (text-h1, rounded-md, shadow-md, w-sidebar, h-topbar, max-w-content…).
//   La grille de 4 px de space-1 devient l'unité --spacing : p-4 = space-4 = 16 px.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ici = dirname(fileURLToPath(import.meta.url));
const source = resolve(ici, "../../docs/design-system/tokens.json");
const cible = resolve(ici, "../src/styles/tokens.css");
const t = JSON.parse(readFileSync(source, "utf8"));

const valeur = (section, nom) => t[section].tokens.find((x) => x.name === nom).value;

const clair = [];
const sombre = [];
const couleurs = [];
for (const { name, value } of t.color.tokens) {
  clair.push(`  --${name}: ${value.light};`);
  sombre.push(`  --${name}: ${value.dark};`);
  couleurs.push(`  --color-${name}: var(--${name});`);
}

const theme = [];
for (const [cle, famille] of Object.entries(t.type.families)) theme.push(`  --font-${cle}: ${famille};`);
for (const groupe of t.type.groups) {
  for (const s of groupe.styles) {
    theme.push(`  --text-${s.name}: ${s.fontSize};`);
    theme.push(`  --text-${s.name}--line-height: ${s.lineHeight};`);
    theme.push(`  --text-${s.name}--font-weight: ${s.fontWeight};`);
  }
}
theme.push(`  --spacing: ${valeur("spacing", "space-1")};`);
for (const { name, value } of t.spacing.tokens) theme.push(`  --${name}: ${value};`);
for (const { name, value } of t.radius.tokens) theme.push(`  --${name}: ${value};`);
for (const { name, value } of t.shadow.tokens) theme.push(`  --${name}: ${value};`);
for (const { name, value } of t.layout.tokens) theme.push(`  --${name}: ${value};`);
theme.push(`  --spacing-sidebar: var(--sidebar-width);`);
theme.push(`  --spacing-topbar: var(--topbar-height);`);
theme.push(`  --spacing-control: var(--control-height);`);
theme.push(`  --spacing-row: var(--row-height);`);
theme.push(`  --container-content: var(--content-max);`);

const css = `/* Fichier généré par scripts/generer-tokens.mjs depuis docs/design-system/tokens.json
   (version ${t.version}). Ne pas modifier à la main : lancer \`npm run tokens\`. */

@theme static {
${theme.join("\n")}
}

:root {
  color-scheme: light;
${clair.join("\n")}
}

.dark {
  color-scheme: dark;
${sombre.join("\n")}
}

@theme inline {
${couleurs.join("\n")}
}
`;
writeFileSync(cible, css);
console.log(`Tokens écrits dans ${cible}`);
