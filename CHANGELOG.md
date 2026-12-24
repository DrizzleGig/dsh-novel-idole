# CHANGELOG

## 0.4.0（2026-12-24）

- 场景档案可保存章节、分支、视角、角色知情章节和选材版本。修改过的来源须复核。角色视角下，尚未知晓的线索不进入提示词的自动引用。
- 多来源对照支持分类、采用、反对和待核对。分支写法独立保存，更换原证据后需重新审核。已转正后标风险的来源退出简报。
- 写前简报保留生成分支和 CP，支持切换历史稿、检查引用变化、锁定以及逐节选择更新或保留。预览后版本变化会拒绝写回。
- 兼容 DSH 的远程返回结构，修复项目已创建却不显示、操作失败无反馈和边界检查无法读取结果的问题。新增新会话入口，修复长页滚动，支持键盘打开素材和从时间轴返回正式库。
- 分开各平台的采集目标，候选可直接审阅。说法与事件支持按素材选择证据，追加时保留输入。CP 档案按组合编辑并允许清空可选内容，生成简报可指定主 CP。
- 新增本地「本场戏」预览，可挑选正式素材并核对提示词，复制前重新检查来源。不会自动调用模型、写入正文或覆盖简报。

## 0.3.3（2026-12-20）

- 为纯 Markdown 简报填入雷达时保留原文。分节、正文、渲染结果或手工笔记超限时拒绝写入，面板保留输入。网页链接先进入候选，逐项报告失败并保留未完成的链接。
- 更新简报须带当前版本。锁定分节同时保护引用，纯 Markdown 和分节共用引用校验。本地笔记的引用显示可回查的素材 ID。分节未保存时可保存后导出、选择已保存版本或取消。
- 新导出核对简报的来源版本。来源变更或旧版无法核对时先省略该份简报，保留作者原稿，支持人工复核后再次保存。说法进入创作输出须有有效证据且审核通过，修改内容或更换证据后重新审核。
- 面板按项目保留未提交表单。切换失败保留原项目，丢弃延迟返回的旧详情和旧检查结果。命中隐私规则时列出原因。说法和事件写入时核对本项目证据。
- 风险标记须明确解除。已入库的候选也可暂停后续摘要。面板先预览发送内容，分批与合并前重新核对来源。摘要记录列出选择、跳过、发出和成功的数量及未完成项。
- 清单与月度分段不一致时阻止写入和导出，可先备份再从明细重建。素材、简报、候选的明细与索引写入可回滚，删除项目与在途写入互斥。彻底删除同时清理关联候选、对应重复副本、空分段与该素材的媒体。
- 关注源达到条数上限时保留旧时间边界，支持已知分页的续查。变更关注目标后旧任务不能推进新游标。同一进程内按工作区串行使用采集浏览器。
- 时间线按全库发布时间选取。导出兼容索引和明细的作者字段，面板区分总量、已加载量和匹配量。微博及 B 站标准主页与对应 UID 统一检查归属，超过 8 个账号会报错。
- 新增清理预览、最近清理结果和需主动开启的自动清理。新增工具 `idole_list_briefs`、`idole_get_brief`、`idole_rebuild_asset_index`、`idole_cleanup`。请参阅 [隐私与数据边界](docs/PRIVACY.md)。
- 验证范围为离线合成数据与模拟宿主。真实站点、桌面 GUI 和在线摘要服务留待后续验收。OCR/ASR 命令执行仍关闭。

## 0.3.2（2026-12-20）

- 简报编辑按项目隔离，切换前可保存、放弃或取消。全文与分节保存统一检查版本、归属和锁定状态。
- 文件更新在共享锁内读取并提交。并发保存人物时同时检查账号归属，查询后台任务不再用过期快照覆盖终态。
- 可选摘要仅发送通过检查的已入库片段。丢弃、未审、标风险及命中阻断规则的条目不发送。区分限流、失败、部分完成和成功。工具返回值及导出清理嵌套链接参数。
- 拒绝或失去来源的说法从简报和创作提案中排除。JSON 快照保留审核状态。素材列表可加载下一页，导出和引用不再受首批条数限制。机器生成的素材哈希不参与隐私文本检查。
- 按评论 ID 去重。关注源区分平台、类型、目标和搜索选项。按时间增量采集保留同秒的新 ID，修正微博缺省年份。后台批量或关注源检查遇限流、风控或登录要求时跳过本组同平台后续任务。
- 修复无链接手工素材的分类编辑、流式媒体文件头识别和彻底删除时的媒体残留。
- 本次为离线模拟验证。未启用 OCR/ASR 命令执行，未进行真实站点、桌面宿主或供应商验收。

