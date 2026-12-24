import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { discover } from "../skills/qizhi-workbench-builder/scripts/discover.mjs";
import {
  exeName,
  releaseArtifact,
} from "../skills/qizhi-workbench-builder/assets/desktop/scripts/build-exe.mjs";
const create = fileURLToPath(
  new URL(
    "../skills/qizhi-workbench-builder/scripts/create.mjs",
    import.meta.url,
  ),
);
test("按会话读取两页知识库，排除原始身份字段和响应中的其他数据", async (t) => {
  const server = createServer(async (req, res) => {
    const user = req.headers.authorization === "Bearer sample-A" ? "a" : "b";
    let body = "";
    for await (const chunk of req) body += chunk;
    const reply = (x) => res.end(JSON.stringify(x));
    if (req.url === "/v1/session" && req.method === "GET")
      return reply({ id: "private-user-id", role: "user" });
    if (req.url === "/v1/tasks/capability-options" && req.method === "GET")
      return reply([
        {
          capability: "analysis",
          agentId: "a",
          effect: "read",
          version: "1",
          internal: "private",
        },
      ]);
    if (
      req.url === "/v1/knowledge/knowledge_datasets_list" &&
      req.method === "POST"
    ) {
      const { page } = JSON.parse(body);
      return reply({
        items: [{ id: user + page, name: "library", secret: "private" }],
        nextPage: page === 1 ? 2 : null,
      });
    }
    res.writeHead(404).end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port;
  const [a, b] = await Promise.all(
    ["sample-A", "sample-B"].map((token) => discover(url, token)),
  );
  assert.deepEqual(
    a.datasets.map((d) => d.id),
    ["a1", "a2"],
  );
  assert.deepEqual(
    b.datasets.map((d) => d.id),
    ["b1", "b2"],
  );
  assert.doesNotMatch(JSON.stringify([a, b]), /private|sample-/);
});
test("无权时中止且不输出响应正文", async () => {
  const denied = async () => new Response("private", { status: 403 });
  await assert.rejects(discover("https://example.com", "sample", denied), {
    message: "/v1/session HTTP 403",
  });
  await assert.rejects(
    discover("http://example.com", "sample", denied),
    /HTTPS/,
  );
});
test("按工作台名称生成有效 Windows 文件名", () => {
  assert.equal(exeName("我的值班台"), "我的值班台.exe");
  assert.equal(exeName("运维/主机:02"), "运维_主机_02.exe");
  assert.equal(exeName("CON"), "qizhi-workbench.exe");
});

test("从 Cargo 回执定位本次编译的主程序，不猜测 target 目录", () => {
  const app = {
    reason: "compiler-artifact",
    target: { kind: ["bin"], name: "qizhi-workbench" },
    executable: join("独立目录", "release", "qizhi-workbench.exe"),
  };
  const wrong = JSON.stringify({ ...app, profile: { test: true } });
  assert.throws(() => releaseArtifact(wrong), /Windows/);
  assert.equal(
    releaseArtifact(wrong + "\n" + JSON.stringify(app)),
    app.executable,
  );
});

test("初始化独立项目，保留原项目和锁文件", () => {
  const root = mkdtempSync(join(tmpdir(), "qizhi-kit-"));
  const ids = new Set();
  for (const role of ["development", "operations"]) {
    const path = join(root, role);
    const run = () =>
      spawnSync(
        process.execPath,
        [create, path, role, "示例工作台", "--source-only"],
        {
          encoding: "utf8",
        },
      );
    const result = run();
    assert.equal(result.status, 0, result.stderr);
    const read = (name) => readFileSync(join(path, name), "utf8");
    assert.equal(JSON.parse(read("workbench.manifest.json")).role, role);
    assert.equal(
      JSON.parse(read("package.json")).scripts.exe,
      "node scripts/build-exe.mjs",
    );
    assert.equal(existsSync(join(path, "release")), false);
    ids.add(JSON.parse(read("src-tauri/tauri.conf.json")).identifier);
    for (const n of [
      "pnpm-lock.yaml",
      "src-tauri/Cargo.lock",
      "scripts/build-exe.mjs",
      "src/sdk.ts",
      "src/main.tsx",
      ".gitignore",
    ])
      assert.ok(read(n).length);
    for (const n of [
      "node_modules",
      "dist",
      "src-tauri/target",
      "src-tauri/gen",
    ])
      assert.equal(existsSync(join(path, n)), false);
    writeFileSync(join(path, "WORKBENCH.md"), "saved");
    assert.notEqual(run().status, 0);
    assert.equal(read("WORKBENCH.md"), "saved");
  }
  assert.equal(ids.size, 2);
});
