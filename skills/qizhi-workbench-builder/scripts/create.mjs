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

const [dir, role = "operations", title] = process.argv.slice(2);
const defaults = { operations: "运维值班台", development: "研发交付台" };
if (
  !dir ||
  !Object.hasOwn(defaults, role) ||
  (title && (title.length > 50 || /[\x00-\x1f]/.test(title)))
) {
  console.error(
    "node create.mjs <新目录> [operations|development] [工作台名称]",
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
update("workbench.manifest.json", (m) => Object.assign(m, { role, name }));
update("src-tauri/tauri.conf.json", (c) => {
  c.identifier = "com.qizhi.workbench.w" + randomUUID().replaceAll("-", "");
  c.app.windows[0].title = name;
});
console.log(
  "已创建 " +
    target +
    "，请先完善 WORKBENCH.md，再运行 pnpm install --frozen-lockfile 和 pnpm dev。",
);