## 0.3.1（2026-11-30）

媒体/豆瓣/本地 OCR-ASR 骨架 + 风控状态基础；不发布，发布留到下一版本。

### 新增

- **媒体逐项下载**：`lib/media.mjs`、Host `idole_download_media`；仅 HTTPS、只写项目 `media/`；≤6 项、图片 10MB/音频 50MB、MIME+魔数+类型一致、流式限额读取、超时/取消/逐项状态；取消联动 AbortController，`.part` 写入后确认未取消再 rename，取消不再提交素材。
- **素材 media schema**：保留 `localPath/bytes/contentType/downloadedAt`（此前 media 恒空）。
- **豆瓣单页解析**：`lib/adapters/douban.mjs` + `collectWebUrl` 集成；title/meta/rating/summary/excerpts/degraded。
- **本地 OCR/ASR 骨架**：`lib/localextract.mjs`、Host `idole_extract_text`；默认关闭、env 命令+参数数组、路径守卫；**0.3.1 零子进程执行**（返回 `execution_deferred_0_3_2`），真实执行/结果缓存留 0.3.2。
- **风控状态基础**：`lib/collect-state.mjs` 状态枚举/游标决策；微博空转发、B 站空评论返回 `ok_empty`；B 站风控/网络错误不再标成正常空页。

### 验证

- 114/114 单测通过；61 descriptors / 49 client calls。
- `npm pack --dry-run`：50 文件 / 128.7 kB。

### 已知限制

- 状态枚举/游标尚未接入 service/watchlist；仅适配器返回状态与纯函数测试。
- OCR/ASR 只做命令骨架（0.3.1 零执行），真实工具执行/结果缓存留 0.3.2。
- 媒体下载未接 UI；无真实站点长测。
- 真实 TLS/宿主/供应商后置。

## 0.3.0（2026-11-30）

平台扩展第一批 + 0.2.4 限制收口；不发布，发布留到下一版本。

### 新增

- **微博热搜/转发**：`collectWeiboHot` 抓公开热搜榜；`collectWeiboReposts` 拉单条公开微博转发；kind `hot`/`repost`；来源/排名/热度字段；采集页可选「热搜榜」「转发」。
- **B 站评论**：`collectBilibiliComments` 通过公开 view/reply API 拉单视频评论；kind `comments`；作者/点赞/楼层/视频链接；采集页可选「评论区」。
- **豆瓣单页**：`detectPlatform` 已识别 douban；走既有 `collectWebUrl` 单页抓取（不做分页/登录绕过）。
- **可配置上限**：摘要 `maxRawBytes/maxDecodedBytes/maxIpAttempts` settings 字段（默认 256KiB/1MiB/3），callChat/transport 读取。
- **AO3 IANA 纯函数**：`parseAo3Date(value,{now,timeZone})`；生产仍 UTC；非法时区报错。

### 验证

- 101/101 单测通过；61 descriptors / 49 client calls。
- `npm run smoke:host`：项目/状态/雷达/数据边界 4/4（模拟）。
- `npm pack --dry-run`：46 文件 / 123.7 kB。
- 新增：热搜夹具、B 站评论夹具、AO3 IANA 边界；无真实站点/宿主长测。

### 已知限制

- 微博热搜依赖页面 DOM；B 站评论依赖公开 API，登录墙/风控会降级。
- 豆瓣仅单页，未做条目字段专用解析；平台识别已支持。
- 本地 HTTPS 真实 TLS mock 仍未落地（安全策略拦截 PFX）；smoke 为 transport 级。
- 真实站点/宿主/供应商长测后置。

## 0.2.4（2026-11-30）

0.2.3 剩余限制收口；不发布，发布留到下一版本。

### 修复

- **压缩响应**：支持 gzip/deflate/br 解压，解压后上限 1 MiB；超限/损坏/未知编码降级（`response-too-large` / `unsupported-content-encoding`）。
- **多公网 IP 重试**：transport 最多尝试 3 个已校验公网地址；每次固定 IP，不重新解析；单次 3s、总 8s 预算；全失败降级。
- **本地 smoke**：`scripts/smoke-summarizer.mjs`（`npm run smoke:summary`），模拟 gzip、解压炸弹、429；输出标「模拟」，不访问真实供应商。
- **AO3 时区**：明确 UTC 日历日口径；导出 `parseAo3Date(value, now)` 并补跨日测试。

### 验证

