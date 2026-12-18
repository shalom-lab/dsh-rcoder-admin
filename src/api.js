export const API_URL = "https://rcoder-chart-library.shalom-lab.workers.dev";

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status;
  }
}

export function createAdminClient(key, fetcher = fetch) {
  const adminKey = key.trim();
  if (!adminKey) throw new ApiError("请先填写 Admin Key");
  async function request(path, { body, signal } = {}) {
    let response;
    try {
      response = await fetcher(`${API_URL}${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers: {
          "X-Admin-Key": adminKey,
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(30000)])
          : AbortSignal.timeout(30000),
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new ApiError(
        body === undefined
          ? "连接失败或超时，请检查网络及 Worker 的跨域配置。"
          : "请求未能确认结果。请先刷新列表核对，再决定是否重试。",
      );
    }
    let result;
    try {
      result = await response.json();
    } catch {
      throw new ApiError(
        `服务返回了无效数据（HTTP ${response.status}）`,
        response.status,
      );
    }
    if (!response.ok || !result.ok) {
      throw new ApiError(
        response.status === 403
          ? "访问被拒绝，请检查 Admin Key 和站点来源是否已放行。"
          : result.error?.message || `请求失败（HTTP ${response.status}）`,
        response.status,
      );
    }
    return result;
  }
  return {
    reviewSettings(body, signal) {
      return request('/admin/review-settings',{body,signal});
    },
    clearMarks(markIds, signal) {
      return request('/admin/clear-ai-marks',{body:{mark_ids:markIds},signal});
    },
    reviews(id, cursor, signal) {
      const params = new URLSearchParams({id:String(id)});
      if (cursor) params.set('cursor', String(cursor));
      return request('/admin/reviews?'+params,{signal});
    },
    async list(signal) {
      const rows = new Map();
      let cursor = null;
      do {
        const params = new URLSearchParams({ limit: "100" });
        if (cursor !== null) params.set("cursor", String(cursor));
        const result = await request(`/admin/list?${params}`, { signal });
        if (!Array.isArray(result.items))
          throw new ApiError("投稿列表格式不正确");
        for (const row of result.items) {
          if (
            !Number.isSafeInteger(row.id) ||
            row.id < 1 ||
            !["pending", "published", "rejected"].includes(row.status)
          )
            throw new ApiError("投稿记录格式不正确");
          rows.set(row.id, {
            ...row,
            title: String(row.title || ""),
            category: String(row.category || ""),
            tags: Array.isArray(row.tags)
              ? row.tags.filter((tag) => typeof tag === "string")
              : [],
            r_code: String(row.r_code || ""),
            r2_url: /^https:\/\//i.test(row.r2_url || "") ? row.r2_url : "",
          });
        }
        const next = result.next_cursor ?? null;
        if (
          next !== null &&
          (!Number.isSafeInteger(next) ||
            next < 1 ||
            (cursor !== null && next >= cursor))
        )
          throw new ApiError("分页游标不正确，请刷新重试");
        cursor = next;
      } while (cursor !== null);
      return [...rows.values()].sort((a, b) => b.id - a.id);
    },
    update(id, status, signal) {
      if (
        !Number.isSafeInteger(id) ||
        id < 1 ||
        !["pending", "published", "rejected"].includes(status)
      )
        throw new ApiError("审核参数无效");
      return request("/admin/update", { body: { id, status }, signal });
    },
    edit(id, fields, signal) {
      return request('/admin/update', { body: { id, ...fields }, signal });
    },
    remove(id, signal) {
      if (!Number.isSafeInteger(id) || id < 1)
        throw new ApiError("投稿编号无效");
      return request("/admin/delete", { body: { id }, signal });
    },
  };
}
