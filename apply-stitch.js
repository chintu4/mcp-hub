const fs = require("node:fs");

// 1. src/app/page.tsx: 3-item scroll views + remaining Stitch tokens
let page = fs.readFileSync("src/app/page.tsx", "utf8");
page = page
  .replace(
    "focus:bg-primary focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-primary-foreground",
    "focus:bg-light-primary focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-light-on-primary",
  )
  .replace(
    "border-amber-200 bg-amber-50 text-amber-700",
    "border-warning/30 bg-warning-container text-on-warning-container",
  )
  .replace(
    '<div className="space-y-3">\n                {servers.map((server) => {',
    '<div className="max-h-[380px] space-y-3 overflow-y-auto pr-1">\n                {servers.map((server) => {',
  )
  .replace(
    '<div className="max-h-96 space-y-2 overflow-y-auto pr-1">',
    '<div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">',
  )
  .replace(
    ') : activeTab === "resources" ? (\n                        <div className="space-y-2">',
    ') : activeTab === "resources" ? (\n                        <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1">',
  );
fs.writeFileSync("src/app/page.tsx", page, "utf8");

// 2. src/components/hub/SkillsDirectorySection.tsx: align SKILL.md preview modal
let dir = fs.readFileSync("src/components/hub/SkillsDirectorySection.tsx", "utf8");
dir = dir
  .replaceAll("text-indigo-600", "text-light-primary")
  .replaceAll("text-zinc-600", "text-light-on-surface-variant")
  .replace(
    "border-indigo-100 bg-indigo-50/50 p-3 text-xs text-zinc-700",
    "border-light-primary/20 bg-light-primary/5 p-3 text-xs text-light-on-surface",
  )
  .replace(
    "border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] text-zinc-800",
    "border-light-outline-variant bg-light-surface-container-low p-3 font-mono text-[11px] text-light-on-surface",
  )
  .replace("border-zinc-200 pt-3", "border-light-outline-variant pt-3")
  .replace(
    "bg-indigo-600 text-white hover:bg-indigo-500",
    "bg-light-primary text-light-on-primary hover:bg-light-primary-container",
  );
fs.writeFileSync("src/components/hub/SkillsDirectorySection.tsx", dir, "utf8");
console.log("Patched both files.");
