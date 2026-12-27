# 搭伴服务器版

网页和 GitHub Pages 上的静态版是同一套（光影橱窗），只换了数据的来处。静态版存浏览器，这里存服务器。

## 本机跑起来

在仓库根目录运行：

```bash
node style-companion/server/start.mjs
```

要 Node 22 以上，不用装任何东西。终端会显示地址和本机示例口令（只在本机有效）。数据在 `~/.dabian-local/orders.json`，用 `DABIAN_DIR` 换文件夹，用 `PORT` 换端口。别开两个进程共用一个文件夹。

第一次启动会放三位虚构搭配师和一批示例单，各种状态都有。旧版的 orders.json 可以直接打开，不会再补示例。

## 网页怎么接上服务器

`app.mjs` 只认一个存储接口：`globalThis.dabianStore || browserStore()`。

|文件|做什么|
|---|---|
|`../browser-store.mjs`|静态版：读写 localStorage|
|`entry.mjs`|服务器版的入口：先装好 `dabianStore`，再加载同一个 `app.mjs`|
|`client.mjs`|服务器版的存储：取最新、把一次保存变成一个接口操作、听变化、管客人的私钥|
|`pages.mjs`|静态版没有的几块：登录、邀请入驻、可约时间、今日待办、私密链接。经 `ctx.server` 挂进原页面|
|`html.mjs`|送出两个页面时换入口、换几句“存在浏览器里”的说明，去掉切换角色和快进|

页面在前台时会定时问有没有变化，切到后台就停。断网、过期、别人先改了，都有中文提示，填到一半的内容留着。

`http.mjs` 里的 `allowed` 决定哪些文件对外。网页要用新文件时，测试会逐个检查 import 能不能取到。

## 几个脚本

|命令（在 `style-companion` 里）|用途|
|---|---|
|`node server/prepare.mjs [数据库名] [文件夹]`|在自己电脑上生成 `.deploy/dabian.env`（交给云端）和 `.deploy/dabian.passcode.txt`（自己留着）。只显示文件名。已有就不动，加 `--new-passcode` 换新口令|
|`node server/pack.mjs 输出文件夹`|打上传包。只收 git 里已有的文件，不含说明、测试、截图和脚本|
|`node server/live.mjs https://网址 [口令文件]`|上线后检查 26 项，最后清掉自己下的测试单。查本机把第二个参数写成 `local`|
|`node server/accept.mjs 截图文件夹 [order\|join\|trouble]`|自己起临时服务器和无头 Chrome，三个隔离的浏览器走完整流程，结束后自动删掉临时文件夹|
|`node --test server/server.test.mjs`|服务器测试|

## 云端的环境变量

|变量|说明|
|---|---|
|`FIRESTORE_DB`|数据库名。有它就是云端模式|
|`ADMIN_HASH`|管理员口令摘要|
|`S1_HASH` `S2_HASH` `S3_HASH`|三位示例搭配师的口令摘要。三个都不给，就不放示例人物和示例单|
|`SESSION_SECRET`|会话签名密钥，至少 32 个字符|
|`DEMO_PAYMENT`|写 0 就停止接新单|
|`DEMO_JUMP`|写 0 就去掉“演示：跳到约定时间”按钮，接口也一起关掉。以后真营业时要关|
|`PUBLIC_ORIGIN`|可以不填。不填时，请求必须来自访客正打开的这个网址；填了就只认这一个网址|

访客地址取 `X-Forwarded-For` 最右边那个，因为那是 Google 加上去的，左边的可以伪造。本机不看这个头。如果以后前面再加一层代理，要重新核对。

## 数据和权限

- Firestore 根文档 `apps/dabian` 存版本号和价格，子集合 `people`、`orders`、`invites`。不碰别的路径。测试用的是替身，没有连过真数据库。
- 一个实例，`--max=1`。启动时全部读进内存，之后看页面不读数据库。每次写入用根文档的版本号做事务，版本不对就重读。
- 本机先写临时文件并同步，再改名，强杀进程也不会写坏。
- 客人每一单有自己的 256 位私钥，放在链接的 `#` 后面，服务器只存摘要。订单号不能代替私钥。
- 登录是签名 Cookie：HttpOnly、SameSite=Strict，云端加 Secure 和 `__Host-`，12 小时有效。云端使用固定 `SESSION_SECRET`。本机模式把会话密钥存进 `DABIAN_DIR/session.secret`，文件权限为 600，重启后沿用。换口令后旧登录失效。
- 搭配师接单后才看到电话和身材，服务结束后隐藏。管理员始终看不到。
- 接了单却没签到的，从约定结束时间起算 30 天，没裁决也清。暂停的搭配师对自己手上的单仍可签到、写卡片、结束、投诉、说明和评价，只是不能接新单。
- 订单结束满 30 天，清掉电话、客户资料、形象卡片、投诉正文、裁决自由文字和其他自由文本，只保留结算、状态、时间、场合等统计字段。公开评价的星级和原文保留。清理在有人访问时进行。
- 口令按“账号加访客地址”限 10 分钟错 8 次，登录成功就清零。另外同一地址 10 分钟最多登录 40 次。计数在内存里，重启后重新算。

所有操作是 `POST /api/<操作>`，只收同源 JSON。金额单位是分。

|身份|操作|
|---|---|
|访客|state、book|
|有私钥的客人|state、cancel、confirm、review、complain、explain|
|有邀请的人|join|
|搭配师|login、logout、state、hours、accept、reject、arrive（演示：这一单当作到了约定时间）、checkin、card、end、review、complain、explain|
|管理员|login、logout、state、invite、approve、suspend、prices、adjudicate、cleartest（只清标着“测试”的单）|

规则在 `../rules.mjs`，服务器和静态版共用，这里不另写一份。

## 还没有的

真支付、短信通知、照片上传、实名核验、多实例。接真支付时，要由服务器创建支付单，核对渠道签名、订单号、币种和金额后才算下单成功，退款要有自己的流水，不能信浏览器的跳转。
