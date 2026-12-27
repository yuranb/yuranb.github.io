# 旧测试去向

早期入口已经删除。这里列出旧测试文件的每一行去向，测试名均来自当前文件的实际 `test(...)` 声明。删除页面的专属行为没有伪装成保留测试。

|旧测试文件|新测试文件和测试名|处理|
|---|---|---|
|`styles/index.test.mjs`|`handoff.test.mjs` · `each style blocks first paint on its own CSS and links work from a subdirectory`; `visual.test.mjs` · `stylist visual assets exist on disk, never reference removed linen, and stay stable across filter indices`|总览页删除。保留入口路由和正式素材的测试，旧总览卡片、收藏和预览行为不再承诺|
|`styles/concierge/concierge.test.mjs`|`home.test.mjs` · `hero shows labelled outfit photos and leads straight to the directory`; `home.test.mjs` · `each stylist card has its own fabric, weave, mark and three colors, with area, budget and bio up front`; `home.test.mjs` · `each detail page has its own fictional example within 60 characters and no repeated four steps`|备选页面删除，仍保留正式预约和搭配师共同规则测试|
|`styles/hkposter/card.test.mjs`|`styles/window3d/window3d.test.mjs` · `card: at most three lines of 24 characters for every answer`; `home.test.mjs` · `3 hour sample shows colors, fit and two outfits, marked as fictional`|备选卡片删除，正式形象卡片行为由保留入口测试|
|`styles/journal/journal.test.mjs`|`styles/magazine/magazine.test.mjs` · `共用模块只用一种地址，版本号跟共用入口一致`; `home.test.mjs` · `free-form notes do not change the example text`; `visual.test.mjs` · `hero and service showcase compute prices dynamically and never leak stylist/platform splits`|备选手账页删除，杂志版和共享预约模块测试保留|
|`styles/lingnan/looks.test.mjs`|`styles/minimal/minimal.test.mjs` · `每个有场景的场合都能推荐到人，换场合推荐不同`; `styles/window3d/window3d.test.mjs` · `window: five occasions each hang a women and a men set`|岭南页删除，正式入口的场合、性别和图像规则保留|
|`styles/street/street.test.mjs`|`home.test.mjs` · `each stylist card has its own fabric, weave, mark and three colors, with area, budget and bio up front`; `styles/minimal/minimal.test.mjs` · `极简版：建议时长随想帮的项目增加`|街头页删除，正式目录和方案选择测试保留|
|`round4.test.mjs`|`content-moderation.test.mjs` · `R2 allow: 想买红色情侣装`; `R2 allow: 找黑色情侣款卫衣`; `R2 allow: 同色情侣穿搭`; `R2 allow: 参加我表姐的婚礼穿什么`; `R2 allow: 想增加我的通勤单品`; `R2 allow: 希望稍微自信一点`; `R2 allow: 背包养护和搭配`; `R2 allow: 包包养护建议`; `R2 allow: 预算1500、1800、2000三档都可以`; `R2 allow: 面试前要打电话会议`; `R2 allow: 电话`; `R2 allow: 微信`; `R4 block: 陪睡`; `R4 block: 开房`; `R4 block: 包夜`; `R4 block: 一夜情`; `R4 block: 做爱`; `R4 block: 裸体拍照`; `R4 block: 性服务`; `R4 block: 援助交际`; `R4 block: 卖淫`; `R4 block: 涩情`; `R4 block: 色\\u200b情`; `R4 block: 加V abc123`; `R4 block: V X abc123`; `R4 block: 薇信 abc123`; `R4 block: 威信 abc123`; `R4 block: 微__信 abc123`; `R4 block: 扣扣 12345678`; `R4 block: Q: 123456789`; `R4 block: 一三八零零一三八零零零`; `R4 block: 138oo138ooo`; `R4 block: 138\\u200b0013\\u200b8000`; `R4 block: 020-38881234`; `R4 block: telegram abc123`; `R4 block: whatsapp 13800138000`; `R4 block: 我家在天河北路1号3栋，直接来我家`; `R4 block: 住在天河北路1号3栋`; `rules.test.mjs` · `content moderation blocks phone, contacts and prohibited words`|仅改文件名，行为测试全部保留|
|`review.test.mjs`|`timezone-and-state.test.mjs` · `R1 Guangzhou today ignores American browser timezone`; `rules.test.mjs` · `check-in opens 30 minutes before the start and closes at the end, and customers cancel only before the start`|仅改文件名，时区和状态测试全部保留|

`round4.test.mjs` 和 `review.test.mjs` 的新文件名已在本轮实际改名。早期页面专属测试没有对应的“永远通过”替代断言，删除原因是页面与入口一起删除。
