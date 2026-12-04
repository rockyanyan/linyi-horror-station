# 邻驿 · 智慧社区驿站

> 一个原创的中式微恐互动网页游戏。表面是「智慧社区驿站」的取件页面，内核是一个在 404 号格口里滞留了 404 天的包裹。
> 玩法结构参考了 [安栖租房 h404](https://anjia-zufang.pages.dev/#/house/h404)，但题材、文案、美术与代码全部原创。

## 在线试玩

启用 GitHub Pages 后：https://rockyanyan.github.io/linyi-horror-station/

## 特性

- **零后端、零依赖**：纯静态 HTML/CSS/JS，直接双击 `index.html` 也能跑
- **6 阶段状态机**（lv0–lv5），只升不降，行为随阶段变化
- **原创美术**：14 张图片由 Pexels 免费商用照片后期处理而成（见 `_assets.py`）
- **WebAudio 实时合成音效**：无音频文件，全部由振荡器与噪声生成
- **隐藏入口**：`?c=1` / `?creator=1` / `Ctrl+Shift+D` 打开调试台，`#safe` 关闭闪烁动效
- **无数据外传**：所有进度存在浏览器 localStorage，不联网、不埋点

## 本地运行

```bash
python -m http.server 8000
# 打开 http://localhost:8000
```

## 目录结构

| 文件 | 说明 |
| --- | --- |
| `index.html` | 页面外壳 |
| `app.js` | 主逻辑：状态机、路由、线索、结局、分享载荷 |
| `style.css` | 阶段化视觉与特效 |
| `audio.js` | WebAudio 音效合成 |
| `img/` | 14 张游戏用图（1280×800） |
| `src/` | Pexels 原始照片素材 |
| `_assets.py` | 素材处理管线（Pillow） |
| `_smoke.js` | Node DOM 桩冒烟测试 |

## 素材授权

照片来自 Pexels，遵循 [Pexels License](https://www.pexels.com/license/)：免费商用、无需署名。

## 免责声明

本作品为个人练习项目，与任何真实社区驿站/快递公司无关。含闪烁与跳脸画面，光敏性癫痫患者请加 `#safe` 访问。
