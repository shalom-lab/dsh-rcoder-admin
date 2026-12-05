import { test, expect } from '@playwright/test';
test('connection settings and styled metadata editing', async ({page}) => {
 let item={id:1,title:'测试森林图',category:'森林图',tags:['风险比'],r_code:'plot(1)',submitter:'Rcoder',status:'pending',r2_url:null,create_at:'2026-12-05'};
 await page.route('https://rcoder-chart-library.shalom-lab.workers.dev/**', async route=>{
  const key=route.request().headers()['x-admin-key'];
  if (!['first-key','second-key'].includes(key)) return route.fulfill({status:403,json:{ok:false,error:{message:'密钥无效'}}});
  if(route.request().method()==='POST'){item={...item,...route.request().postDataJSON()};return route.fulfill({json:{ok:true}});}
  return route.fulfill({json:{ok:true,items:[item],next_cursor:null}});
 });
 await page.goto('./');
 await page.getByLabel('Admin Key',{exact:true}).fill('first-key');
 await page.getByRole('button',{name:'连接管理'}).click();
 await expect(page.getByRole('button',{name:'退出',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'设置',exact:true}).click();
 const settings=page.getByRole('dialog',{name:'连接设置'});
 await expect(settings.getByLabel('Worker API')).toHaveValue('https://rcoder-chart-library.shalom-lab.workers.dev');
 await expect(settings.getByLabel('Admin Key',{exact:true})).toHaveAttribute('type','password');
 await settings.getByRole('button',{name:'显示',exact:true}).click();
 await expect(settings.getByLabel('Admin Key',{exact:true})).toHaveValue('first-key');
 await expect(settings.getByLabel('Admin Key',{exact:true})).toHaveAttribute('type','text');
 await settings.screenshot({path:'test-results/settings-dialog.png'});
 await settings.getByLabel('Admin Key',{exact:true}).fill('wrong');
 await settings.getByRole('button',{name:'验证并保存'}).click();
 await expect(settings.getByRole('alert')).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('cloudflare-rcoder-admin-key'))).toBe('first-key');
 await settings.getByLabel('Admin Key',{exact:true}).fill('second-key');
 await settings.getByRole('button',{name:'验证并保存'}).click();
 await expect(settings).toHaveCount(0);
 expect(await page.evaluate(()=>localStorage.getItem('cloudflare-rcoder-admin-key'))).toBe('second-key');
 await page.getByRole('button',{name:'查看 测试森林图',exact:true}).click();
 const detail=page.getByRole('dialog',{name:'投稿详情'});
 await detail.locator('.metadata-editor summary').click();
 await expect(detail.getByRole('button',{name:'保存修改'})).toBeDisabled();
 await detail.getByLabel('分类',{exact:false}).fill('排名图');
 await detail.getByRole('button',{name:'保存修改'}).click();
 await expect(detail.getByRole('button',{name:'保存修改'})).toBeDisabled();
 await expect(detail.locator('.detail-header')).toContainText('排名图');
 await detail.screenshot({path:'test-results/metadata-editor.png'});
 await page.setViewportSize({width:390,height:844});
 expect(await detail.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});

test('saving an empty key disconnects only after confirmation', async ({page}) => {
 await page.addInitScript(()=>localStorage.setItem('cloudflare-rcoder-admin-key','test-key'));
 await page.route('https://rcoder-chart-library.shalom-lab.workers.dev/**', route=>route.fulfill({json:{ok:true,items:[],next_cursor:null}}));
 await page.goto('./');
 await page.getByRole('button',{name:'设置',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'连接设置'});
 await dialog.getByLabel('Admin Key',{exact:true}).fill('');
 page.once('dialog', d=>d.dismiss());
 await dialog.getByRole('button',{name:'清除并断开',exact:true}).click();
 expect(await page.evaluate(()=>localStorage.getItem('cloudflare-rcoder-admin-key'))).toBe('test-key');
 page.once('dialog', d=>d.accept());
 await dialog.getByRole('button',{name:'清除并断开',exact:true}).click();
 await expect(page.getByRole('button',{name:'连接管理',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('cloudflare-rcoder-admin-key'))).toBeNull();
});
