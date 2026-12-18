import { useEffect, useRef, useState } from "react";
import { API_URL, createAdminClient } from "./api.js";
import { createTaskQueue } from "./task-queue.js";
import { ReviewHistory, ReviewSettings } from "./Review.jsx";

const KEY_STORAGE = "cloudflare-rcoder-admin-key";
function readSavedKey() {
  try { return localStorage.getItem(KEY_STORAGE)?.trim() || ""; }
  catch { return ""; }
}

const statuses = {
  all: "全部投稿",
  pending: "待审核",
  published: "已发布",
  rejected: "已驳回",
};
const paths = {
  spark: "M10 3l2.4 6.6L19 12l-6.6 2.4L10 21l-2.4-6.6L1 12l6.6-2.4z M19 2v6m-3-3h6",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  search: "M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  refresh: "M20 7a9 9 0 1 0 1 8 M20 2v5h-5",
  lock: "M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4",
  exit: "M9 3H4v18h5 M10 12h11 M17 8l4 4-4 4",
  close: "M6 6l12 12 M6 18L18 6",
  check: "M5 12l4 4L19 6",
  clock: "M12 8v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  trash: "M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7",
  code: "M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18",
  image: "M3 3h18v18H3z M3 17l6-6 4 4 3-3 5 5 M8 7h.01",
  settings: "M4 7h5m4 0h7 M4 17h9m4 0h3 M11 5a2 2 0 1 0 0 4 2 2 0 1 0 0-4 M15 15a2 2 0 1 0 0 4 2 2 0 1 0 0-4",
  download: "M12 3v12 M7 10l5 5 5-5 M4 17v4h16v-4",
};
function Icon({ name, size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.grid} />
    </svg>
  );
}
function Badge({ item }) {
  return (
    <span className={`badge ${item.delete_pending ? "deleting" : item.status}`}>
      {item.delete_pending ? "删除待重试" : statuses[item.status]}
    </span>
  );
}
function dateLabel(value) {
  const date = new Date(
    String(value || "").replace(" ", "T") +
      (/Z|[+-]\d\d:\d\d$/.test(value || "") ? "" : "Z"),
  );
  return Number.isNaN(date.getTime())
    ? "时间未知"
    : date.toLocaleString("zh-CN", { hour12: false });
}

function ChartImage({ item, large = false }) {
  const [failed, setFailed] = useState(false);
  return failed || !item.r2_url ? (
    <div className="image-error">
      <Icon name="image" size={30} />
      <span>图片暂时无法加载</span>
    </div>
  ) : (
    <img
      src={item.r2_url}
      alt={item.title || `投稿 #${item.id}`}
      className={large ? "large-image" : ""}
      loading={large ? "eager" : "lazy"}
      draggable="false"
      onError={() => setFailed(true)}
    />
  );
}

function ConnectionSettings({ currentKey, busy, error, onSave, onClose, onDisconnect }) {
  const ref = useRef(null);
  const [confirming,setConfirming] = useState(false);
  const [draft, setDraft] = useState(currentKey);
  const [visible, setVisible] = useState(false);
  useEffect(() => {ref.current.showModal();}, []);
  return <dialog ref={ref} className="settings-dialog" aria-label="连接设置" onCancel={e => {e.preventDefault(); if (!busy) onClose();}}>
    <div className="settings-heading"><div><h2>连接设置</h2><p>查看当前连接，或更换管理密钥。</p></div><button className="icon-button" aria-label="关闭设置" disabled={busy} onClick={onClose}><Icon name="close"/></button></div>
    {confirming ? <div className="settings-form">
      <strong>断开连接并清除本机密钥？</strong>
      <p>下次管理图库时需要重新输入密钥。投稿与审核记录将保留。</p>
      <div className="editor-actions"><button onClick={()=>setConfirming(false)}>取消</button>
        <button className="danger solid" onClick={onDisconnect}>确认断开</button></div>
    </div> : <form className="settings-form" onSubmit={async e => {e.preventDefault(); if (!draft.trim()) {setConfirming(true); return;} if (await onSave(draft)) onClose();}}>
      <label className="editor-field"><span>Worker API</span><input aria-label="Worker API" value={API_URL} readOnly/><small>当前图库使用的服务地址</small></label>
      <label className="editor-field"><span>Admin Key</span><div className="key-control"><input aria-label="Admin Key" type={visible ? 'text' : 'password'} autoComplete="off" spellCheck={false} value={draft} disabled={busy} onChange={e => setDraft(e.target.value)}/><button type="button" aria-pressed={visible} onClick={() => setVisible(v => !v)}>{visible ? '隐藏' : '显示'}</button></div><small>{readSavedKey() ? '已保存在当前浏览器，刷新后自动连接。' : '仅本次连接使用，尚未保存在浏览器。'}</small></label>
      {error && <div role="alert" className="alert error">{error}</div>}
      <div className="editor-actions settings-actions"><button type="button" className="danger" disabled={busy} onClick={()=>setConfirming(true)}>断开并清除密钥</button><span className="spacer"/><button type="button" disabled={busy} onClick={onClose}>取消</button><button className="primary" disabled={busy}>{busy ? '验证连接中…' : draft.trim() ? '验证并保存' : '清除并断开'}</button></div>
    </form>}
  </dialog>;
}

