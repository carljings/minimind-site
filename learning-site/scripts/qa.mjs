// V7.0 浏览器自动化验收：检查明暗双主题、6 大篇 3×2 卡片、⌘K 搜索、旧链接重定向、全部 31 篇与 37 张 Mermaid 图、交互实验、GPU 实训、源码浏览器与移动端零溢出。
import { chromium } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';

const url = process.env.SITE_URL || 'http://127.0.0.1:4186/minimind/';
const artifacts = path.resolve(process.env.QA_DIR || 'artifacts/v7');
await mkdir(artifacts, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.setDefaultNavigationTimeout(45000);

const errors = [];
const failed = [];
const checks = [];

async function capture(target, name) {
  if (process.env.QA_NO_SCREENSHOTS === '1') return;
  await target.evaluate(() => { window.scrollTo(0, 0); document.activeElement?.blur?.(); });
  await target.screenshot({ path: path.join(artifacts, name), fullPage: true, animations: 'disabled' });
}

page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('response', r => {
  if (r.status() >= 400 && r.url().startsWith(url.split('#')[0])) {
    failed.push({ url: r.url(), status: r.status() });
  }
});

// 1. 首页浅色（默认暖象牙纸面）+ 深色切换
await page.goto(url, { waitUntil: 'networkidle' });
assert.equal(await page.locator('html').evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(250, 248, 244)');
assert.equal(await page.locator('.course-card').count(), 6);
checks.push('首页默认暖象牙浅色主题 + 6 张对称篇章卡');
await capture(page, 'home-light.png');

await page.locator('[data-set-theme="dark"]').click();
await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
assert.equal(await page.locator('html').evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(17, 19, 21)');
checks.push('切换暖炭黑暗色主题');
await capture(page, 'home-dark.png');
await page.locator('[data-set-theme="light"]').click();
await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');

// 2. ⌘K 全文搜索弹窗
await page.locator('#search-trigger').click();
await page.locator('#search-input').fill('PagedAttention');
assert.ok(await page.locator('.search-item').count() > 0);
await page.keyboard.press('Escape');
assert.equal(await page.locator('#search-modal').isHidden(), true);
checks.push('⌘K 全文搜索弹窗过滤与关闭');

// 3. 历史链接重定向
await page.goto(`${url}#/read/n-15-1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => location.hash === '#/read/c-02-1');
await page.goto(`${url}#/read/n-22-1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => location.hash === '#/read/c-05-1');
checks.push('旧链接 #/read/n-15-1 → c-02-1 与 n-22-1 → c-05-1 自动重定向');

// 4. 全量 31 篇章节 + 全部 Mermaid 图 + 图片加载校验
const data = JSON.parse(await readFile('src/content.json', 'utf8'));
let totalSvg = 0;
let totalImgs = 0;
for (const lesson of data.lessons) {
  await page.goto(`${url}#/read/${lesson.id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(title => document.querySelector('.reader-heading h1')?.textContent === title, lesson.title);
  const expectedMermaid = (lesson.markdown.match(/```mermaid/g) || []).length;
  if (expectedMermaid > 0) {
    await page.waitForFunction(
      exp => !document.querySelector('.diagram-loading') &&
        (document.querySelectorAll('.mermaid-diagram svg').length + document.querySelectorAll('.diagram-source').length) >= exp,
      expectedMermaid,
      { timeout: 45000 }
    );
    const broken = await page.locator('.diagram-source').count();
    assert.equal(broken, 0, `${lesson.id} 有 ${broken} 张 Mermaid 图解析失败`);
    const rendered = await page.locator('.mermaid-diagram svg').count();
    assert.equal(rendered, expectedMermaid, `${lesson.id} Mermaid 数量不符: ${rendered}/${expectedMermaid}`);
    totalSvg += rendered;
  }
  const imgCount = await page.locator('.prose img').count();
  totalImgs += imgCount;
  assert.ok((await page.locator('.prose').innerText()).trim().length > 1000, `${lesson.id} 正文过短`);
}
checks.push(`全部 ${data.lessons.length} 篇章节渲染通过（${totalSvg} 张 Mermaid SVG 零失败，${totalImgs} 处插图）`);

// 5. 阅读进度本地持久化
await page.goto(`${url}#/read/c-03-3`, { waitUntil: 'domcontentloaded' });
await page.locator('[data-complete="c-03-3"]').click();
await page.reload({ waitUntil: 'domcontentloaded' });
assert.match(await page.locator('[data-complete="c-03-3"]').innerText(), /已读/);
checks.push('阅读进度 localStorage 持久化');

// 6. 交互实验室核心校验
await page.goto(`${url}#/lab/tokens`, { waitUntil: 'domcontentloaded' });
await page.locator('[data-field="sample"]').selectOption('你好');
assert.match(await page.locator('.token-id').innerText(), /1968/);

await page.goto(`${url}#/lab/cache`, { waitUntil: 'domcontentloaded' });
await page.locator('[data-field="length"]').fill('32768');
assert.match(await page.locator('.memory-result').innerText(), /384.0/);

for (const id of ['dpo', 'rl-algo', 'qwen4', 'frontier']) {
  await page.goto(`${url}#/lab/${id}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.lab-panel').waitFor();
}
checks.push('核心交互实验室（tokens/cache/dpo/rl-algo/qwen4/frontier）通过');

// 7. Colab GPU 实训与源码浏览器
await page.goto(`${url}#/training`, { waitUntil: 'networkidle' });
await page.locator('.rv-shell').waitFor();
await page.goto(`${url}#/source/model/model_minimind.py?line=128`, { waitUntil: 'networkidle' });
await page.locator('.code-table').waitFor();
checks.push('GPU 飞行记录仪与 Python 源码浏览器通过');

// 8. 移动端 390×844 零横向溢出
const mobile = await context.newPage();
await mobile.setViewportSize({ width: 390, height: 844 });
for (const hash of ['', '#/read/c-05-5', '#/lab/frontier', '#/lab/cache', '#/training', '#/source']) {
  await mobile.goto(`${url}${hash}`, { waitUntil: 'networkidle' });
  const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 1, `移动端 ${hash || '#/'} 横向溢出 ${overflow}px`);
}
await capture(mobile, 'home-mobile.png');
checks.push('移动端 390×844 全核心页面零横向溢出');

await browser.close();
const result = { url, checks, errors, failed, checkedAt: new Date().toISOString() };
await writeFile(path.join(artifacts, 'qa.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
assert.equal(errors.length, 0, `存在运行时错误: ${errors.join('; ')}`);
assert.equal(failed.length, 0, `存在失败资源: ${JSON.stringify(failed)}`);
