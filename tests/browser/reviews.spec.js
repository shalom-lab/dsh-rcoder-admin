import { test, expect } from '@playwright/test'
test('review history and single acknowledgment preserve publication',async({page})=>{
  const row={id:8,title:'鸢尾花箱线图',category:'箱线图',tags:['iris'],status:'published',r_code:'plot(iris)',review_state:'published',ai_marked:true,ai_mark_id:91,create_at:'2026-12-16'}
  let config={AI_REVIEW_ENABLED:true,AI_AUTO_PUBLISH:true,AI_AUTO_REJECT:false,AI_AUTO_OPTIMIZE_METADATA:true,AI_REVIEW_BATCH_SIZE:5,AI_DAILY_NEURONS:8000}
  const model='@cf/meta/llama-4-scout-17b-16e-instruct'
  await page.route('https://rcoder-chart-library.shalom-lab.workers.dev/**',route=>{
    const req=route.request()
    expect(req.headers()['x-admin-key']).toBe('demo-key')
    const path=new URL(req.url()).pathname
    if(path==='/admin/review-settings'){
      if(req.method()==='POST')config=req.postDataJSON()
      return route.fulfill({json:{ok:true,settings:config,model,spent:54}})
    }
    if(path==='/admin/clear-ai-marks'){
      expect(req.postDataJSON()).toEqual({mark_ids:[91]})
      row.ai_marked=false
      row.ai_mark_id=null
      return route.fulfill({json:{ok:true,cleared:[8]}})
    }
    if(path==='/admin/reviews')return route.fulfill({json:{ok:true,items:[{id:1,reviewer:'ai',model,decision:'published',risk_level:'low',created_at:'2026-12-16',reason:'内置数据，绘图代码无明显风险',checks:{static:true,code:true,metadata:false,metadataApplied:true},original_metadata:{...row,title:'请复刻'},suggested_metadata:row}],next_cursor:null}})
    return route.fulfill({json:{ok:true,items:[row],next_cursor:null}})
  })
  await page.goto('./')
  await page.getByLabel('Admin Key',{exact:true}).fill('demo-key')
  await page.getByRole('button',{name:'连接管理'}).click()
  await page.getByRole('button',{name:'AI 审核设置'}).click()
  const settings=page.getByRole('dialog',{name:'AI 审核设置'})
  await settings.getByLabel(/每批上限/).fill('3')
  await settings.getByText('保存审核设置').click()
  await expect(settings).toContainText('已保存')
  expect(config.AI_REVIEW_BATCH_SIZE).toBe(3)
  await settings.screenshot({path:'test-results/ai-settings.png'})
  await settings.getByLabel('关闭审核设置').click()
  await expect(page.getByLabel('筛选审核记录')).toHaveCount(0)
  await page.getByRole('button',{name:'查看 鸢尾花箱线图'}).click()
  await page.locator('.review-history summary').click()
  await expect(page.locator('.review-entry')).toContainText('内置数据')
  await expect(page.locator('.review-entry')).toContainText('已改为')
  await page.getByRole('dialog').screenshot({path:'test-results/ai-history.png'})
  await page.setViewportSize({width:390,height:844})
  expect(await page.getByRole('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
  await page.getByRole('button',{name:'清除 AI 标记'}).click()
  await expect(page.locator('.task-row.succeeded')).toHaveCount(1)
  await expect(page.locator('.ai-filter')).toContainText('0')
  expect(row.status).toBe('published')
})

test('AI selection includes only visible marked decisions, not unmarked or hidden records',async({page})=>{
  const rows=[1,2,3,4].map(id=>({id,title:id===3?'热图':'箱线图'+id,category:'图表',tags:[],status:id===2?'rejected':'published',ai_mark_id:id<4?id*10:null,ai_marked:id<4}))
  const writes=[]
  await page.route('https://rcoder-chart-library.shalom-lab.workers.dev/**',async route=>{
    const req=route.request()
    if(req.method()==='POST'){
      expect(new URL(req.url()).pathname).toBe('/admin/clear-ai-marks')
      const ids=req.postDataJSON().mark_ids
      writes.push(ids)
      const cleared=rows.filter(row=>ids.includes(row.ai_mark_id))
      cleared.forEach(row=>{row.ai_mark_id=null;row.ai_marked=false})
      return route.fulfill({json:{ok:true,cleared:cleared.map(r=>r.id)}})
    }
    return route.fulfill({json:{ok:true,items:rows,next_cursor:null}})
  })
  await page.goto('./')
  await page.getByLabel('Admin Key',{exact:true}).fill('demo-key')
  await page.getByRole('button',{name:'连接管理'}).click()
  await expect(page.locator('.chart-card')).toHaveCount(4)
  await expect(page.locator('.mark-check')).toHaveCount(0)
  await page.locator('.ai-filter').click()
  await expect(page.locator('.chart-card')).toHaveCount(3)
  await page.getByLabel('选择 热图 #3').check()
  await page.getByLabel('搜索投稿').fill('箱线图')
  await expect(page.getByText('已选 0')).toBeVisible()
  await page.getByLabel('全选当前结果').check()
  await expect(page.getByText('已选 2')).toBeVisible()
  await page.screenshot({path:'test-results/marks.png'})
  await page.setViewportSize({width:390,height:844})
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
  await page.getByRole('button',{name:'清除 AI 标记'}).click()
  await expect(page.locator('.ai-filter')).toContainText('1')
  expect(writes).toEqual([[20,10]])
  await page.getByLabel('搜索投稿').fill('')
  await expect(page.locator('.chart-card')).toHaveCount(1)
  await page.locator('.ai-filter').click()
  await expect(page.locator('.chart-card')).toHaveCount(4)
  expect(rows.map(r=>r.status)).toEqual(['published','rejected','published','published'])
})