function Detail({ onClear, clearing, item, api, onClose, onAction, busy, error, pending }) {
  const [draft, setDraft] = useState({title: item.title, category: item.category, tags: item.tags.join(', ')});
  const [editError, setEditError] = useState('');
  useEffect(() => {setDraft({title: item.title, category: item.category, tags: item.tags.join(', ')});}, [item]);
  const draftTags = [...new Set(draft.tags.split(/[,，;；\n]/).map(tag => tag.trim()).filter(Boolean))];
  const unchanged = draft.title.trim() === item.title && draft.category.trim() === item.category && JSON.stringify(draftTags) === JSON.stringify(item.tags);

  const locked = busy || pending;
  const ref = useRef(null);
  const [tab, setTab] = useState("image");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState("");
  useEffect(() => {
    ref.current.showModal();
  }, []);
  function downloadCode() {
    const url = URL.createObjectURL(
      new Blob([item.r_code], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `chart-${item.id}.R`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <dialog
      ref={ref}
      className="detail"
      aria-label="投稿详情"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div className="detail-shell">
        <header className="detail-header">
          <div>
            <div className="eyebrow">
              投稿 #{item.id} <Badge item={item} />
              {item.ai_marked && <button className="ai-badge" disabled={locked || clearing || !unchanged || !!item.delete_pending}
                aria-label="清除 AI 标记" title="清除 AI 标记，保留发布状态和审核历史" onClick={()=>onClear([item])}>AI 处理 <Icon name="close" size={12}/></button>}
            </div>
            <h2>{item.title || "未命名作品"}</h2>
            <p>
              {item.category || "未分类"}
              {item.tags.length ? " · " + item.tags.join(" · ") : ""}
            </p>
          </div>
          <button
            className="icon-button"
            aria-label="关闭详情"
            onClick={onClose}
            disabled={busy}
          >
            <Icon name="close" />
          </button>
        </header>
        <div className="detail-toolbar">
          <div className="segmented" role="tablist" aria-label="预览内容">
            <button
              role="tab"
              aria-selected={tab === "image"}
              onClick={() => setTab("image")}
            >
              <Icon name="image" />
              图片
            </button>
            <button
              role="tab"
              aria-selected={tab === "code"}
              onClick={() => setTab("code")}
            >
              <Icon name="code" />R 代码
            </button>
          </div>
          <div className="toolbar-actions">
            {tab === "code" ? (
              <>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(item.r_code);
                      setCopied("已复制");
                    } catch {
                      setCopied("复制失败，可手动选择代码");
                    }
                  }}
                >
                  {copied || "复制代码"}
                </button>
                <button onClick={downloadCode}>
                  <Icon name="download" />
                  下载 .R
                </button>
              </>
            ) : item.r2_url ? (
              <a
                className="button"
                href={item.r2_url}
                target="_blank"
                rel="noreferrer"
              >
                打开原图 ↗
              </a>
            ) : null}
          </div>
        </div>
        <div className={`detail-body ${tab}`} role="tabpanel">
          {tab === "image" ? (
            <ChartImage item={item} large />
          ) : (
            <pre>
              <code>{item.r_code || "# 暂无 R 代码"}</code>
            </pre>
          )}
        </div>
        {error && (
          <div className="alert error" role="alert">
            {error}
          </div>
        )}
        {pending && <div className="alert" role="status">此投稿有未完成任务，可关闭详情继续浏览。</div>}
        <details className="metadata-editor">
          <summary>编辑投稿信息<span>标题、分类与标签</span></summary>
          <form className="metadata-form" onSubmit={event => {
            event.preventDefault();
            const tags = [...new Set(draft.tags.split(/[,，;；\n]/).map(tag => tag.trim()).filter(Boolean))];
            if (!draft.title.trim() || draft.title.trim().length > 10 || !draft.category.trim() || tags.length > 3 || tags.some(tag => tag.length > 40)) {setEditError('标题最多 10 字，分类不能为空，标签最多 3 个、每个最多 40 字。');return;}
            setEditError('');
            onAction(item, {title: draft.title.trim(), category: draft.category.trim(), tags});
          }}>
            <label className="editor-field"><span>标题<small>{draft.title.length}/10</small></span><input aria-label="标题" value={draft.title} maxLength={10} required disabled={locked} onChange={e => setDraft({...draft, title: e.target.value})}/></label>
            <label className="editor-field"><span>分类<small>{draft.category.length}/40</small></span><input aria-label="分类" value={draft.category} maxLength={40} required disabled={locked} onChange={e => setDraft({...draft, category: e.target.value})}/></label>
            <label className="editor-field editor-wide"><span>标签<small>{draftTags.length}/3</small></span><input aria-label="标签" value={draft.tags} disabled={locked} onChange={e => setDraft({...draft, tags: e.target.value})}/><small>使用逗号分隔，每个标签最多 40 字。</small></label>
            {editError && <span role="alert">{editError}</span>}
            <div className="editor-actions editor-wide"><span className="editor-feedback">{unchanged ? '已保存' : '有未保存的修改'}</span><button type="button" disabled={locked || unchanged} onClick={() => {setDraft({title: item.title, category: item.category, tags: item.tags.join(', ')}); setEditError('');}}>重置</button><button className="primary" type="submit" disabled={locked || item.delete_pending || unchanged}>{busy ? '正在保存…' : '保存修改'}</button></div>
          </form>
        </details>
        <ReviewHistory item={item} api={api} dateLabel={dateLabel} />
        <div className="submission-meta">
          <span>投稿人：{item.submitter || "匿名"}</span>
          {item.model && <span>生成模型：{item.model.split('/').map(part => part.trim()).filter(Boolean).pop()}</span>}
          <span>{dateLabel(item.create_at)}</span>
        </div>
        {confirmDelete ? (
          <div className="delete-confirm" role="alert">
            <div>
              <strong>永久删除这份投稿？</strong>
              <p>图片和 R 代码记录将一并删除，无法撤销。</p>
            </div>
            <button disabled={locked} onClick={() => setConfirmDelete(false)}>
              取消
            </button>
            <button
              className="danger solid"
              disabled={locked}
              onClick={() => onAction(item, "delete")}
            >
              {busy ? "正在删除…" : "确认永久删除"}
            </button>
          </div>
        ) : (
          <footer className="detail-footer">
            <button
              className="danger"
              disabled={locked}
              onClick={() => setConfirmDelete(true)}
            >
              <Icon name="trash" />
              {item.delete_pending ? "重试删除" : "删除"}
            </button>
            <span className="spacer" />
            {item.status !== "pending" && <button className="quiet" disabled={locked || item.delete_pending}
              onClick={() => onAction(item, "pending")}>退回待审</button>}
            <button
              disabled={
                locked || item.delete_pending || item.status === "rejected"
              }
              onClick={() => onAction(item, "rejected")}
            >
              驳回
            </button>
            <button
              className="primary"
              disabled={
                locked || item.delete_pending || item.status === "published"
              }
              onClick={() => onAction(item, "published")}
            >
              <Icon name="check" />
              {busy ? "处理中…" : "发布"}
            </button>
          </footer>
        )}
      </div>
    </dialog>
  );
}

