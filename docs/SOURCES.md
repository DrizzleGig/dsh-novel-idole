# 来源、接口与合规边界（dsh-novel-idole 0.1.0）

> 本文件记录插件实际使用的公开入口、已知限制和调研结论。接口会变；失败时以插件错误码为准。
> 调研日期：2026-11-29。仅代表当日、本机、匿名/登录态的探测。

## 微博

| 能力 | 入口 | 登录 | 备注 |
|---|---|---|---|
| 关键词搜索 | `m.weibo.cn/api/container/getIndex`，`containerid=100103type=<t>&q=<kw>` | 匿名可用（部分），登录更稳 | `type`：1 综合、61 实时、60 热门、63 图片、64 视频、3 用户、38 话题、98 超话 |
| 明星主页 | 同接口，`type=uid&value=<uid>&containerid=107603<uid>` | 需要登录 | 匿名 432 |
| 超话 | 同接口，`containerid=100808<topicId>` | 需要登录 | 匿名 432 |
| 帖子详情 | `m.weibo.cn/api/statuses/show?id=<id>` | 部分需要 | |
| 评论 | `m.weibo.cn/api/comments/show?id=<id>&page=<n>` | 需要登录 | 只做有限翻页 |
| 热搜 | `weibo.com/ajax/side/hotSearch` | 需要登录 | 0.1.0 未接 UI |

**robots**：`https://weibo.com/robots.txt` 对通用 agent 是 `Disallow: /`。因此插件只做使用者本人发起的单页/单次采集，不做全站枚举；遇到 432/418/403/验证码即停。

## B 站

| 能力 | 入口 | 备注 |
|---|---|---|
| 搜索 | `api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=...` | 匿名可能返回 20 条，但不稳定 |
| 视频详情 | `api.bilibili.com/x/web-interface/view?bvid=...` | 匿名 412；需要 cookie/buvid |
| 字幕 | `api.bilibili.com/x/player/v2?aid=&cid=` | 有字幕才取；只存文字摘要 |

**robots**：`https://www.bilibili.com/robots.txt` 对通用 agent 较宽松，但仍遵守低频/单页。

## 全网

- 必应/百度/搜狗/360 搜索页：只解析标题/URL/摘要，结果作为「候选」入库（tag `搜索候选`），需使用者删选。
- 单 URL：浏览器单页抓取，正文截断 12k 字，不递归抓站。
- SSRF：只允许 http/https；屏蔽 localhost/内网/链路本地/元数据地址；DNS 解析后再校验。

## 同人平台

| 平台 | 支持 | 不做 |
|---|---|---|
| AO3 | 单作品链接；解析标题/作者/配对/tag/分级/字数/kudos/摘要 | **不抓 `/works?` 搜索**（robots 禁止）；不抓 tag 列表；不批量；不存全文 |
| LOFTER | 单作品链接；解析标题/作者/tag/摘要 | 不批量枚举 `/post/`（robots 禁止）；不绕登录 |
| 晋江/长佩 | 手工粘贴链接/文本 | 不绕付费/登录；不抓全文 |
| 微博超话 | 搜索「同人/文/图/剪辑」关键词 | 不抓全站、不抓私信/仅粉丝可见 |

## 开源调研（只借设计，不复制代码）

| 项目 | 许可证 | 借鉴 | 不借 |
|---|---|---|---|
| NanmiCoder/MediaCrawler | 非商业学习许可 1.1 | 多平台适配器结构、登录态、分页/评论/反爬思路 | 禁止商用/大规模爬取；不复制代码 |
| dataabc/weiboSpider | 无许可证 | 微博字段、主页/评论/长文流程 | 无许可证=保留所有权利；不复制代码 |
| dataabc/weibo-crawler | 无许可证 | 增量、断点、存档、评论回填、媒体校验 | 同上 |
| SocialSisterYi/bilibili-API-collect | 无 SPDX | B 站接口/字段/WBI 文档 | 不复制文档正文 |
| getzep/graphiti | Apache-2.0 | 时序图谱、事实有效期、episode/来源 | 不引入 Python 依赖 |
| apify/crawlee | Apache-2.0 | 队列/限速/重试/失败隔离 | 不引入重依赖 |
| browser-use/browser-use | MIT | 浏览器 Agent 是独立运行时；登录态复用 | 不引入 Python/云浏览器 |
| microsoft/playwright | Apache-2.0 | 持久化 context/headed 登录 | 不引入重依赖 |
| unclecode/crawl4ai | Apache-2.0 | LLM 友好抽取/缓存 | 不引入 |
| DIYgod/RSSHub | AGPL-3.0 | 各平台路由思路 | AGPL 不嵌入 |
| wendytg/ao3_api | MIT | AO3 作品页字段 | robots 禁止搜索；只做单链接 |

## 本插件自己的实现

- CDP 浏览器会话、微博/B 站/网页/同人适配器、素材/证据模型、时间线/CP/同人雷达/简报/导出，均为本工作区原创实现。
- 浏览器底座参考本工作区 `dsh-novel-persona` 0.1.2 的 CDP 方案（同一作者、MIT），按其 MIT 许可保留归属；没有复制 persona 的 UI 或数据模型。
- 没有引入上述开源项目的运行时依赖，也没有复制它们的代码/数据/文案。
