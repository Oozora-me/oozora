# Oozora

个人主页 + 桥牌笔记的静态站点，纯手写 HTML/CSS/JS，无构建步骤、无依赖。

线上地址：[https://oozora.top](https://oozora.top)（同机部署 [Hayato](https://hayato.oozora.top/)）。

## 目录结构

```
.
├── index.html          # 首页：个人介绍、项目卡片、家庭教师大空六炎（#flame）
├── 404.html            # 自定义 404 页
├── favicon.svg         # 站点图标
├── fonts/              # #flame 自托管字体子集（思源宋体 700 / 思源黑体 400，SIL OFL 1.1）
├── LICENSE
└── md/                 # 桥牌笔记（单页应用，hash 路由）
    ├── index.html      # 笔记页外壳
    ├── index.js        # 读取 config.js 渲染菜单，按 location.hash 加载 .md
    ├── config.js       # 文档菜单配置 DOC_GROUPS（新增笔记需在此登记）
    ├── assets/         # marked / mermaid / katex 离线资源
    └── bridge/         # Markdown 笔记正文
        ├── 00_Index.md
        ├── 01_Glossary.md
        ├── 02_2_1_GF.md
        ├── 03_Declarer.md
        ├── 04_Defense.md
        ├── 05_conventions/   # 约定叫子目录
        └── 06_Others.md
```

## 本地预览

无需安装任何东西，起个静态服务器即可（不要用 `file://` 直接打开，`md/` 里的 `fetch` 会跨域失败）：

```bash
python3 -m http.server 4173 --bind 127.0.0.1
# 首页        http://127.0.0.1:4173/
# 桥牌笔记    http://127.0.0.1:4173/md/index.html
```

## 部署

站点由 nginx 托管在服务器的 `/www/wwwroot/web`，发布就是把文件同步上去（无编译步骤）：

```bash
# 只改首页时
cat index.html | ssh root@47.100.51.219 'cat > /www/wwwroot/web/index.html'

# 改了 md/ 或其他文件时，整体同步（排除 .git 等无关项）
COPYFILE_DISABLE=1 tar -czf - --exclude=.git --exclude=.DS_Store --exclude=tmp . \
  | ssh root@47.100.51.219 'cd /www/wwwroot/web && tar -xzf - && find . -name "._*" -delete'
```

线上 `/www/wwwroot/web` 下还有同机部署的其他静态项目子目录（`simple-bridge-presentation/` 等），整体同步时注意别把它们覆盖删除；拿不准就只推改动的单个文件。

## 内容维护约定

- **首页**：改 `index.html`。主题通过 `localStorage['oz-theme']` 在 `light` / `dark` 间切换，默认跟随系统；`#flame` 区块是「家庭教师」大空橙色光场 + 六炎光晕的彩蛋，深浅两套 SVG 内嵌在首页并按 `data-theme` 切换，字库走 `fonts/` 下的本地 woff2 子集（无外部 CDN，仅包含该区块用到的字符；改文案若用到新字需重新子集化）。
- **新增桥牌笔记**：
  1. 在 `md/bridge/`（或 `md/bridge/05_conventions/`）新建 `.md` 文件，用 Markdown 写，支持 `$...$` 公式（KaTeX）和 ` ```mermaid ` 图。
  2. 在 `md/config.js` 的 `DOC_GROUPS` 里登记 `{ path: 'bridge/xxx.md', label: 'xx · 标题' }`，`path` 相对 `md/` 目录，菜单顺序即数组顺序。
  3. 笔记页的地址形如 `md/index.html#bridge/00_Index.md`，可直接分享该链接。
- **项目卡片**：首页的项目入口（Hayato、桥牌演示、桥牌笔记、GitHub）直接写在 `index.html` 里，改文案/链接搜 `hayato.oozora.top`、`./simple-bridge-presentation/` 和 `./md/index.html`。
- **备案号**：`oozora.top` 全域页面（首页、`404.html`、桥牌笔记页脚 `md/index.js` 的 `appendCredit()`，以及 Hayato 页脚与 simple-bridge-presentation 工具栏）统一展示 `皖ICP备2025094591号-2` 并链接 `https://beian.miit.gov.cn/`；改备案信息时需同步这几处。

## 许可

站点代码见 [LICENSE](./LICENSE)；`fonts/` 下的思源宋体 / 思源黑体子集遵循 SIL Open Font License 1.1，许可原文见 `fonts/OFL-serif.txt` 与 `fonts/OFL-sans.txt`。
