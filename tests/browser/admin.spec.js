import { test, expect } from "@playwright/test";

test("connect, filter, code preview, publish, delete confirmation, logout", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let rows = [
    {
      id: 2,
      title: "免疫细胞风险森林图",
      category: "森林图",
      tags: ["风险比"],
      status: "pending",
      r_code: "plot(1:10)",
      r2_url: "https://images.example.test/forest.png",
      submitter: "研究员",
      create_at: "2026-11-13 12:00:00",
    },
    {
      id: 1,
      title: "鸢尾花分布",
      category: "分布展示",
      tags: ["iris"],
      status: "published",
      r_code: "plot(iris)",
      r2_url: "https://images.example.test/iris.png",
      create_at: "2026-11-13 11:00:00",
    },
  ];
  const writes = [];
  await page.route("https://images.example.test/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="400"><rect width="500" height="400" fill="white"/><path d="M60 40v300h380 M100 120h210 M140 180h210 M80 240h240" fill="none" stroke="#739c85" stroke-width="4"/><circle cx="190" cy="120" r="9" fill="#c4786a"/><circle cx="260" cy="180" r="9" fill="#c4786a"/><circle cx="170" cy="240" r="9" fill="#c4786a"/></svg>',
    }),
  );
  await page.route(
    "https://rcoder-chart-library.shalom-lab.workers.dev/**",
    async (route) => {
      const req = route.request();
      if (req.headers()["x-admin-key"] !== "test-only-key")
        return route.fulfill({ status: 403, json: { ok: false } });
      if (req.method() === "POST") {
        const body = req.postDataJSON();
        writes.push({ path: new URL(req.url()).pathname, body });
        rows = req.url().endsWith("/delete")
          ? rows.filter((row) => row.id !== body.id)
          : rows.map((row) =>
              row.id === body.id ? { ...row, status: body.status } : row,
            );
        return route.fulfill({ json: { ok: true } });
      }
      await route.fulfill({
        json: { ok: true, items: rows, next_cursor: null },
      });
    },
  );
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "管理你的图表收藏" }),
  ).toBeVisible();
  await page.getByLabel("Admin Key", { exact: true }).fill("wrong");
  await page.getByRole("button", { name: "连接管理" }).click();
  await expect(page.getByRole("alert")).toContainText("访问被拒绝");
  await page.getByLabel("Admin Key", { exact: true }).fill("test-only-key");
  await page.getByRole("button", { name: "连接管理" }).click();
  await expect(page.locator(".chart-card")).toHaveCount(2);
  await expect(page.locator(".connect-form")).toHaveCount(0);
  await page.screenshot({
    path: "test-results/gallery-desktop.png",
    fullPage: true,
  });
  await page
    .getByRole("navigation", { name: "审核状态" })
    .getByRole("button", { name: /待审核/ })
    .click();
  await expect(page.locator(".chart-card")).toHaveCount(1);
  await page
    .getByRole("button", { name: "查看 免疫细胞风险森林图", exact: true })
    .click();
  await page.getByRole("tab", { name: "R 代码" }).click();
  await expect(page.locator("pre")).toContainText("plot(1:10)");
  await page.getByRole("button", { name: "发布", exact: true }).click();
  await expect(page.locator("dialog")).toHaveCount(0);
  await expect(page.locator(".task-row.succeeded")).toHaveCount(1);
  await expect(page.locator(".chart-card")).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "审核状态" })
    .getByRole("button", { name: /全部投稿/ })
    .click();
  await page.getByLabel("搜索投稿").fill("免疫");
  await expect(page.locator(".chart-card")).toHaveCount(1);
  await page
    .getByRole("button", { name: "查看 免疫细胞风险森林图", exact: true })
    .click();
  await page.getByRole("button", { name: "删除", exact: true }).click();
  expect(writes).toHaveLength(1);
  await page.getByRole("button", { name: "取消", exact: true }).click();
  await page.getByRole("button", { name: "删除", exact: true }).click();
  await page.getByRole("button", { name: "确认永久删除" }).click();
  await expect(page.locator("dialog")).toHaveCount(0);
  expect(writes).toEqual([
    { path: "/admin/update", body: { id: 2, status: "published" } },
    { path: "/admin/delete", body: { id: 2 } },
  ]);
  await page.getByLabel("搜索投稿").fill("");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/gallery-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(
    await page.evaluate(() => ({
      local: localStorage.length,
      session: sessionStorage.length,
    })),
  ).toEqual({ local: 1, session: 0 });
  expect(await page.evaluate(() => localStorage.getItem("cloudflare-rcoder-admin-key"))).toBe("test-only-key");
  await page.reload();
  await expect(page.locator(".chart-card")).toHaveCount(1);
  await expect(page.locator(".connect-form")).toHaveCount(0);
  await page.getByRole("button", {name:"设置",exact:true}).click();
  await page.getByRole("button", { name: "断开并清除密钥", exact: true }).click();
  await page.getByRole('button',{name:'取消',exact:true}).click();
  await expect(page.locator(".chart-card")).toHaveCount(1);
  await page.getByRole("button", { name: "断开并清除密钥", exact: true }).click();
  await page.getByRole('button',{name:'确认断开',exact:true}).click();
  await expect(page.locator(".chart-card")).toHaveCount(0);
  await expect(page.getByLabel("Admin Key", { exact: true })).toHaveValue("");
  expect(await page.evaluate(() => localStorage.getItem("cloudflare-rcoder-admin-key"))).toBeNull();
  expect(errors).toEqual([]);
});
