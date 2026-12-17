import { useEffect, useRef, useState } from 'react'

export const states = {
  queued: '等待审核', running: 'AI 审核中', published: 'AI 已上架', passed: 'AI 通过',
  manual: '需人工复核', rejected: 'AI 已驳回', failed: '审核异常', human: '人工处理',
}
const actions = { edited: '修改信息', published: '上架', rejected: '驳回', pending: '退回待审' }
const labels = { static:'静态检查',code:'代码',privacy:'隐私',content:'内容',nickname:'昵称',metadata:'标题与分类' }
const switches = {
  AI_REVIEW_ENABLED:'自动审核新投稿', AI_AUTO_PUBLISH:'低风险自动上架',
  AI_AUTO_OPTIMIZE_METADATA:'上架时优化标题、分类和标签', AI_AUTO_REJECT:'自动驳回高风险投稿',
}

export function ReviewSettings({ api, onClose }) {
  const ref=useRef(null)
  const [data,setData]=useState(null)
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  useEffect(()=>{
    ref.current.showModal()
    const abort=new AbortController()
    api.reviewSettings(undefined,abort.signal).then(setData).catch(e=>{if(!abort.signal.aborted)setNotice(e.message)})
    return ()=>abort.abort()
  },[api])
  const settings=data?.settings
  function change(key,value) {
    setNotice('')
    setData({...data,settings:{...settings,[key]:value}})
  }
  async function save(event) {
    event.preventDefault()
    setBusy(true)
    try {
      setData(await api.reviewSettings(settings))
      setNotice('已保存，下次审核生效')
    } catch(e) { setNotice(e.message) }
    finally { setBusy(false) }
  }
  return <dialog ref={ref} className="settings-dialog" aria-label="AI 审核设置" onCancel={onClose}>
    <div className="settings-heading"><div><h2>AI 审核设置</h2><p>每 5 分钟检查一次，有一份也会处理。只检查代码和文字。</p></div>
      <button className="icon-button" aria-label="关闭审核设置" onClick={onClose}>×</button></div>
    {settings && <form className="settings-form" onSubmit={save}>
      <div className="review-info">Workers AI · {data.model.split('/').pop()}<br/>
        今日审核用量估算 {data.spent} Neurons · 北京时间 08:00 重置</div>
      <fieldset disabled={busy} className="review-options">
        {Object.entries(switches).map(([key,label])=><label key={key}><input type="checkbox" checked={settings[key]} onChange={e=>change(key,e.target.checked)}/>{label}</label>)}
        <div className="review-numbers">
          <label className="editor-field">每批上限（1–5）<input required type="number" min="1" max="5" value={settings.AI_REVIEW_BATCH_SIZE} onChange={e=>change('AI_REVIEW_BATCH_SIZE',Number(e.target.value))}/></label>
          <label className="editor-field">每日 Neurons（500–8000）<input required type="number" min="500" max="8000" value={settings.AI_DAILY_NEURONS} onChange={e=>change('AI_DAILY_NEURONS',Number(e.target.value))}/></label>
        </div>
      </fieldset>
      <small>预算只统计本审核服务。剩余不足 500 时延至次日。人工处理后不会自动重审。</small>
      <button type="submit" disabled={busy} className="primary">{busy?'保存中…':'保存审核设置'}</button>
    </form>}
    <p role="status">{notice}</p>
  </dialog>
}

function fields(value) {
  return [value.title,value.category,...value.tags.map(tag=>'#'+tag)].join(' · ')
}
export function ReviewHistory({api,item,disabled,requestReview,dateLabel}) {
  const [rows,setRows]=useState([])
  const [busy,setBusy]=useState(false)
  const [next,setNext]=useState(null)
  const [error,setError]=useState('')
  const pending=['running','queued'].includes(item.review_state)
  async function load(cursor=null){
    setBusy(true)
    setError('')
    try {
      const page=await api.reviews(item.id,cursor)
      setRows(prev=>cursor ? [...prev,...page.items] : page.items)
      setNext(page.next_cursor)
    } catch(e){setError(e.message)}
    finally{setBusy(false)}
  }
  return <details className="review-history" onToggle={e=>{if(e.currentTarget.open)void load()}}>
    <summary>审核记录 <span>{states[item.review_state] || '暂无记录'}</span></summary>
    <div className="review-body">
      <div className="review-tools"><span>只审代码和文字 · 图片需人工查看</span>
        <button type="button" disabled={disabled || pending || item.delete_pending===1} onClick={requestReview}>{pending?'已在队列中':'重新审核'}</button>
      </div>
      <small>{item.status==='pending'?'重新审核将按当前设置决定是否自动上架。':'重新审核只记录建议，不改变当前状态。'}</small>
      {item.review_due>0 && item.review_state!=='running' && <p>预计重试时间 {dateLabel(new Date(item.review_due*1000).toISOString())}</p>}
      {error && <p role="alert">{error}</p>}
      {rows.map(r=><article className="review-entry" key={r.id}>
        <div><strong>{r.reviewer==='human'?'管理员 · '+actions[r.decision]:r.reviewer==='rules'?'规则检查 · 需人工复核':states[r.decision]}</strong>
          <small>{dateLabel(r.created_at)}</small></div>
        {r.model && <small>{r.model.split('/').pop()} · {({low:'低风险',medium:'中风险',high:'高风险'})[r.risk_level] || '未判定'}</small>}
        <p>{r.reason}</p>
        <div className="review-tags">{Object.entries(r.checks).filter(([key])=>labels[key]).map(([key,ok])=><span key={key} className={ok?'ok':'warn'}>{labels[key]} {ok?'✓':key==='metadata'?'待优化':'待核对'}</span>)}</div>
        {r.suggested_metadata && <div className="review-info">
          <div>原值 · {fields(r.original_metadata)}</div>
          <div>{r.reviewer==='human'||r.checks.metadataApplied?'已改为':'建议'} · {fields(r.suggested_metadata)}</div></div>}
      </article>)}
      {busy && <small>正在读取记录…</small>}
      {next && <button disabled={busy} onClick={()=>load(next)}>更早记录</button>}
    </div>
  </details>
}
