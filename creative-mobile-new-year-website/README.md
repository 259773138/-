# 最后一页 · 写给吕月欣的跨年

一个为手机而做的跨年祝福网页。不是"烟花 + 倒计时"的老套路，而是请收件人亲手做完几件有仪式感的小事：
撕下 2026 的最后一页 → 把旧年轻轻折好 → 放一盏写着一个词的愿灯 → 摇一支新年签 → 盖章收下一封信和一张 2027 入场券。

## 体验流程

1. **开场 · 撕下旧年**：按住 2026.12.31 的日历纸页向下拖（或点"直接撕开"）。纸页飞起、金箔散开，露出底下的 2027.01.01。开场期间页面锁定滚动。
2. **第一页 / 序章**：2027 的扉页与"年度回声"横向滚动，写给她的序言。
3. **壹 · 守岁**：实时零点倒计时；写一个不超过 6 个字的词，愿灯会从檐下升到夜空，缩成一颗会呼吸的星。轻点任意一盏灯可看上面的字。自己的灯保存在本机 localStorage。
4. **贰 · 抽签**：摇一摇签筒，抽出一支竖排签文（宜 / 忌），可收下，也可再摇一支。
5. **叁 · 信与入场券**：盖章后出现 2027 次列车入场券，不限期、只认月欣。
6. **零点**：若在零点仍开着页面，会自动进入克制的金线烟花与"新年快乐，吕月欣"；轻点夜空可以再替新年放一朵。

右上角"声音"默认关闭；开启后是用 Web Audio 实时合成的极轻氛围底噪与风铃，以及撕纸、摇签、盖章等音效，不加载任何音频文件。

## 彩蛋与调试参数

| 地址后加 | 作用 |
| --- | --- |
| `?in=10` | 把"零点"改成 10 秒后，用来预览零点祝庆层（正式目标仍是 2027-01-01 00:00，按访问者本地时区） |

其他：支持 `prefers-reduced-motion`（自动跳过飞纸动画、改用轻量淡入）；页脚"再撕一页"可重播开场。

## 开发

```bash
npm install
npm run dev      # 本地开发
npm run build    # 产出单文件 dist/index.html（CSS / JS 全部内联）
```

技术栈：React 19 + TypeScript + Vite 7 + Tailwind CSS 4 + framer-motion。字体通过 Google Fonts 加载（思源宋体 / 霞鹜文楷系手写体 Ma Shan Zheng / Cormorant Garamond），离线时会回退到系统宋体与楷体。

## 目录

```
src/
  App.tsx                        流程编排：开场 → 正文 → 零点 → 重播
  index.css                      全部视觉：夜空、纸感、日历、愿灯、签筒、信笺、入场券
  lib/time.tsx                   跨年倒计时（含 ?in= 预览）
  lib/fx.ts                      fxBurst / fxSparks 金箔星屑事件
  lib/audio.ts                   Web Audio 合成的氛围声与音效
  components/IntroCalendar.tsx   撕历开场
  components/NightSky.tsx        常驻星空与流星
  components/FxLayer.tsx         全屏粒子层
  components/MidnightCelebration.tsx  零点祝庆层
  components/SoundToggle.tsx     声音开关
  components/Reveal.tsx          滚动浮现
  components/TopChrome.tsx       顶栏与滚动进度线
  components/sections/           Hero / Prologue / WishSection / FortuneSection / LetterSection
```