- 96/96 单测通过；`npm run check` 通过（61 descriptors / 49 client calls）。
- `npm run smoke:summary`：gzip / bomb-limit / 429-degrade 全 ok（模拟）。
- `npm pack --dry-run`：46 文件 / 120.8 kB。

### 已知限制

- 解压上限 1 MiB 固定；超限降级，不重试更大限额。
- 多 IP 重试最多 3 个地址、总 8s；单 IP 黑洞可能耗尽预算。
- smoke 是 transport 级 mock，不是真实 TLS/供应商/宿主/站点长测；真实 TLS 证书生成被安全策略拦截。

## 0.2.3（2026-11-30）

0.2.2 已知限制收口：摘要传输安全、雷达 UI 分页/别名、AO3 日期状态。

### 修复

- **摘要流式限额**：按字节读取响应，超过 262144 字节立即 abort/取消 reader；`Content-Length` 可提前拒绝；不再完整 `response.text()` 后检查。
- **Endpoint DNS pinning**：`node:https` + 请求专属 `lookup` 固定一个已校验公网 IP；保留原域名 Host/SNI/证书；禁自动重定向；全部 A/AAAA 含私网/本机即拒绝。
- **摘要编码**：请求 `Accept-Encoding: identity`；非 identity 响应降级为 `unsupported-content-encoding`（保留为已知限制）。
- **雷达 UI**：首屏 10 条 + 「加载更多」；设置页 Tag 别名编辑（`原标签 => 归一标签`），保存后刷新雷达；跨 Store 别名 CAS 加工作区锁。
- **AO3 日期/状态**：严格 `YYYY-MM-DD`、未来/坏日期置空+告警；`Completed`/`Updated`/章节数推断 complete/ongoing/unknown；冲突证据 unknown；`chapterCurrent/chapterTotal/dateWarnings` 入库。
- **B 站/微博/全网** 既有早停保持；`snapshot contentDigest` 纳入新增字段。

### 验证

- 93/93 单测通过；`npm run check` 通过（61 descriptors / 49 client calls）。
- `npm pack --dry-run`：46 文件 / 119.7 kB。
- 新增：流式超限、DNS 私网拒绝/固定地址、AO3 未来/坏日期/章节冲突、别名 CAS；真实站点/宿主/供应商仍后置。

### 已知限制

- 不支持压缩响应（identity only）；真实供应商可能返回 gzip，需后续加解压限额。
- DNS pinning 只固定首个公网地址；单 IP 失败即降级，不自动换地址。
- 真实站点/宿主/供应商长测未做；AO3 时区边界仍需真实验收。

## 0.2.2（2026-11-30）

同人雷达 2.0 + 可选摘要器。

### 新增

- **雷达 2.0**：Tag 归一/别名（内置 + 本地覆盖）、原始变体保留、90 天/状态筛选、频次/共现/support/expected/lift、烂梗/空白点候选、rareTags、样本/日期回退/未来日期告警、snapshotId 与专用分页。
- **雷达接口**：`fanworkRadar`、`getRadarAliases`、`saveRadarAliases`（revision CAS）；Host `idole_fanwork_stats`、别名读写。
- **同人页雷达卡**：有效样本/完结/连载、top tags、烂梗/空白点、警告；「填入简报」追加 radar 分节（幂等，带 snapshotId/证据）。
- **简报保护**：分节 `locked/origin/sourceSnapshotId/radarEvidence`；`setBriefSectionLock` CAS。
- **可选摘要器**：默认关闭；key 只存环境变量名；HTTPS endpoint 校验、输入白名单/URL 清洗/截断、Chat Completions、map-reduce、逐 sourceToken 校验、失败降级；`summaries/` 结果存储与 UI 查看。
- Host：`idole_summarize`、`idole_get_summary`、`idole_list_summaries`、`idole_apply_brief_radar`、`idole_set_brief_section_lock`。

### 验证

- 90/90 单测通过；`npm run check` 通过（61 descriptors / 47 client calls）。
- `npm pack --dry-run`：45 文件 / 115.5 kB。

### 已知限制

- 雷达 UI 只展示第一页 10 条，无加载更多/别名编辑 UI；AO3 日期/状态提取未修。
- 摘要器 endpoint 仅做同步 HTTPS/本机校验，未做 DNS pinning/重定向拒绝；无真实供应商长测。
- 摘要结果不自动写 brief；部分失败保留已通过条目，整体标 degraded。
- 真实站点/宿主长测后置。

## 0.2.1（2026-11-30）

