# 偶像二创资料工作台 · DSH Novel Idole

[![npm](https://img.shields.io/npm/v/dsh-novel-idole.svg)](https://www.npmjs.com/package/dsh-novel-idole)
[![license](https://img.shields.io/npm/l/dsh-novel-idole.svg)](https://github.com/DrizzleGig/dsh-novel-idole/blob/main/LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/DrizzleGig/dsh-novel-idole.svg?style=social)](https://github.com/DrizzleGig/dsh-novel-idole/stargazers)

**明星 / CP 二创资料工作台**（DSH 插件）。输入明星或 CP，插件在使用者本人登录的浏览器里采集微博等平台的公开内容，结合全网搜索、B 站、同人链接与手工投喂，整理成有出处、可核对、可删除的资料库；再生成时间线、CP 档案、同人雷达与写前简报。

> **追星有迹可循，创作有据可依。**

追星时收藏的帖子找不到，嗑 CP 时互动素材散落各处，写同人还要反复翻微博、B 站和 AO3？这个插件把喜欢的人、CP 和灵感整理成自己的二创资料库；资料由你选择，观点由你判断，故事由你决定。

> **定位**：不是无人值守爬虫，不是「一键自动写同人」。默认人工在环、单页/单次、低频限量；只读公开内容；导出是单向快照。
> **真人边界**：只做虚构二创；CP 关系永远是 `fanon`，不表示现实中存在恋爱关系；真人亲密内容默认关闭。

## 功能

- **界面底色**：跟随宿主 + 19 种浅色（素纸/薄荷/天青/薰衣草/蜜桃/藕粉/沙金/柠檬/鼠尾草/冰蓝/丁香/珊瑚/海沫/麦田/云白/胭脂/苔绿/海盐/梅子），选择后记住。
- **候选审阅**：采集/同人链接先进入候选区，人工 `入库/丢弃/标风险`；只有确认后的素材参与简报和导出。
- **后台任务**：开始采集立即返回 jobId，可轮询进度、取消；批量最多 6 个任务；启动时旧任务标「中断」。
- **关注源增量**：保存 source 后按水位只取新内容；游标失败不推进，能力标 best-effort。
- **身份消歧**：从已有人物/素材作者/候选作者找身份候选，确认时检查同平台账号冲突，不按重名自动合并。
- **项目 / 人物 / CP**：单人、团体、双人 CP；别名、微博 uid、作品、方向、标签、关系动态、雷点。
- **登录态采集**：独立 Edge/Chrome 配置目录；使用者自己登录 `m.weibo.cn`，插件不保存密码。
  - 微博：关键词搜索（综合/实时/热门/图片/视频/用户/超话）、明星主页、超话、帖子详情、评论（限量）。
  - B 站：搜索视频、视频详情；有字幕会一起取（只取公开字幕）。
  - 全网：必应/百度/搜狗/360 搜索候选；单 URL 抓取。
  - 同人：AO3 / LOFTER 单作品链接，只存元数据与短摘要，不抓全文。
  - 自写笔记可直接入库，单条最多 4,000 字符。公开链接抓取后先进入候选，失败的链接会留在输入框中。
- **素材证据库**：URL、平台 ID、作者公开标识、发布时间、抓取时间、短摘录、hash、来源查询、分类、风险标记；按平台 ID / canonical URL / 文本 hash 去重；rawUrl 只在详情本地可见。
- **档案**：时间线、说法（事实/报道/传闻/同人）、CP 档案、审阅状态。
- **写前简报**：分节编辑、`[[cite:assetId]]` 出处核对、只保留有出处、revision 防覆盖；导出时渲染成来源链接。
- **同人雷达**：已收录作品的 tag 频次、近 90 天数量、完结/连载、作品列表；不做全文比对。
- **导出**：Markdown 资料包、JSON 快照、kit `community-sources` 来源包、fanfic canon 提案、persona 角色卡提案。
- **边界检查**：隐私/未成年/露骨/诽谤/拉踩/缺少虚构声明。
- **数据迁移**：0.1.0 数据首次加载自动迁移到 schema v2，迁移前备份到 `.dsh-novel-idole/backups/`。

## 安装

```bash
npm i dsh-novel-idole
```

在 DSH 的「插件」页添加本包（或本地目录）后，新开一个会话，右侧栏会出现「偶像」页签。

## 侧栏与写作流程（0.4.0）

- 选定工作区后，点新会话的星形「偶像」按钮，或从已有会话的标题栏、右侧栏「偶像」打开。首次使用直接填写项目标题。右上角的设置按钮可切换底色和管理工作区偏好。
- 离线试用可从「项目 → 记一条素材」开始。填笔记和可选标题后点「导入」。在「素材」中用鼠标或键盘打开详情，可以把它追加到已有说法草稿或事件，也可以直接选入本场。公开链接仍需人工审阅。
- 在「准备 → 场景」填写章节、故事分支和目标，选择 1 到 6 条正式素材。全知视角可见全部已选素材。选人物后，点击「本章得知」并调整起始章节，默认未知。分别切换角色可设置各自的知情范围。预览与复制都重新读取来源，插件不会自动发送给模型。
- 「保存场景」会记录目标、分支、章节、视角及素材版本。重开后在「场景档案」选择记录。素材有更新时点「核对来源」，读完新版再采用。失效来源需移除。角色知情只约束本场自动引用的素材，目标由作者填写，简报是全项目视角。不同场景不自动继承知情设置。切换项目保留临时输入，关闭面板前请先保存。
- 「档案 → 说法 → 证据对照」按日期排列。手工区分官方资料、采访、粉丝解读和虚构设定，标记采用、反对或待核对。接受原说法后可另存分支写法，原档案和反对证据仍保留。用「补充或移除原说法的证据」修复失效来源后，需要重新接受说法、逐个复核分支。
- 「准备 → 简报」中填写生成分支，留空用原档案。同名分支只替换已选择写法的说法，分支写法标为同人。当前简报下拉框可重开历史稿。分支名在同一项目内匹配，导出的 Markdown 和 JSON 还包含原项目资料。
- 保存手写修改后，可锁定分节或点「检查更新」。比较原文和更新稿，再逐节选择「采用更新」或「保留原文」。锁定节保留原文，若引用失效，先解锁再复核更新。预览时不会写回，来源或版本有变化时须重新检查。旧版分节简报首次检查会列出全部可比的分节。纯 Markdown 原稿保留原状。
- 场景和证据取舍分别保存在当前项目的 `scenes.json`、`evidence.json`。使用原有项目目录保存简报及比对所需的摘要值。本功能不写小说正文。
- 多对 CP 可以在「档案 → CP 档案」切换编辑。在「准备」中确认这次生成简报所用的 CP。选择只影响简报的 CP 关系部分，时间线和已审说法仍按项目汇总。正式简报、来源复核与导出沿用原流程。
- 新导入的笔记可以按标题查找。旧索引没有标题时，可通过摘录搜索并打开详情查看。

## 快速开始

1. 新建项目：明星 / 团体 / CP。
2. 加人物（填微博 uid 或主页链接）、加 CP（选成员、方向、标签）。
3. 「采集」→「打开登录窗口」→ 在弹出的 Edge/Chrome 里登录 `m.weibo.cn` → 回来「检测」。
4. 微博搜索 / 主页 / 超话各采 1 页；需要时补全网候选、B 站视频、同人链接。
5. 在「素材」里审阅候选。到「档案」给关键说法关联本项目的有效证据并确认，修改内容或更换证据后需重新审核。
6. 「准备」→ 生成写前简报 → 导出 Markdown 或目标包。

## 从旧版升级

- 原有简报会保留。旧版简报缺少来源版本，或项目资料有变动时，新导出的 Markdown 和 JSON 会先省略这份简报。核对正文和引用后，点击「已复核来源，保存简报」再导出，也可以重新生成简报。
- 使用工具修改已有简报前，通过 `idole_get_brief` 读取当前版本，保存时传入 `expectedRevision`。素材索引损坏时，可在面板确认备份并从明细重建。重建无法恢复已经丢失的明细。
- 摘要和自动清理默认关闭。启用摘要后，面板会在发送前显示预览。已启用摘要的旧工具调用仍可直接启动任务。清理范围和数据保留规则见[隐私说明](https://github.com/DrizzleGig/dsh-novel-idole/blob/main/docs/PRIVACY.md)。

## 数据目录

所有数据只写在当前工作区：

```
.dsh-novel-idole/
├── projects/<projectId>/     # 项目、人物、CP、素材、说法、事件、同人、简报、导出
├── browser/profile/          # 独立浏览器登录态（不存密码）
├── jobs/                     # 采集任务记录
├── logs/                     # 脱敏日志
└── cache/                    # 可清理的页面缓存
```

不写 kit / fanfic / persona / character 的目录；导出只写到本项目 `exports/`，由目标插件自己导入。

## 限额与合规

- 默认单次搜索 ≤3 页、单次主页/超话 ≤2 页；请求间隔 2–4 秒；单轮 ≤5 分钟。
- 遇到 418/432/403/验证码 → 停止，提示未登录/被限流；**不绕过验证码、付费墙、登录墙**。
- 微博 `robots.txt` 对通用 agent 是 `Disallow: /`；AO3 禁止 `/works?` 搜索路径；LOFTER 禁止 `/post/`。因此本插件只做**使用者本人发起的单页/单次**采集，不做站内全量爬取。
- 平台 ToS 仍可能限制自动化；账号可能被风控。建议使用**独立小号**做采集，不要用主账号。风险由使用者自担。
- 只存公开内容 + 短摘录；不存私信、非公开内容、整本同人文、原图/原视频（默认）。
- 真人只做虚构二创；不生成真人露骨性内容、换脸、声克隆、伪造记录；不采集住址/行程/证件/医疗/未成年人信息。

## 常用工具

Host 工具（模型可调用）包括：`idole_status`、`idole_create_project`、`idole_add_subject`、`idole_add_cp`、`idole_browser_login`、`idole_start_collect`、`idole_start_collect_batch`、`idole_start_watchlist_check`、`idole_collect`、`idole_collect_batch`、`idole_list_candidates`、`idole_review_candidates`、`idole_search_identities`、`idole_confirm_identity`、`idole_list_assets`、`idole_get_asset`、`idole_update_asset`、`idole_delete_asset`、`idole_ingest_manual`、`idole_timeline`、`idole_save_event`、`idole_list_claims`、`idole_save_claim`、`idole_review_claim`、`idole_cp_profile`、`idole_save_cp_profile`、`idole_scan_fanworks`、`idole_list_fanworks`、`idole_brief`、`idole_list_briefs`、`idole_get_brief`、`idole_save_brief`、`idole_rebuild_asset_index`、`idole_cleanup`、`idole_check`、`idole_export`、`idole_download_media`、`idole_extract_text`、`idole_settings`、`idole_save_settings`。

## 已知限制（0.4.0）

- 媒体下载未接 UI；只支持单素材选择，尚未做 20 项批量 Job、`mediaId`/journal 恢复。
- OCR/ASR 仅提供配置，本版不会执行本地识别命令。
- 后台批量采集或关注源检查遇到限流、风控或登录要求时，只跳过本批次同平台的后续任务。
- 微博热搜/转发、B 站评论依赖公开页面/API，登录墙/风控会降级。
- 豆瓣仅单页、已登录 capture；匿名临时上下文未做。
- 本地 HTTPS 真实 TLS mock 未落地；smoke 为 transport/宿主级模拟。
- 已在 Windows 的 DSH 桌面宿主 Web 界面验证侧栏流程，使用隔离的 Edge 和合成项目。真实站点、外部摘要服务和其他平台仍待验证。
- 全网搜索没有发布日期，时间水位为空；Watchlist 只按 URL 去重早停，不能按发布时间判断新旧。
- 分段索引写入仍全量重写。
- 0.2.0 的候选/后台 Job/Watchlist/身份/简报/migration 以单测和 fixture 为主；真实登录、真实站点长测仍未验收。
- 迁移恢复、跨进程锁、EACCES/磁盘满等故障未在真实进程/文件系统故障下长测。
- 0.1.1 已修：URL 清洗、浏览器 stop 核验 PID、LOFTER 嵌套正文、B 站字幕失败告警、侧栏竞态、契约自检、跨实例取消、轻量 SSRF。
- 微博主页/超话/热搜需要真实登录态；匿名只验证了部分搜索接口。
- 评论接口只做有限翻页；实际可得条数随平台变化。
- B 站搜索/详情可能需要 cookie/buvid；失败会回退/报错。
- AO3/LOFTER 只支持单链接；不做站内搜索抓取。
- 真实账号、真实站点长测按工作区规则后置；本轮以单测/夹具/模拟为主。
- 同人雷达只基于已收录元数据，不能代表整个圈子；「空白点」是启发，不是市场结论。

## 和其他小说工具的区别

- idole 管明星/CP 公开资料与二创素材；fanfic 管原著文本 canon；game 管游戏副本 canon。
- 三者是不同资料来源，不互相替代；真人只做虚构二创，CP 关系永远标 fanon。
- **选型页**：<https://drizzlegig.github.io/dsh-novel-kit/>

## 共同作者

[@MiyueWinter](https://github.com/MiyueWinter) —— 文案、测试、设计与开发。

## 喜欢它？

如果「偶像二创资料工作台」帮你看出了资料里的问题，欢迎在 [GitHub](https://github.com/DrizzleGig/dsh-novel-idole) 点亮 ⭐，也欢迎 [Issue](https://github.com/DrizzleGig/dsh-novel-idole/issues) 或 [PR](https://github.com/DrizzleGig/dsh-novel-idole/pulls)。

## 许可证

MIT License，见 [LICENSE](LICENSE)。
