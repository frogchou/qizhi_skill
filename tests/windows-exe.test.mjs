// Opt in on an interactive Windows build machine. This test compiles and starts a real EXE.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

test(
  "默认生成器交付可移走运行的 Windows 工作台",
  {
    skip: process.platform !== "win32" || process.env.QIZHI_TEST_EXE !== "1",
  },
  () => {
    const root = fileURLToPath(new URL("../", import.meta.url));
    const create = join(
      root,
      "skills",
      "qizhi-workbench-builder",
      "scripts",
      "create.mjs",
    );
    mkdirSync(join(root, ".build"), { recursive: true });
    const output = mkdtempSync(join(root, ".build", "exe-test-"));
    const name = "我的值班台";
    const project = join(output, "独立 项目");
    const build = spawnSync(
      process.execPath,
      [create, project, "operations", name],
      {
        cwd: root,
        stdio: "inherit",
        windowsHide: true,
        env: {
          ...process.env,
          CARGO_TARGET_DIR:
            process.env.CARGO_TARGET_DIR || join(root, ".build", "target"),
        },
      },
    );
    assert.equal(build.status, 0, build.error?.message);
    const exe = join(project, "release", name + ".exe");
    assert.ok(statSync(exe).size > 0);
    const clean = mkdtempSync(join(output, "isolated-"));
    const copy = join(clean, "sample.exe");
    copyFileSync(exe, copy);
    for (const [title, expected] of [
      [name, 42],
      ["其他工作台", 43],
    ]) {
      const probe = spawnSync(copy, ["--qizhi-build-probe", title], {
        cwd: clean,
        windowsHide: true,
        timeout: 45000,
      });
      assert.equal(probe.status, expected, probe.error?.message);
    }
  },
);
