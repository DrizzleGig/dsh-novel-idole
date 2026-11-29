# THIRD_PARTY_NOTICES

dsh-novel-idole 0.1.0 的运行时没有引入第三方 npm 依赖。

## 设计参考（未复制代码）

- `dsh-novel-persona` 0.1.2（同一作者，MIT）：CDP + 系统浏览器 + 独立 profile + 登录态 + 单页抓取的安全边界。idole 的浏览器层是按其思路重写的，不复制 persona 的 UI、数据模型或源码文件。persona 的 MIT 许可证见其仓库。
- NanmiCoder/MediaCrawler（非商业学习许可 1.1）：多平台适配器/登录态/分页/反爬的**设计参考**，未复制代码；其许可证禁止商用/大规模爬取。
- dataabc/weiboSpider、dataabc/weibo-crawler（无许可证）：微博字段与抓取流程的**设计参考**，未复制代码。
- SocialSisterYi/bilibili-API-collect（无 SPDX）：B 站接口文档参考，未复制文档正文。
- getzep/graphiti（Apache-2.0）：时序图谱/事实有效期/episode 的**概念参考**，未引入依赖。
- apify/crawlee（Apache-2.0）：队列/限速/重试的**设计参考**，未引入依赖。
- browser-use（MIT）、Playwright（Apache-2.0）：浏览器 Agent/持久化 context 的**设计参考**，未引入依赖。
- unclecode/crawl4ai（Apache-2.0）：LLM 友好抽取/缓存的**设计参考**，未引入依赖。
- DIYgod/RSSHub（AGPL-3.0）：平台路由思路参考，未嵌入代码。
- wendytg/ao3_api（MIT）：AO3 作品页字段参考，未复制代码。

## 平台内容

插件不拥有微博/B 站/AO3/LOFTER/晋江等平台的内容版权。使用者采集的素材版权归原权利人；插件只存元数据与短摘录，用于个人虚构同人创作，不用于再分发或商业转售。
