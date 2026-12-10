import {test,expect} from '@playwright/test';
test('two chart actions queue without blocking; failures are visible without automatic retries',async({page})=>{
 let release;let writes=[];let rows=[1,2].map(id=>({id,title:'测试图'+id,category:'森林图',tags:[],status:'pending',r_code:'plot(1)',r2_url:null,submitter:'Tester'}));
 await page.route('https://rcoder-chart-library.shalom-lab.workers.dev/**',async route=>{
  if(route.request().method()==='POST'){
   const body=route.request().postDataJSON();writes.push(body);
   if(body.id===1){await new Promise(resolve=>{release=resolve;});rows=rows.map(row=>row.id===1?{...row,status:body.status}:row);return route.fulfill({json:{ok:true}});}
   return route.fulfill({status:500,json:{ok:false,error:{message:'测试网络错误，请刷新核对'}}});
  }
  return route.fulfill({json:{ok:true,items:rows,next_cursor:null}});
 });
 await page.goto('./');await page.getByLabel('Admin Key',{exact:true}).fill('test-key');await page.getByRole('button',{name:'连接管理'}).click();
 await page.getByRole('button',{name:'查看 测试图1',exact:true}).click();await page.getByRole('button',{name:'审核上架',exact:true}).click();
 await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.locator('.task-row.running')).toHaveCount(1);
 await page.getByRole('button',{name:'查看 测试图1',exact:true}).click();await expect(page.getByRole('button',{name:'审核上架',exact:true})).toBeDisabled();await page.getByRole('button',{name:'关闭详情',exact:true}).click();
 await page.getByRole('button',{name:'查看 测试图2',exact:true}).click();await page.getByRole('button',{name:'审核上架',exact:true}).click();await expect(page.locator('.task-row.queued')).toHaveCount(1);expect(writes).toHaveLength(1);
 release();await expect(page.locator('.task-row.succeeded')).toHaveCount(1);await expect(page.locator('.task-row.failed')).toHaveCount(1);expect(writes).toHaveLength(2);
 await expect(page.locator('.task-row.failed')).toContainText('测试网络错误');await expect(page.getByRole('button',{name:'设置',exact:true})).toBeEnabled();
 await page.screenshot({path:'test-results/task-queue.png'});
 await page.getByRole('button',{name:'清除已结束',exact:true}).click();await expect(page.getByRole('complementary',{name:'任务队列'})).toHaveCount(0);
});
