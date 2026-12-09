import fs from "node:fs";

// GitHub language name
const ICONS = {
  JavaScript: "js", TypeScript: "ts", HTML: "html", CSS: "css", SCSS: "sass",
  PHP: "php", Python: "py", Java: "java", "C#": "cs", Vue: "vue", Svelte: "svelte",
  Rust: "rust",
};

// Extra Github language names.
const EXTRA = {
  // "Neocity-li": ["threejs"],
};

const lines = fs.readFileSync("README.md", "utf8").split("\n");
const MARKER = /<!--\s*langs.*?-->.*?<!--\s*\/langs\s*-->/;

for (let i = 0; i < lines.length; i++) {
  const repo = lines[i].match(/^- \*\*\[.+?\]\(https:\/\/github\.com\/hedgwhog\/([^)]+)\)/)?.[1];
  if (!repo) continue;

  const res = await fetch(`https://api.github.com/repos/hedgwhog/${repo}/languages`, {
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` },
  });
  if (!res.ok) continue;

  const ids = Object.keys(await res.json()).map((lang) => ICONS[lang]).filter(Boolean);
  ids.push(...(EXTRA[repo] ?? []));
  const icons = `<!--langs--><img src="https://skillicons.dev/icons?i=${ids.join(",")}" height="24"><!--/langs-->`;

  if (MARKER.test(lines[i + 1])) lines[i + 1] = lines[i + 1].replace(MARKER, icons);
  else lines.splice(i + 1, 0, `<br>${icons}`);
}

fs.writeFileSync("README.md", lines.join("\n"));
