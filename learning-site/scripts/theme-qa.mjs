// 主题切换必须覆盖材质、图像、阅读状态和持久化，不能仅检查 body 的颜色。
import {chromium} from '@playwright/test';
import{mkdir,writeFile}from'node:fs/promises';
import assert from'node:assert/strict';
import path from'node:path';
const url=process.env.SITE_URL||'http://127.0.0.1:5186/minimind/';
const dir=path.resolve(process.env.THEME_QA_DIR||'artifacts/v4-theme');await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1050}});
const page=await context.newPage();page.setDefaultTimeout(45000);
const errors=[],requests=[],checks=[];
context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{if(r.url().startsWith(url)&&r.status()>=400)requests.push([r.status(),r.url()]);});
async function choose(p,theme){await p.locator(`[data-set-theme="${theme}"]`).click();await p.waitForFunction(t=>document.documentElement.dataset.theme===t&&!document.documentElement.dataset.themeTransition,theme);assert.equal(await p.locator(`[data-set-theme="${theme}"]`).getAttribute('aria-pressed'),'true');}
async function shot(p,name){if(process.env.QA_NO_SCREENSHOTS==='1')return;await p.evaluate(()=>{scrollTo(0,0);document.activeElement?.blur?.();});await p.screenshot({path:path.join(dir,name+'.png'),fullPage:true,animations:'disabled'});}
function contrast(fg,bg){const rgb=s=>s.match(/[\d.]+/g).slice(0,3).map(Number).map(c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4});const l=s=>rgb(s).reduce((n,c,i)=>n+c*[.2126,.7152,.0722][i],0);const a=l(fg),b=l(bg);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05);}
await page.goto(url,{waitUntil:'networkidle'});
assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
await page.waitForFunction(()=>document.querySelector('.neural-scene')?.dataset.theme==='light');
await page.locator('[data-neural-stage="1"]').click();await page.locator('[data-neural-expand]').click();
const originalCanvas=await page.locator('.neural-canvas').elementHandle();
const before=await page.locator('.neural-scene').evaluate(e=>({stage:e.dataset.stage,progress:e.dataset.progress,expanded:e.dataset.expanded,running:e.dataset.running}));
await shot(page,'home-light');
const reveal=page.waitForFunction(()=>document.getAnimations().some(a=>a.effect?.pseudoElement==='::view-transition-new(root)'&&a.effect.getKeyframes().some(k=>k.clipPath?.startsWith('circle('))));
await choose(page,'dark');await reveal;checks.push('圆形换肤过渡确实创建可运行的裁剪动画');
const after=await page.locator('.neural-scene').evaluate(e=>({stage:e.dataset.stage,progress:e.dataset.progress,expanded:e.dataset.expanded,running:e.dataset.running}));assert.deepEqual(after,before);
assert.ok(await originalCanvas.evaluate(e=>e.isConnected&&e===document.querySelector('.neural-canvas')));assert.equal(await page.locator('.neural-scene').getAttribute('data-theme'),'dark');
checks.push('首访浅色；换肤保持WebGL实例、阶段、进度、展开和暂停');
await shot(page,'home-dark');await page.reload({waitUntil:'networkidle'});assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');checks.push('刷新记住主题');
await choose(page,'light');await page.goto(url+'#/read/n-17-3');await page.locator('.prose img').waitFor();assert.match(await page.locator('.prose img').first().getAttribute('src'),/\.light\.svg$/);
await page.locator('[data-complete]').click();assert.match(await page.locator('[data-complete]').innerText(),/已读/);await choose(page,'dark');assert.doesNotMatch(await page.locator('.prose img').first().getAttribute('src'),/\.light\.svg$/);assert.match(await page.locator('[data-complete]').innerText(),/已读/);checks.push('教学SVG同步换肤，阅读进度保留');
await choose(page,'light');const colors=await page.locator('.prose').evaluate(e=>({fg:getComputedStyle(e).color,bg:getComputedStyle(document.body).backgroundColor}));const ratio=contrast(colors.fg,colors.bg);assert.ok(ratio>=4.5);await shot(page,'reader-light');checks.push('浅色正文对比度达到4.5:1');
await page.goto(url+'#/read/n-15-2');await page.waitForFunction(()=>document.querySelectorAll('.mermaid-diagram[data-diagram-theme="light"]').length===5);await choose(page,'dark');await page.waitForFunction(()=>document.querySelectorAll('.mermaid-diagram[data-diagram-theme="dark"]').length===5);checks.push('5张Mermaid结构图原位换肤');
for(const theme of ['light','dark']){await choose(page,theme);for(const lab of ['tokens','training','attention','labels','cache']){await page.goto(url+'#/lab/'+lab);await page.locator('.lab-panel').waitFor();assert.equal(await page.locator('html').getAttribute('data-theme'),theme);if(['attention','labels','cache'].includes(lab))await shot(page,lab+'-'+theme);}}
checks.push('五个实验均覆盖明暗皮肤');
const mobile=await context.newPage();await mobile.setViewportSize({width:390,height:844});await mobile.goto(url,{waitUntil:'networkidle'});
for(const theme of ['light','dark']){await choose(mobile,theme);for(const route of ['', '#/lab/labels','#/lab/cache']){await mobile.goto(url+route);await mobile.locator('h1').waitFor();assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await shot(mobile,`mobile-${theme}-${route.includes('labels')?'labels':route.includes('cache')?'cache':'home'}`);}}
checks.push('390px手机切换按钮和内容无横向溢出');
await mobile.emulateMedia({reducedMotion:'reduce'});await choose(mobile,'light');assert.equal(await mobile.locator('html').getAttribute('data-theme-transition'),null);checks.push('低动态偏好直接切换');
const legacy=await browser.newContext();await legacy.addInitScript(()=>{document.startViewTransition=undefined;const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(t.includes('webgl'))return null;return original.call(this,t,...args);};});const lp=await legacy.newPage();await lp.goto(url,{waitUntil:'networkidle',timeout:45000});await lp.waitForFunction(()=>document.querySelector('.neural-scene')?.dataset.renderer==='canvas');await choose(lp,'dark');assert.equal(await lp.locator('.neural-scene').getAttribute('data-theme'),'dark');await choose(lp,'light');checks.push('无ViewTransition/WebGL仍能Canvas双主题切换');await legacy.close();
await browser.close();const result={url,checks,bodyContrast:ratio,errors,failedRequests:requests,at:new Date().toISOString()};await writeFile(path.join(dir,'theme-qa.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));assert.equal(errors.length,0);assert.equal(requests.length,0);
