# 📕 小红书收藏夹导出

一键导出小红书收藏夹为 CSV 文件的 Chrome 浏览器扩展。

> 经常在小红书收藏各种攻略、教程、好物推荐，想导出整理备份？这个扩展帮你把收藏夹一键导出为表格，用 Excel 打开就能筛选、搜索、归档。

## 🖼️ 界面预览

![界面预览](screenshot.png)

## ✨ 功能

- **一键导出**：点击按钮自动打开收藏页并采集数据
- **自动翻页**：自动滚动加载全部收藏笔记
- **可设上限**：支持设置采集条数，避免导出过多
- **CSV 格式**：UTF-8 编码，Excel / WPS / Numbers 直接打开
- **即时停止**：中途可随时停止，已采集数据不丢失

## 📦 安装

**方式一：下载 zip（推荐）**

1. 从 [Releases](https://github.com/Michelin-3-star-tires/xiaohongshu-favorites-exporter/releases) 下载最新 `xhs-favorites-exporter-v*.zip`
2. 解压到本地文件夹
3. 打开 Chrome，地址栏输入 `chrome://extensions/`
4. 右上角开启「**开发者模式**」
5. 点击「**加载已解压的扩展程序**」，选择解压后的文件夹

**方式二：克隆仓库**

1. `git clone https://github.com/Michelin-3-star-tires/xiaohongshu-favorites-exporter.git`
2. Chrome 打开 `chrome://extensions/`，开启「开发者模式」
3. 点击「加载已解压的扩展程序」，选择克隆的目录

> 加载后，扩展图标会出现在浏览器右上角工具栏，点击即可打开侧边栏面板。

## 🚀 使用

1. **先登录小红书**：在浏览器中打开 [www.xiaohongshu.com](https://www.xiaohongshu.com) 并登录账号
2. 点击浏览器工具栏的扩展图标，打开侧边栏
3. 设置「最多采集」条数（默认 200，设为 0 表示不限制）
4. 点击「📋 导出收藏列表」
5. 等待采集完成，CSV 文件自动下载到本地

## 📋 CSV 字段说明

| 字段 | 说明 |
|------|------|
| 序号 | 按收藏顺序排列的编号 |
| 笔记ID | 小红书笔记唯一标识符 |
| 标题 | 笔记的显示标题 |
| 类型 | `normal`（图文笔记）/ `video`（视频笔记） |
| 博主昵称 | 笔记作者的昵称 |
| 点赞数 | 笔记当前获得的点赞数量 |
| 笔记链接 | 可直接复制到浏览器打开的笔记 URL |

## ⚠️ 注意事项

- 采集过程中请保持收藏页打开，不要切换标签页
- 采集速度受网络状况和收藏数量影响，耐心等待
- CSV 文件保存在浏览器的默认下载目录中

## 🛠️ 技术栈

- Chrome Extension Manifest V3
- Side Panel API
- JavaScript（无框架依赖）

## 📄 License

MIT

---

**免责声明**：本扩展仅用于个人数据备份整理，请遵守小红书用户协议，勿用于商业或违规用途。