export default function App() {
  const [keyInput, setKeyInput] = useState(readSavedKey);
  const [connected, setConnected] = useState(false);
  const [activeKey, setActiveKey] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("");
  const [tag, setTag] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [previewId, setPreviewId] = useState(null);
  const [tasks, setTasks] = useState([]);
  const queue = useRef(null);
  if (!queue.current) queue.current = createTaskQueue(setTasks);
  const tasksActive = tasks.some(task => ['queued', 'running'].includes(task.status));
  const client = useRef(null);
  const operation = useRef(null);
  const keyRef = useRef(null);
  useEffect(() => {
    if (readSavedKey()) void load();
    return () => { operation.current?.abort(); operation.current = null; queue.current.cancelAll(); };
  }, []);
  useEffect(() => {
    if (!tasksActive) return;
    const warn = event => {event.preventDefault();event.returnValue = '';};
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [tasksActive]);
  useEffect(() => {
    if (!tasks.length || tasks.some(task => task.status !== 'succeeded')) return;
    const timer = window.setTimeout(() => queue.current.clearCompleted(), 5000);
    return () => window.clearTimeout(timer);
  }, [tasks]);
  const [synced,setSynced] = useState('');
  const syncTime=()=>new Date().toLocaleTimeString('zh-CN',{hour12:false});
  const preview = items.find((item) => item.id === previewId);
  const marked = items.filter(item => item.ai_marked && item.ai_mark_id && !item.delete_pending);
  const aiOnly = status === 'ai';
  const inStatus = aiOnly ? marked : status === 'all' ? items : items.filter(item => item.status === status);
  const categories = [
    ...new Set(inStatus.map((item) => item.category || "未分类")),
  ].sort();
  const inCategory = inStatus.filter(
    (item) => !category || (item.category || "未分类") === category,
  );
  const tags = [...new Set(inCategory.flatMap((item) => item.tags))].sort();
  const visible = inCategory.filter(
    (item) =>
      (!tag || item.tags.includes(tag)) &&
      `${item.title} ${item.tags.join(" ")} ${item.category} ${item.submitter || ""} ${item.id}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const chosen = aiOnly ? visible.filter(item => selected.has(item.ai_mark_id)) : [];
  const clearing = tasks.some(task => task.recordId === 'marks' && ['queued','running'].includes(task.status));
  function clearMarks(records) {
    if (!records.length || !client.current || operation.current) return;
    const api = client.current;
    const ids = records.map(item => item.ai_mark_id);
    const label = '清除 AI 标记 · ' + ids.length + ' 份';
    const accepted = queue.current.enqueue('marks', label, async signal => {
      let count = 0;
      try {
        for (let offset=0; offset<ids.length; offset+=100) {
          const batch = ids.slice(offset,offset+100);
          const result = await api.clearMarks(batch,signal);
          if (signal.aborted) return;
          count += result.cleared.length;
          setItems(rows => rows.map(row => batch.includes(row.ai_mark_id) && result.cleared.includes(row.id)
            ? {...row,ai_mark_id:null,ai_marked:false} : row));
        }
        const rows = await api.list(signal);
        if (!signal.aborted) {
          setItems(rows);
          setSynced(syncTime());
          setNotice('已清除 ' + count + ' 个 AI 标记' + (count < ids.length ? '，已跳过发生变化的投稿' : ''));
        }
      } catch (err) {
        if (!signal.aborted) throw new Error('已确认清除 ' + count + ' 个，请刷新核对。' + err.message);
      }
    });
    if (accepted) {
      setError('');
      setNotice(label + ' · 已加入任务队列');
      setSelected(new Set());
      setPreviewId(null);
    }
  }
  function logout() {
    queue.current.cancelAll();
    operation.current?.abort();
    operation.current = null;
    client.current = null;
    setActiveKey('');
    setSettingsOpen(false);
    setReviewOpen(false);
    setSelected(new Set());
    setConnected(false);
    setItems([]);
    setKeyInput("");
    setPreviewId(null);
    setBusy(false);
    setError("");
    setNotice("");
    setCategory("");
    setTag("");
    setStatus("all");
    setQuery("");
    try { localStorage.removeItem(KEY_STORAGE); }
    catch { setError("浏览器阻止了密钥清除，请在站点设置中清除本网站数据。"); }
  }
  async function load(event, replacementKey) {
    event?.preventDefault();
    if (operation.current) return;
    if (queue.current.hasActive()) {setNotice('任务执行中，完成后将自动同步。');return false;}
    const controller = new AbortController();
    operation.current = controller;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const connectingKey = replacementKey === undefined ? keyInput : replacementKey;
      const nextClient = connected && replacementKey === undefined ? client.current : createAdminClient(connectingKey);
      const rows = await nextClient.list(controller.signal);
      if (controller.signal.aborted) return;
      client.current = nextClient;
      setSelected(new Set());
      setItems(rows);
      setSynced(syncTime());
      setConnected(true);
      if (!connected || replacementKey !== undefined) setActiveKey(connectingKey.trim());
      setKeyInput("");
      if (!connected || replacementKey !== undefined) {
        try { localStorage.setItem(KEY_STORAGE, connectingKey.trim()); setNotice("已同步全部投稿 · 密钥已保存在当前浏览器"); }
        catch { setNotice("已连接，但浏览器不允许保存密钥；刷新后需重新输入。"); }
      } else setNotice("已同步全部投稿");
      return true;
    } catch (error) {
      if (!controller.signal.aborted) {
        if (error.status === 403 && replacementKey === undefined) logout();
        setError(error.message);
        return false;
      }
    } finally {
      if (operation.current === controller) {
        operation.current = null;
        setBusy(false);
      }
    }
  }
  function act(item, action) {
    if (!client.current || operation.current) return;
    const currentClient = client.current;
    const label = `${typeof action === 'object' ? '修改信息' : action === 'delete' ? '删除' : ({published:'发布',pending:'退回待审',rejected:'驳回'})[action]} · ${item.title} #${item.id}`;
    const accepted = queue.current.enqueue(item.id, label, async signal => {
      let changed = false;
      try {
        if (action === 'delete') await currentClient.remove(item.id, signal);
        else if (typeof action === 'object') await currentClient.edit(item.id, action, signal);
        else await currentClient.update(item.id, action, signal);
        changed = true;
        if (signal.aborted) return;
        setItems(rows => action === 'delete' ? rows.filter(row => row.id !== item.id) : rows.map(row => row.id === item.id ? {...row,review_state:'human', ...(typeof action === 'object' ? action : {status:action, ai_marked:false, ai_mark_id:null})} : row));
        const rows = await currentClient.list(signal);
        if (!signal.aborted) {setItems(rows);setSynced(syncTime());setNotice(`${label} · 已完成`);}
      } catch (error) {
        if (signal.aborted) return;
        throw new Error(changed ? '操作已成功，但列表同步失败，请刷新核对。' : error.message);
      }
    });
    if (accepted) {setPreviewId(null);setError('');setNotice(`${label} · 已加入任务队列`);}
    else setError('此投稿已有未完成任务，请等待完成后再操作。');
  }
  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="./">
          <span className="brand-mark">
            R
          </span>
          <span>
            Rcoder <small>图库管理</small>
          </span>
        </a>
        {connected ? (
          <div className="connection">
            <span className="connected-dot" />
            <span className="online">管理已连接</span>
            <button className="quiet" onClick={()=>setReviewOpen(true)} disabled={busy}><Icon name="settings" size={15}/>AI 审核设置</button>
            <button className="quiet" onClick={() => {setError(''); setSettingsOpen(true);}} disabled={busy || tasksActive}><Icon name="lock" size={15}/>设置</button>

          </div>
        ) : (
          <form className="connect-form" onSubmit={load}>
            <Icon name="lock" />
            <input
              ref={keyRef}
              type="password"
              autoComplete="off"
              aria-label="Admin Key"
              placeholder="输入 Admin Key"
              value={keyInput}
              onChange={(event) => setKeyInput(event.target.value)}
              disabled={busy}
            />
            <button
              type="submit"
              className="primary"
              disabled={busy || !keyInput.trim()}
            >
              {busy ? "连接中…" : "连接管理"}
            </button>
          </form>
        )}
      </header>
      <div className="workspace">
        <aside className="sidebar">
          <div className="nav-label">浏览投稿</div>
          <nav aria-label="审核状态">
            {Object.entries(statuses).map(([value, label]) => (
              <button
                key={value}
                className={`nav-item ${status === value ? "active" : ""}`}
                onClick={() => {
                  setStatus(value);
                  setQuery("");
                  setSelected(new Set());
                  setCategory("");
                  setTag("");
                }}
              >
                <span>
                  <Icon
                    name={
                      value === "all"
                        ? "grid"
                        : value === "pending"
                          ? "clock"
                          : value === "published"
                            ? "check"
                            : "close"
                    }
                  />
                  {label}
                </span>
                <small>
                  {connected
                    ? (value === "all"
                        ? items
                        : items.filter((item) => item.status === value)
                      ).length
                    : "—"}
                </small>
              </button>
            ))}
          </nav>
          <button className={'nav-item ai-filter' + (aiOnly ? ' active' : '')}
            aria-pressed={aiOnly}
            onClick={() => {
              setStatus(aiOnly?'all':'ai');
              setSelected(new Set());
              setCategory(''); setTag(''); setQuery('');
            }}>
            <span><Icon name="spark" /> AI 处理</span>
            <small>{connected ? marked.length : '—'}</small>
          </button>
          <div className="nav-label category-label">分类</div>
          <nav aria-label="图表分类">
            <button
              className={`nav-item ${!category ? "category-active" : ""}`}
              onClick={() => {
                setSelected(new Set());
                setCategory("");
                setTag("");
              }}
            >
              <span>全部分类</span>
              <small>{connected ? inStatus.length : "—"}</small>
            </button>
            {categories.map((value) => (
              <button
                key={value}
                className={`nav-item ${category === value ? "category-active" : ""}`}
                onClick={() => {
                  setSelected(new Set());
                  setCategory(value);
                  setTag("");
                }}
              >
                <span>{value}</span>
                <small>
                  {
                    inStatus.filter(
                      (item) => (item.category || "未分类") === value,
                    ).length
                  }
                </small>
              </button>
            ))}
          </nav>
          <a className="gallery-link" href="https://shalom-lab.github.io/dsh-rcoder-ggplot/" target="_blank" rel="noopener noreferrer"><Icon name="image" size={15}/>查看公开图库 ↗</a>
          <div className="sidebar-note">
            <Icon name="lock" size={14} />
            <span>
              管理密钥保存在当前浏览器
              <br />
              刷新自动连接 · 在设置中清除
            </span>
          </div>
        </aside>
        <main>
          <div className="page-heading">
            <div>
              <h1>{category || (aiOnly ? 'AI 处理' : statuses[status])}{connected && <small>{visible.length}</small>}</h1>
              <p>{connected ? '上次同步 ' + synced : '连接后查看和审核投稿'}</p>
            </div>
            {connected && <div className="heading-tools">
            <label className="search">
              <Icon name="search" />
              <input
                type="search"
                placeholder="搜索标题、标签或投稿人"
                aria-label="搜索投稿"
                value={query}
                onChange={(event) => {setSelected(new Set());setQuery(event.target.value)}}
                disabled={!connected}
              />
            </label>
              <button disabled={busy} onClick={load} title="刷新投稿"><Icon name="refresh" size={16}/>{busy ? "同步中…" : "刷新"}</button>
            </div>}
          </div>
          {error ? (
            <div className="alert error" role="alert">
              {error}
            </div>
          ) : notice && !notice.startsWith('已同步全部投稿') ? (
            <div className="notice" role="status">
              <Icon name="check" size={14} />
              {notice}
            </div>
          ) : null}
          {connected && tags.length>0 && <div className="filters">
            <div className="tags">
              <button
                className={!tag ? "selected" : ""}
                onClick={() => {setSelected(new Set());setTag("")}}
              >
                全部标签
              </button>
              {tags.map((value) => (
                <button
                  key={value}
                  className={tag === value ? "selected" : ""}
                  onClick={() => {setSelected(new Set());setTag(value)}}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>}
          {connected && aiOnly && visible.length > 0 && <div className="mark-bar">
            <label><input type="checkbox" checked={chosen.length===visible.length}
              ref={node=>{if(node)node.indeterminate=chosen.length>0 && chosen.length<visible.length}}
              onChange={e=>setSelected(new Set(e.target.checked ? visible.map(item=>item.ai_mark_id) : []))}/>
              全选当前结果</label>
            <small>已选 {chosen.length}</small>
            <button className="primary" disabled={!chosen.length || busy || clearing} onClick={()=>clearMarks(chosen)}
              title="保留发布状态和审核历史"><Icon name="check" size={15}/>清除 AI 标记</button>
          </div>}
          {!connected ? (
            <section className="empty">
              <div className="empty-art">
                <Icon name="lock" size={32} />
              </div>
              <h2>{busy ? "正在连接图库" : "管理你的图表收藏"}</h2>
              <p>
                输入管理密钥，查看全部投稿与完整 R 代码。
                <br />
                审核通过的作品，会同步展示在插件图库。
              </p>
              <button onClick={() => keyRef.current?.focus()} disabled={busy}>
                填写管理密钥
              </button>
              <span className="empty-footnote">
                密钥仅用于管理员身份验证
              </span>
            </section>
          ) : busy && !items.length ? (
            <section className="empty" role="status">
              <div className="spinner" />
              <p>正在读取全部投稿…</p>
            </section>
          ) : !visible.length ? (
            <section className="empty">
              <div className="empty-art">
                <Icon name="image" size={32} />
              </div>
              <h2>
                {aiOnly && !marked.length ? "没有待核查的 AI 标记" : items.length ? "没有匹配的投稿" : "第一份作品，正在路上"}
              </h2>
              <p>
                {items.length
                  ? (aiOnly && !marked.length ? "AI 发布或驳回的投稿会出现在这里。" : "试试其他状态、分类或关键词。")
                  : "在 Rcoder 插件中打开作品，点击上传。投稿后就能在这里审核。"}
              </p>
              {items.length > 0 && (
                <button
                  onClick={() => {
                    setStatus("all");
                    setSelected(new Set());
                    setCategory("");
                    setTag("");
                    setQuery("");
                  }}
                >
                  清除筛选
                </button>
              )}
            </section>
          ) : (
            <div className="gallery">
              {visible.map((item) => (
                <article className="chart-card" key={item.id} data-selected={aiOnly && selected.has(item.ai_mark_id)}>
                  {aiOnly && <label className="mark-check">
                    <input type="checkbox" aria-label={'选择 '+item.title+' #'+item.id}
                      checked={selected.has(item.ai_mark_id)}
                      onChange={e=>{
                        const next = new Set(chosen.map(row=>row.ai_mark_id));
                        if(e.target.checked)next.add(item.ai_mark_id);
                        else next.delete(item.ai_mark_id);
                        setSelected(next);
                      }}/>
                  </label>}
                  <button
                    className="card-open"
                    onClick={() => setPreviewId(item.id)}
                    aria-label={`查看 ${item.title || `投稿 #${item.id}`}`}
                  >
                    <div className="card-image">
                      <ChartImage item={item} />

                    </div>
                    <div className="card-caption">
                      <div className="caption-title"><h2 title={item.title}>{item.title || "未命名作品"}</h2><Badge item={item} /></div>
                      <p
                        title={[item.category || "未分类", ...item.tags].join(
                          " · ",
                        )}
                      >
                        {[item.category || "未分类", ...item.tags].join(" · ")}
                      </p>
                    </div>
                  </button>
                  <div className="card-footer">
                    <span>
                      #{item.id} · {item.submitter || "匿名"}{item.model ? ` · ${item.model.split('/').map(part => part.trim()).filter(Boolean).pop()}` : ""}
                    </span>
                    <button
                      className="text-button"
                      onClick={() => setPreviewId(item.id)}
                    >
                      {item.ai_marked ? <span className="ai-badge">AI 处理</span> : '查看详情 ↗'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </main>
      </div>
      {tasks.length > 0 && <aside className="task-panel" aria-label="任务队列" data-done={tasks.every(task=>task.status==='succeeded')}>
        <div className="task-heading"><strong>任务队列 <small>{tasks.filter(task => ['queued','running'].includes(task.status)).length} 项进行中</small></strong><button className="quiet" onClick={() => queue.current.clearCompleted()} disabled={!tasks.some(task => ['succeeded','failed'].includes(task.status))}>清除已结束</button></div>
        <p>当前页面内执行，可继续浏览其他投稿。</p>
        <div className="task-list" aria-live="polite">{tasks.slice().reverse().map(task => <div className={`task-row ${task.status}`} key={task.id}>
          <Icon name={task.status === 'succeeded' ? 'check' : task.status === 'failed' ? 'close' : 'clock'}/>
          <div><strong>{task.label}</strong><span>{({queued:'排队中',running:'处理中…',succeeded:'已完成',failed:'未完成'})[task.status]}</span>{task.error && <p>{task.error}</p>}</div>
        </div>)}</div>
      </aside>}
      {settingsOpen && <ConnectionSettings currentKey={activeKey || readSavedKey()} busy={busy || tasksActive} error={error} onClose={() => setSettingsOpen(false)} onSave={key => load(null, key)} onDisconnect={logout}/> }
      {reviewOpen && <ReviewSettings api={client.current} onClose={()=>setReviewOpen(false)} />}
      {preview && (
        <Detail
          key={preview.id}
          api={client.current}
          item={preview}
          onClose={() => setPreviewId(null)}
          onAction={act}
          onClear={clearMarks}
          clearing={clearing}
          busy={busy}
          pending={tasks.some(task => task.recordId === preview.id && ['queued','running'].includes(task.status))}
          error={error}
        />
      )}
    </div>
  );
}
