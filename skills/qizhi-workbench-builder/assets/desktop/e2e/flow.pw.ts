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
    await click("连接设置");
    await expect(page.getByText(/浏览器仅使用/)).toBeVisible();
    await click("关闭");
    await click("新建工单");
    await page.locator("dialog textarea").fill("测试工单，检查一次交付");
    await page.locator("dialog select").first().selectOption({ index: 1 });
    await page.locator("dialog input[type=file]").setInputFiles({
      name: "example.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("synthetic"),
    });
    await click("确认提交");
    await expect(page.locator(".detail h2")).toHaveText(
      "测试工单，检查一次交付",
    );
    await page.locator(".ask textarea").fill("模拟材料");
    await click("企业知识");
    await page.getByRole("searchbox").fill(scenario.article);
    await click("检索");
    await expect(page.getByText(/演示摘录/)).toContainText(scenario.excerpt);
    await click("处理记录");
    await expect(page.locator(".ask textarea")).toHaveValue("模拟材料");
    await click("提交补充");
    await click("查看并验收成果");
    const download = page.waitForEvent("download");
    await click("交付摘要.txt");
    expect((await download).suggestedFilename()).toBe("交付摘要.txt");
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
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    expect(issues).toEqual([]);
  } finally {
    await server.close();
  }
});
