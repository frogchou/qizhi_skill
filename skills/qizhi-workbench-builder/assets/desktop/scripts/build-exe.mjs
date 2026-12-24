import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmdirSync,
  statSync,
} from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const project = fileURLToPath(new URL("../", import.meta.url));

export function exeName(title) {
  const stem = title
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .trim()
    .replace(/[. ]+$/g, "");
  const reserved = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(\.|$)/i;
  return (stem && !reserved.test(stem) ? stem : "qizhi-workbench") + ".exe";
}

// Use Cargo's actual artifact path, including custom target directories and target triples.
export function releaseArtifact(log) {
  for (const line of log.split(/\r?\n/)) {
    if (!line.startsWith("{")) continue;
    const item = JSON.parse(line);
    if (
      item.reason === "compiler-artifact" &&
      item.target?.kind?.includes("bin") &&
      item.target.name === "qizhi-workbench" &&
      !item.profile?.test &&
      item.executable &&
      basename(item.executable) === "qizhi-workbench.exe"
    )
      return item.executable;
  }
  throw Error("Cargo 没有返回 Windows 工作台 EXE，请检查主机与编译目标。");
}

function run(command, args, step, capture = false) {
  const result = spawnSync(command, args, {
    cwd: project,
    windowsHide: true,
    stdio: ["ignore", capture ? "pipe" : "inherit", "inherit"],
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error || result.status !== 0)
    throw Error(
      step + "失败。" + (result.error?.message ?? "请检查上方日志。"),
    );
  return result.stdout;
}

function build() {
  if (process.platform !== "win32")
    throw Error(
      "需要在 Windows 上构建 EXE。已保留源码，请在 Windows 上继续构建。",
    );
  const { name } = JSON.parse(
    readFileSync(join(project, "workbench.manifest.json"), "utf8"),
  );
  const file = exeName(name);
  run("cargo", ["--version"], "检查 Rust 和 Cargo");
  // Only fixed pnpm commands use cmd.exe. Names, paths and user input never enter a shell command.
  run(
    "cmd.exe",
    ["/d", "/c", "pnpm install --frozen-lockfile"],
    "安装锁定依赖（需要 Node.js 24 和 pnpm 11.7）",
  );
  run("cmd.exe", ["/d", "/c", "pnpm run build"], "构建前端");
  const result = run(
    "cargo",
    [
      "build",
      "--locked",
      "--release",
      "--manifest-path",
      "src-tauri/Cargo.toml",
      "--features",
      "tauri/custom-protocol",
      "--message-format=json-render-diagnostics",
    ],
    "编译 Windows 程序（需要 MSVC C++ 工具链）",
    true,
  );
  const artifact = releaseArtifact(result);
  const out = join(project, "release");
  mkdirSync(out, { recursive: true });
  const scratch = mkdtempSync(join(out, ".verify-"));
  const candidate = join(scratch, file);
  copyFileSync(artifact, candidate);
  // Launch from a directory containing only the EXE. Reject an ordinary exit,
  // a blank window or an old application accidentally taken from the cache.
  const { status, error } = spawnSync(
    candidate,
    ["--qizhi-build-probe", name],
    {
      cwd: scratch,
      timeout: 45000,
      windowsHide: true,
      stdio: "ignore",
    },
  );
  if (error || status !== 42)
    throw Error(
      "EXE 启动自检未通过，请检查 WebView2、桌面会话和演示首页加载。" +
        (error?.message ?? "退出码 " + status),
    );
  const target = join(out, file);
  renameSync(candidate, target);
  rmdirSync(scratch);
  console.log("已验证 Windows Release 程序，演示首页加载成功。");
  console.log("EXE：" + target + "（" + statSync(target).size + " 字节）");
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    build();
  } catch (e) {
    console.error(e.message);
    console.error(
      "本次没有交付新 EXE。修复后进入 " +
        project +
        " 并重新运行 node scripts/build-exe.mjs。",
    );
    process.exitCode = 1;
  }
}
