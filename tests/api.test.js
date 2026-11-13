import { test } from "node:test";
import assert from "node:assert/strict";
import { createAdminClient, API_URL } from "../src/api.js";

const row = (id) => ({
  id,
  title: `Chart ${id}`,
  status: "pending",
  tags: ["森林图"],
  r_code: "plot(1)",
  r2_url: "https://example.org/chart.png",
});
test("admin pagination, exact headers and deduplicated full records", async () => {
  const calls = [];
  const client = createAdminClient(" test-key ", async (url, options) => {
    calls.push({ url, options });
    return Response.json(
      calls.length === 1
        ? { ok: true, items: [row(3), row(2)], next_cursor: 2 }
        : { ok: true, items: [row(2), row(1)], next_cursor: null },
    );
  });
  assert.deepEqual(
    (await client.list()).map((item) => item.id),
    [3, 2, 1],
  );
  assert.equal(calls[1].url, `${API_URL}/admin/list?limit=100&cursor=2`);
  assert.equal(calls[0].options.headers["X-Admin-Key"], "test-key");
  assert.equal(calls[0].options.body, undefined);
  assert.equal(calls[0].options.redirect, "error");
});
test("update/delete contracts and no write retries", async () => {
  const calls = [];
  const client = createAdminClient("test", async (url, options) => {
    calls.push({ url, options });
    return Response.json({ ok: true });
  });
  await client.update(2, "published");
  await client.remove(2);
  assert.deepEqual(
    calls.map((call) => JSON.parse(call.options.body)),
    [{ id: 2, status: "published" }, { id: 2 }],
  );
  assert.ok(calls.every((call) => call.options.method === "POST"));
  assert.throws(() => client.update(2, "unknown"));
  let attempts = 0;
  const failed = createAdminClient("test", async () => {
    attempts++;
    throw new Error("network");
  });
  await assert.rejects(failed.remove(2), /先刷新/);
  assert.equal(attempts, 1);
});
test("auth errors, invalid pagination, abort and unsafe image URL", async () => {
  assert.throws(() => createAdminClient(" "));
  await assert.rejects(
    createAdminClient("wrong", async () =>
      Response.json({ ok: false }, { status: 403 }),
    ).list(),
    (error) => error.status === 403,
  );
  await assert.rejects(
    createAdminClient("test", async () =>
      Response.json({ ok: true, items: [], next_cursor: 3 }),
    ).list(),
    /分页/,
  );
  const client = createAdminClient("test", async () =>
    Response.json({
      ok: true,
      items: [{ ...row(1), r2_url: "javascript:alert(1)" }],
      next_cursor: null,
    }),
  );
  assert.equal((await client.list())[0].r2_url, "");
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    createAdminClient("test", async (_url, options) => {
      options.signal.throwIfAborted();
    }).list(controller.signal),
    { name: "AbortError" },
  );
});
