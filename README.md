# 数学计算大冒险

北师大版四年级上册数学计算练习网站 —— 游戏化闯关、分步竖式引导、错题重练、积分勋章。

## 功能

- **4 大知识区域 × 5 关递进**：大数的认识、三位数乘两位数、运算律、三位数除以两位数
- **分步竖式引导**：乘除法竖式分步高亮，帮助学生理解计算过程
- **游戏化系统**：积分、连击、星级评定、10 枚勋章
- **错题本**：自动记录错题，支持一键重练和标记已掌握
- **音效反馈**：答对/答错/通关/勋章卡通音效（需下载音效文件）
- **15 分钟休息提醒**：右下角非阻塞弹窗，保护视力
- **通关庆祝**：撒彩纸动画 + 星级展示
- **离线可用**：纯前端，localStorage 存储进度

## 本地运行

由于使用 ES Modules，需要通过 HTTP 服务器运行（不能直接双击 index.html）：

```bash
# 方法一：npx serve
npx serve .

# 方法二：Python
python -m http.server 8080
```

然后在浏览器打开 `http://localhost:3000`（或对应端口）。

## 音效文件

音效文件需手动下载到 `assets/audio/` 目录：

| 文件 | 用途 | 推荐来源 |
|------|------|----------|
| `correct.mp3` | 答对音效 | [Mixkit](https://mixkit.co/free-sound-effects/game/) |
| `wrong.mp3` | 答错音效 | Mixkit |
| `levelup.mp3` | 通关音效 | Mixkit |
| `click.mp3` | 按钮点击 | Mixkit |
| `badge.mp3` | 获得勋章 | Mixkit |

也可从 [Freesound](https://freesound.org)（筛选 CC0 协议）下载。文件压缩为 mp3，每个 < 30KB。

> 没有音效文件不影响使用，网站会静默跳过音效播放。

## 部署到 GitHub Pages

1. 在 GitHub 创建新仓库
2. 将本项目所有文件推送到 `main` 分支根目录
3. 仓库 Settings → Pages → Source = Deploy from a branch → main / root
4. 访问 `https://<用户名>.github.io/<仓库名>/`

## 技术栈

- 纯 HTML / CSS / JavaScript（无框架）
- ES Modules + Hash 路由
- localStorage 持久化
- CSS Grid 竖式渲染
- Canvas 彩纸动画

## 项目结构

```
├── index.html              # 入口
├── css/                    # 样式（tokens/base/layout/components/vertical/animations）
├── js/
│   ├── main.js             # 应用入口
│   ├── router.js           # Hash 路由
│   ├── store.js            # 状态管理（localStorage）
│   ├── scoring.js          # 计分/星级
│   ├── badge.js            # 勋章系统
│   ├── checker.js          # 答案校验
│   ├── audio.js            # 音效管理
│   ├── timer.js            # 休息提醒
│   ├── confetti.js         # 通关彩纸
│   ├── numberRead.js       # 中文读数（纯函数）
│   ├── generators/         # 出题引擎（4 个区域）
│   ├── vertical/           # 竖式步骤引擎 + 渲染
│   ├── views/              # 页面视图（首页/答题/错题本/勋章）
│   └── utils/              # 工具（随机/DOM/格式化）
└── assets/audio/           # 音效文件（需手动下载）
```
