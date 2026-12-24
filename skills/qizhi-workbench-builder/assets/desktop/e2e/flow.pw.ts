import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import config from "../workbench.manifest.json" with { type: "json" };
import scenario from "../src/scenario.json" with { type: "json" };
test("独立运行的工作台流程", async ({ page }) => {
  const issues: string[] = [];
  page.on("pageerror", (e) => issues.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) issues.push(m.text());
  });
  const { createServer } = await import("vite");
  const server = await createServer({
    server: { host: "127.0.0.1", port: 0, hmr: false },
  });
  await server.listen();
  try {
    await page.goto(server.resolvedUrls!.local[0]);
    await expect(page).toHaveTitle(config.name + " · 栖知");
    await expect(page.locator(".row")).toHaveCount(5);
    await expect(page.locator("vite-error-overlay")).toHaveCount(0);
    if (config.layout !== "board")
      await expect(page.locator(".ask")).toBeVisible();
    if (process.env.QIZHI_PREVIEW)
      await page.screenshot({ path: process.env.QIZHI_PREVIEW });
    const board = config.layout === "board";
    await expect(page.locator("h1")).toHaveText(scenario.heading);
    if (board) await page.getByText(scenario.names[0], { exact: true }).click();
    await expect(page.locator(".ask")).toContainText(scenario.prompt);
    if (board)
      await page.getByRole("button", { name: "关闭", exact: true }).click();
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    if (process.env.QIZHI_PREVIEW) {
      await page.locator(".row").filter({ hasText: scenario.names[2] }).click();
      await expect(
        page.getByRole("button", { name: "导出正文" }),
      ).toBeVisible();
      await page.screenshot({
        path: process.env.QIZHI_PREVIEW.replace(".png", "-delivery.png"),
      });
      if (board) await click("关闭");
    }
    await click("连接设置");
    await expect(page.getByText(/浏览器仅使用/)).toBeVisible();
    await click("关闭");
    await click("新建工单");
    await page
      .locator("dialog textarea")
      .fill("# 测试工单，检查一次交付\n\n**工作要求**");
    await page.locator("dialog select").first().selectOption({ index: 1 });
    await page.locator("dialog input[type=file]").setInputFiles({
      name: "example.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("synthetic"),
    });
    await click("确认提交");
    await expect(page.locator(".order-title")).toHaveText(
      "测试工单，检查一次交付",
    );
    const tab = (name: string) => page.getByRole("tab", { name, exact: true });
    await expect(page.getByRole("tab")).toHaveText([
      "任务编排",
      "质检验收",
      "交付内容",
      "执行记录",
    ]);
    await expect(tab("任务编排")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".plan strong")).toHaveText("工作要求");
    await expect(page.locator(".timeline")).toHaveCount(0);
    const input =
      "**模拟材料**\n\n|项目|数量|\n|---|---|\n|清单|2|\n\n- 概要\n\n`编号`\n\n![外部图片](https://example.invalid/image)\n<script>window.unexpected=true</script>";
    await page.locator(".ask textarea").fill(input);
    await tab("执行记录").click();
    await expect(page.locator(".timeline")).toContainText("已受理");
    await tab("任务编排").click();
    await click("企业知识");
    await page.getByRole("searchbox").fill(scenario.article);
    await click("检索");
    await expect(page.getByText(/演示摘录/)).toContainText(scenario.excerpt);
    await page
      .locator("dialog[open]")
      .last()
      .getByRole("button", { name: "关闭", exact: true })
      .click();
    await expect(page.locator(".ask textarea")).toHaveValue(input);
    await click("提交补充");
    await expect(page.locator(".badge")).toHaveText("待验收");
    await expect(tab("任务编排")).toHaveAttribute("aria-selected", "true");
    await click("查看质检并验收");
    await expect(
      page.getByRole("tabpanel").locator("article > strong"),
    ).toContainText("通过");
    await click("查看交付内容");
    await expect(page.locator(".markdown table td").first()).toHaveText("清单");
    await expect(page.locator(".markdown code")).toHaveText("编号");
    await expect(page.locator(".markdown img,.markdown script")).toHaveCount(0);
    await click("预览 交付摘要.md");
    await expect(page.locator(".preview strong")).toHaveText("模拟材料");
    await expect(page.locator(".preview table")).toHaveCount(1);
    await click("收起预览 交付摘要.md");
    const download = page.waitForEvent("download");
    await click("下载 交付摘要.md");
    const file = await download;
    expect(file.suggestedFilename()).toBe("交付摘要.md");
    expect(await readFile(await file.path(), "utf8")).toContain(input);
    await expect(page.getByRole("status")).toHaveText("已保存");
    const exported = page.waitForEvent("download");
    await click("导出正文");
    const saved = await exported;
    expect(saved.suggestedFilename()).toBe("交付正文-1.md");
    expect(await readFile(await saved.path(), "utf8")).toContain(input);
    await click("验收成果");
    await click("确认通过");
    await expect(page.locator(".badge")).toHaveText("已验收");
    if (board) await click("关闭");
    else {
      await click("进行中");
      await click("停止工单");
      await click("确认停止");
      await expect(page.getByText("本页没有匹配的工单")).toBeVisible();
      await click("全部");
    }
    await page.locator(".row").filter({ hasText: scenario.names[4] }).click();
    await expect(tab("质检验收")).toHaveAttribute("aria-selected", "true");
    if (board) await click("关闭");
    await page.locator(".row").filter({ hasText: scenario.names[2] }).click();
    await expect(tab("交付内容")).toHaveAttribute("aria-selected", "true");
    await tab("交付内容").press("ArrowRight");
    await expect(tab("执行记录")).toHaveAttribute("aria-selected", "true");
    await tab("交付内容").click();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole("tabpanel")).toHaveCount(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    expect(issues).toEqual([]);
  } finally {
    await server.close();
  }
});
