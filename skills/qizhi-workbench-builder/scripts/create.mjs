import {
  existsSync,
  mkdirSync,
  cpSync,
  readFileSync,
  writeFileSync,
  realpathSync,
} from "node:fs";
import { resolve, relative, dirname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
const sourceOnly = args.at(-1) === "--source-only";
if (sourceOnly) args.pop();
const [dir, role = "general", title] = args;
const defaults = {
  general: "个人工作台",
  finance: "财务工作台",
  clerk: "文员工作台",
  // Preserve the layout of older CLI calls without injecting legacy sample data.
  operations: "个人工作台",
  development: "个人工作台",
};
if (
  !dir ||
  args.length > 3 ||
  !Object.hasOwn(defaults, role) ||
  (title && (title.length > 50 || /[\x00-\x1f]/.test(title)))
) {
  console.error(
    "node create.mjs <新目录> [general|finance|clerk] [工作台名称] [--source-only]",
  );
  process.exit(2);
}
const template = fileURLToPath(new URL("../assets/desktop/", import.meta.url));
const target = resolve(dir);
if (existsSync(target))
  throw Error(
    "目标已存在，请指定新目录。维护已有项目请直接编辑，禁止覆盖初始化。",
  );
mkdirSync(dirname(target), { recursive: true });
const rel = relative(
  realpathSync(template),
  resolve(realpathSync(dirname(target)), relative(dirname(target), target)),
);
if (!rel.startsWith(".." + sep) && !/^[a-z]:/i.test(rel))
  throw Error("不能在模板中初始化");
mkdirSync(target);
for (const name of [
  "package.json",
  "pnpm-lock.yaml",
  "tsconfig.json",
  "index.html",
  ".gitignore",
  "src",
  "scripts",
  "tests",
  "e2e",
  "playwright.config.ts",
  "src-tauri",
  "workbench.manifest.json",
  "WORKBENCH.md",
]) {
  cpSync(join(template, name), join(target, name), {
    recursive: true,
    filter: (path) =>
      !["target", "gen", "node_modules"].includes(path.split(sep).at(-1)),
  });
}
function update(path, edit) {
  const file = join(target, path);
  const doc = JSON.parse(readFileSync(file, "utf8"));
  edit(doc);
  writeFileSync(file, JSON.stringify(doc, null, 2) + "\n");
}
const name = title || defaults[role];
const layout = role === "clerk" || role === "development" ? "board" : "list";
if (role === "finance" || role === "clerk") {
  cpSync(
    join(template, "../examples", role + ".json"),
    join(target, "src/scenario.json"),
  );
}
update("workbench.manifest.json", (m) =>
  Object.assign(m, { role, name, layout }),
);
update("src-tauri/tauri.conf.json", (c) => {
  c.identifier = "com.qizhi.workbench.w" + randomUUID().replaceAll("-", "");
  c.app.windows[0].title = name;
});
console.log("源码目录：" + target);
if (sourceOnly) {
  console.log(
    "定制完成后在项目根目录执行 node scripts/build-exe.mjs 交付 Windows EXE。",
  );
} else {
  const result = spawnSync(process.execPath, ["scripts/build-exe.mjs"], {
    cwd: target,
    stdio: "inherit",
    windowsHide: true,
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