0.2.0 的稳定性补丁：Watchlist 早停、分段索引分页读、跨进程锁、迁移故障保护。

### 修复

- **Watchlist 早停**：`collectBilibili` 接受 `sincePublishedAt`，整页都早于水位即停止；微博已有同类早停；全网按已入库/候选 URL 去重，整页都是已知链接即停止。
- **分段索引分页读**：`readAssetPage` 按 manifest 从新到旧只读所需月份分段，`listAssetsPage` 不再每次加载全部素材索引；写入仍是全量重写，留 0.2.2 优化。
- **跨进程锁**：`withWorkspaceLock` 在进程内队列外增加 `.dsh-novel-idole/locks/*.lock` 文件锁（owner token、10 秒 heartbeat、30 秒 stale、8 秒等待）；释放只删自己的锁，dead PID 立即回收，stale 用 rename 回收避免误删新锁。
- **迁移故障保护**：备份目录创建失败统一包装为 `MIGRATION_FAILED`；启动时恢复最新未完成 journal（projects/jobs/settings/projects.json，删 meta）后重试；坏 JSON/权限错误不再被吞掉。
- **B 站排序**：搜索 URL 加 `order=pubdate`，早停依赖平台按发布时间倒序；未在真实站点验证。

### 验证

- 77/77 单测通过；`npm run check`（测试 + 契约自检）通过；契约 53 descriptors。
- `npm pack --dry-run`：42 文件 / 99.6 kB。

## 0.2.0（2026-11-30）

功能升级：采集改为「候选审阅」，长任务后台化，增加 schema v2/迁移/分页/设置，身份候选与简报分节编辑。0.1.1 的安全修复全部包含在本版。

### 新增

- **候选审阅**：采集/同人链接先入 `candidates/`，`pending/risk/duplicate/promoted/discarded` 五态；批量 `promote/discard/mark-risk`；promote 两阶段幂等，正式记录带 `sourceCandidateId`；候选不入简报/导出。
- **后台 Job**：`idole_start_collect` / `idole_start_collect_batch` 先持久化 queued 并立即返回，`jobStatus` 轮询、`cancelJob` 取消；启动时把旧 `queued/running/cancel-requested` 标 `interrupted`；job 增加 warnings/candidateCount。
- **Watchlist**：`sources` cursor 版本化（`position.publishedAt`/`strategy`/`confidence`）；`startWatchlistCheck` 按启用的 source 启动检查，成功后 CAS 推进，失败/取消不推进；「只看新增」按水位过滤。
- **身份消歧**：`searchIdentities` 从已有人物/素材作者/候选作者找候选，`confirmIdentity` 校验同平台账号冲突（`IDENTITY_CONFLICT`），不自动合并。
- **简报编辑**：sections 带 `revision`；正文用 `[[cite:assetId]]` 标记出处，`saveBrief` 校验素材存在/归属/失效，`expectedRevision` 防覆盖；保存时重建 Markdown。
- **schema v2**：`meta.json` 唯一版本来源；v1→v2 迁移（asset raw/display、source cursor、brief sections、settings、分段索引），迁移前备份 + journal + staging；高版本 fail-closed。
- **分页**：`listAssets` 支持 cursor，按不可变 `indexedAt` 排序，snapshot/filterHash 防串页；`counts` 不再截断 1000。
- **设置完整 UI**：maxRuntime/maxRequests、日志/缓存/候选保留期、成人闸门、免责声明确认。

### 行为变更

- `idole_collect`/`idole_collect_batch` 不再直接写素材，结果只进候选；响应 `assets` 为空、新增 `candidates`。
- `sources[].cursor` 从字符串改为对象；旧字符串迁移为 `legacy-opaque`。
- 素材/候选列表按入库时间分页；UI 仍展示发布日期。
- 0.1.0 数据首次加载会迁移到 schema v2；迁移前自动备份到 `.dsh-novel-idole/backups/`。

### 验证

- 72/72 单测通过；`npm run check`（测试 + 契约自检）通过；契约 53 descriptors。
- `npm pack --dry-run`：42 文件 / 97.1 kB。
- 真实登录/真实站点长测仍后置；相关结论按单测/模拟。

## 0.1.1（2026-11-30）

补丁版：加固安全与契约，不迁移数据、不改 UI 结构。

### 修复

