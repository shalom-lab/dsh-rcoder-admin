# Rcoder 图库管理

独立的 GitHub Pages 管理站，视觉参考 [rplot](https://shalom-lab.github.io/rplot/)。通过 Cloudflare Worker 读取和审核 Rcoder 投稿；D1 是唯一数据源，R2 保存图片。

站点：https://shalom-lab.github.io/dsh-rcoder-admin/

## 使用

1. 打开页面，填写 Worker 的 `ADMIN_SECRET`（Admin Key），点击「连接管理」。无需 GitHub Token 或 Cloudflare API Token。
2. 按待审核 / 已发布 / 已驳回、分类、标签和关键词浏览。
3. 点击图片，查看大图和完整 R 代码，可复制或下载 `.R` 文件。
4. 点击「发布」「驳回」「退回待审」修改状态，完成后自动刷新列表。
5. 「AI 处理」只显示最近由 AI 发布或驳回、尚未人工核查的投稿。可在详情中单独清标，或勾选多张、全选当前筛选结果并清除 AI 标记。清标保留发布状态和审核历史。人工改变状态会移除标记，改标题、分类和标签会保留标记。
6. 删除须二次确认，会同时删除 D1 记录和 R2 图片。删除中断的记录可重试删除。

密钥在验证成功后保存到当前浏览器的 localStorage，键名为 `cloudflare-rcoder-admin-key`。可在顶部密钥设置框填写，也可事先写入 localStorage；启动会自动读并连接，无需先打开设置。刷新后保留，点击「退出」并确认后清除；鉴权失败也会清除失效密钥。不写入 sessionStorage、URL 或仓库。源码公开不影响 Worker 的管理员鉴权。不要将真实密钥写入代码、构建环境或 GitHub Actions Secrets；这个静态站不需要部署密钥。

## 接口

固定网关：`https://rcoder-chart-library.shalom-lab.workers.dev`，定义在 `src/api.js`。

| 功能     | 请求                                 | 参数                                           |
| -------- | ------------------------------------ | ---------------------------------------------- |
| 清除 AI 标记 | POST `/admin/clear-ai-marks` | `{mark_ids}`，传入审核记录编号，每批不超过 100 个 |
| 全部投稿 | GET `/admin/list?limit=100&cursor=…` | 自动读取全部分页，包含完整 R 代码              |
| 审核状态 | POST `/admin/update`                 | `{id, status}`，pending / published / rejected |
| 永久删除 | POST `/admin/delete`                 | `{id}`                                         |

以上请求携带 `X-Admin-Key`。不直接调用 Cloudflare 管理 API，也不直接连接 D1 / R2。当前 Worker 仅支持修改状态，尚不支持编辑标题、分类、标签、R 代码或替换图片。

Worker `ALLOWED_ORIGINS` 已包含 `https://shalom-lab.github.io`。本地联调时需额外放行开发地址 `http://127.0.0.1:5174`；不要使用 `*` 代替管理员来源配置。浏览器显示图片不要求 R2 CORS；本页用打开原图链接，不跨域读取图片二进制。

## 开发与验证

Node.js 22：

```sh
npm ci
npm run dev
npm test
npm run build
npx playwright install chromium
npm run test:ui
```

本地地址：`http://127.0.0.1:5174/dsh-rcoder-admin/`。浏览器测试拦截 API 并使用测试数据，不连接真实数据库、不读取真实密钥、不修改线上投稿。

React + Vite；无运行时 CDN 依赖。样式使用 rplot 暖米色与珊瑚色体系，桌面左侧导航 + 瀑布流卡片，移动端导航横排。

## 部署

仓库 Settings → Pages → Source 设为 GitHub Actions。推送 `main` 后，工作流执行测试、构建并发布 `dist`。Vite base 固定为 `/dsh-rcoder-admin/`，同时生成 `admin.html` 和 `404.html` 入口。修改仓库名时同步修改 base。

连接 403：检查 Admin Key 与 Worker 来源白名单；网络错误：检查 Worker 可达性。修改请求超时不会自动重试，请先刷新核对实际状态，避免重复操作。

连接后可从右上角「设置」查看 Worker API 地址与密钥保存状态，Admin Key 默认隐藏，可显示或修改。新密钥验证成功后才替换当前连接与本地保存值；验证失败保留旧配置。投稿详情的编辑表单提供字数提示、重置及保存状态。

断开连接入口位于「设置」弹窗，可点击「断开并清除密钥」，或清空 Admin Key 后保存。确认后清除浏览器密钥并断开管理连接，投稿数据不受影响。

### 后台任务队列

修改信息、审核状态及删除操作提交后立即进入右下角任务队列并关闭详情，可继续浏览和提交其他投稿。任务依次执行，同一投稿在任务结束前锁定，成功后同步列表；失败保留原因，不自动重试写请求。队列仅在当前页面运行，刷新或关闭页面会中断等待中的任务；已发出的写入可能已生效，应刷新核对。完成或失败的条目可用「清除已结束」移除。
