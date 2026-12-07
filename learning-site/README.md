# MiniMind 学习手册网站

公开地址：<https://carljings.top/minimind/>

独立静态站，内容来自上级目录的 `学习笔记.md`。Vite 构建时自动拆成阅读小节，并复制教学图与引用的 Python 源码；不会打包训练数据、权重或环境配置。五个本地交互实验分别讲解 Token、训练闭环、因果 Attention、SFT Label 和 KV Cache。

V4 支持完整浅色 / 深色皮肤，顶部切换并在本浏览器记住选择。原三维模型、教学图、正文与实验同步换肤；支持减少动态效果和 Canvas 降级。开源设计与动效资源的选型、引用及许可证见 `OPEN_SOURCE_RESOURCES.md`。

```bash
cd learning-site
npm ci
npm run dev
```

本地地址由 Vite 输出，默认 `http://127.0.0.1:5186/minimind/`。

```bash
npm run build
npm run preview
```

发布产物是 `dist/`，必须放到服务器 `/minimind/` 基路径。Hash 路由支持直接分享章节和实验，例如 `#/read/n-17-3`、`#/lab/cache`。阅读进度仅使用浏览器 localStorage，不上传个人数据。

`scripts/content.mjs` 是笔记构建入口。修改原笔记或 `notes_images/` 后重新构建即可同步，无须重复编辑网页内容。模型调研保留历史时间提示；教学 Attention 热力图不是实测分数。

生产使用版本目录与 `current` 软链接，首次新增独立 Nginx location；后续只替换本站软链接。保留上个版本即可回滚，不覆盖域名上其他站点。具体发布证据见 `DEPLOYMENT.md`。

浏览器验收：先运行 `npx playwright install chromium`（本机已有时跳过），启动本地站后运行 `npm run qa`；`SITE_URL=https://carljings.top/minimind/ npm run qa` 用于同一套公网检查。

双主题定向验收：`node scripts/theme-qa.mjs`；真实模型运动验收：`node scripts/motion-qa.mjs`（需要本机 FFmpeg）。两者同样支持 `SITE_URL`；通过 `THEME_QA_DIR`、`MOTION_QA_DIR` 指定证据目录。
