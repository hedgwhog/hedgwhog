// Adds a row of language icons under every project in README.md.
// Looks for list items like:  - **[Name](https://github.com/hedgwhog/repo)** | ...
// and writes/refreshes one line directly below each of them.

import { readFile, writeFile } from "node:fs/promises";

const README = "README.md";
const OWNER = "hedgwhog";
const MIN_PERCENT = 1;   // hide languages that make up less than 1% of a repo
const ICON_HEIGHT = 24;  // px

// GitHub language name -> skillicons.dev icon id (https://skillicons.dev)
const ICONS = {
  JavaScript: "js", TypeScript: "ts", HTML: "html", CSS: "css",
  SCSS: "sass", Sass: "sass", Less: "less", Vue: "vue", Svelte: "svelte",
  Astro: "astro", Python: "py", "Jupyter Notebook": "py", Java: "java",
  "C#": "cs", "C++": "cpp", C: "c", PHP: "php", Blade: "laravel",
  Go: "go", Rust: "rust", Kotlin: "kotlin", Swift: "swift", Dart: "dart",
  Ruby: "ruby", Lua: "lua", GDScript: "godot", Shell: "bash",
  PowerShell: "powershell", Dockerfile: "docker", Haskell: "haskell",
  Elixir: "elixir", Scala: "scala", R: "r", Perl: "perl", Zig: "zig",
  Nix: "nix", Processing: "processing", GLSL: "opengl", Markdown: "md",
};

const PROJECT_RE = new RegExp(
  `^- \\*\\*\\[[^\\]]+\\]\\(https://github\\.com/${OWNER}/([^)/#?]+)\\)\\*\\*`,
  "i",
);
const GENERATED_RE = /<!-- langs:([^ ]+) -->/;

async function getLanguages(repo) {
  const headers = { Accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  try {
    const res = await fetch(`https://api.github.com/repos/${OWNER}/${repo}/languages`, { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json(); // e.g. { JavaScript: 12345, CSS: 2345 }
  } catch (err) {
    console.warn(`! ${repo}: ${err.message} (keeping previous line)`);
    return null;
  }
}

function buildLine(repo, langs) {
  const total = Object.values(langs).reduce((a, b) => a + b, 0);
  if (!total) return null;

  const used = Object.entries(langs)
    .sort((a, b) => b[1] - a[1])
    .filter(([, bytes]) => (bytes / total) * 100 >= MIN_PERCENT)
    .map(([name]) => name);

  const iconIds = [...new Set(used.filter((n) => ICONS[n]).map((n) => ICONS[n]))];
  const noIcon = used.filter((n) => !ICONS[n]);

  let html = "";
  if (iconIds.length) {
    html += `<img src="https://skillicons.dev/icons?i=${iconIds.join(",")}" height="${ICON_HEIGHT}" alt="${used.join(", ")}">`;
  }
  if (noIcon.length) html += ` <sub>${noIcon.join(" · ")}</sub>`;
  if (!html) return null;

  return `  <br><!-- langs:${repo} -->${html}<!-- /langs -->`;
}

const original = await readFile(README, "utf8");
const lines = original.split("\n");

// Remember the existing generated lines, so a failed API call keeps the old icons
const previous = {};
for (const line of lines) {
  const m = line.match(GENERATED_RE);
  if (m) previous[m[1].toLowerCase()] = line;
}

const out = [];
for (const line of lines) {
  if (GENERATED_RE.test(line)) continue; // drop old generated lines, re-add below
  out.push(line);

  const m = line.match(PROJECT_RE);
  if (!m) continue;
  const repo = m[1];
  const langs = await getLanguages(repo);
  const newLine = langs ? buildLine(repo, langs) : previous[repo.toLowerCase()];
  if (newLine) out.push(newLine);
  console.log(`✓ ${repo}${langs ? ": " + Object.keys(langs).join(", ") : ""}`);
}

const updated = out.join("\n");
if (updated !== original) {
  await writeFile(README, updated);
  console.log("README.md updated");
} else {
  console.log("No changes");
}
