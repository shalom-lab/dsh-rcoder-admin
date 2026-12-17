import { test, expect } from '@playwright/test'
test('review history, settings, filters and queued advisory review',async({page})=>{
  const row={id:8,title:'鸢尾花箱线图',category:'箱线图',tags:['iris'],status:'published',r_code:'plot(iris)',review_state:'published',create_at:'2026-12-16'}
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
    if(path==='/admin/review'){row.review_state='queued';return route.fulfill({json:{ok:true}})}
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
  await page.getByLabel('筛选审核记录').selectOption('published')
  await page.getByRole('button',{name:'查看 鸢尾花箱线图'}).click()
  await page.locator('.review-history summary').click()
  await expect(page.locator('.review-entry')).toContainText('内置数据')
  await expect(page.locator('.review-entry')).toContainText('已改为')
  await page.getByRole('dialog').screenshot({path:'test-results/ai-history.png'})
  await page.setViewportSize({width:390,height:844})
  expect(await page.getByRole('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
  await page.getByRole('button',{name:'重新审核'}).click()
  await expect(page.locator('.task-row.succeeded')).toHaveCount(1)
  expect(row.status).toBe('published')
})