- **契约自检**：新增 `scripts/check-remote-contract.mjs`，扫描 `client.js` 实际 `remote.*` 调用，核对 descriptor、`lib/remote.js` 实现与 service 方法；`bindRemoteMethods` 遇到缺失实现改为启动即报错。新增 `npm run check:contract`，`npm run check` 会跑测试 + 自检。
- **URL 分离**：素材新增 `rawUrl`（本地回查）与 `displayUrl`（UI/简报/导出）；列表/详情/导出/Markdown/kit/snapshot 统一只输出清洗后的 URL；旧数据读取时也会清洗。微博/B 站/AO3/LOFTER 按平台保留内容定位参数，剔除 token/auth/signature/追踪参数。
- **侧栏竞态**：`loadAll` 增加请求序号 + 项目引用；旧响应返回后直接丢弃；采集/详情跨项目切换时不再覆盖新状态。
- **浏览器 stop**：终止前核验 PID 的进程映像、`--user-data-dir` 与 `--remote-debugging-port`；PID 被复用或命令行不匹配时拒绝终止并保留 session。
- **LOFTER 解析**：用配对 `div` 扫描替代首个 `</div>` 截断，嵌套正文不再提前结束。
- **B 站字幕**：无字幕/缺 URL/接口失败/文件失败/空文本分别返回 warning code，写入 job warnings 并在侧栏显示；视频元数据仍保留。
- **跨实例取消**：补两个 service 实例共享取消信号的测试。
- **轻量 SSRF**：导航前解析并拒绝私网/回环/链路本地/metadata；导航后校验最终 URL 必须为 HTTP(S)，并事后检查重定向链每一跳；不做 DNS pinning/连接级拦截。

### 验证

- 57/57 单测通过；`npm run check`（测试 + 契约自检）通过；`npm pack --dry-run` 36 文件 / 77.5 kB。
- 本轮未做真实登录/真实站点长测；相关结论仍按模拟/单测。

## 0.1.0（2026-11-29）

首个可用版本：明星 / CP 二创资料工作台。

### 新增

- 项目 / 人物 / CP：单人、团体、双人 CP；别名、微博 uid、作品、方向、标签、关系动态、雷点。
- 登录态浏览器：独立 Edge/Chrome profile + CDP；使用者自行登录，插件不保存密码；可检测/关闭。
- 微博适配器：关键词搜索（综合/实时/热门/图片/视频/用户/超话）、明星主页、超话、帖子详情、评论（限量）。
- B 站适配器：搜索视频、视频详情；有字幕时取公开字幕。
- 全网：必应/百度/搜狗/360 搜索候选；单 URL 抓取；SSRF 防护。
- 同人：AO3/LOFTER 单作品链接元数据；tag 频次/近 90 天/完结统计。
- 素材证据库：URL/平台 ID/作者/时间/摘录/hash/来源查询/分类/风险标记；三级去重。
- 档案：时间线事件 + 物料、说法（事实/报道/传闻/同人）、CP 档案、审阅状态。
- 写前简报：人物/时间线/CP/说法/同人/可写方向/缺口/边界；每条带来源链接。
- 导出：Markdown、JSON、kit community-sources、fanfic canon 提案、persona 角色卡提案。
- 边界检查：隐私/未成年/露骨/诽谤/拉踩/缺少虚构声明。
- 侧栏 6 页：项目 / 采集 / 素材 / 档案 / 同人 / 准备。
- 侧栏底色：跟随宿主 + 19 种浅色可选，选择后写入 localStorage（`dsh-novel-idole-bg`）。
- 39 条单元测试（core/classify/weibo/fanwork/store/brief/export/contract/client/service）。

### 边界

- 默认人工在环、单页/单次、低频限量；不做无人值守爬虫。
- 不绕验证码/付费墙/登录墙；遇到 418/432/403 停止。
- 只存公开内容 + 短摘录；默认不下载媒体；不存同人全文。
- 真人只做虚构二创；CP 关系永远 `fanon`；真人亲密内容默认关闭。
- AO3 只支持单作品链接（robots 禁止搜索路径）；LOFTER 不做批量 `/post/`。

### 未验证 / 已知限制

- 真实账号、真实站点长测按工作区规则后置；本轮以单测/夹具/模拟为主。
- 微博主页/超话/热搜需要真实登录态；匿名只验证了部分搜索接口。
- 评论实际可得条数随平台变化；B 站搜索/详情可能需要 cookie/buvid。
- 小红书/豆瓣/抖音/Instagram 未接入。
- 同人雷达只基于已收录元数据；「空白点」是启发，不是市场结论。
- P2（0.1.1/0.2）：浏览器 stop PID 核验、侧栏请求竞态、导出 URL token 过滤、LOFTER 嵌套解析、字幕失败告警、连接级 SSRF。
