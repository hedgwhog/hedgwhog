// Adds a row of language icons under every project in README.md.
// Looks for list items like:  - **[Name](https://github.com/hedgwhog/repo)** | ...
// and writes/refreshes one line directly below each of them.
//
// Only the part between <!-- langs:repo --> and <!-- /langs --> is generated.
// Anything you put before or after it on that line (like a website link) is kept.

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
// prefix | repo | generated icons | suffix
const GENERATED_RE = /^(.*?)<!-- langs:([^ ]+) -->(.*?)<!-- \/langs -->(.*)$/;

async function getLanguages(repo) {
  const headers = { Accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  try {
    const res = await fetch(`https://api.github.com/repos/${OWNER}/${repo}/languages`, { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json(); // e.g. { JavaScript: 12345, CSS: 2345 }
  } catch (err) {
    console.warn(`! ${repo}: ${err.message} (keeping previous icons)`);
    return null;
  }
}

function buildIcons(langs) {
  const total = Object.values(langs).reduce((a, b) => a + b, 0);
  if (!total) return "";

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
  return html;
}

const original = await readFile(README, "utf8");
const lines = original.split("\n");

// Remember existing generated lines (with your own additions around the icons)
const previous = {};
for (const line of lines) {
  const m = line.match(GENERATED_RE);
  if (m) previous[m[2].toLowerCase()] = { prefix: m[1], icons: m[3], suffix: m[4] };
}

const out = [];
for (const line of lines) {
  if (GENERATED_RE.test(line)) continue; // re-added below, right under its project
  out.push(line);

  const m = line.match(PROJECT_RE);
  if (!m) continue;
  const repo = m[1];
  const old = previous[repo.toLowerCase()];
  const langs = await getLanguages(repo);
  const icons = langs ? buildIcons(langs) : old?.icons ?? "";
  const prefix = old?.prefix ?? "  <br>";
  const suffix = old?.suffix ?? "";
  if (icons || suffix || old) out.push(`${prefix}<!-- langs:${repo} -->${icons}<!-- /langs -->${suffix}`);
  if (langs) console.log(`✓ ${repo}: ${Object.keys(langs).join(", ")}`);
}

const updated = out.join("\n");
if (updated !== original) {
  await writeFile(README, updated);
  console.log("README.md updated");
} else {
  console.log("No changes");
}
