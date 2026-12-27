# 可靠性清单

每一行是一条可以验收的承诺。对应测试文件中的测试名是证据入口。

|承诺|会坏的情况|使用者看到什么|守护测试|
|---|---|---|---|
|同一时段不会约给两个人|两个人同时下单|一个成功，另一个得到“时段已被预约”并可刷新|`server/server.test.mjs` · `ten independent HTTP requests, one winner, partial overlap blocked, cancel releases`|
|连点两次只有一单|同一请求重发或丢失回音|重复请求返回原单或冲突，不产生第二单|`server/server.test.mjs` · `lost acknowledgement then outage then secret rotation, same key still returns one order`|
|接单、取消、退款同时只有一种结果|多个角色并发修改同一订单|按最新状态提示重试，金额和状态保持一致|`rules.test.mjs` · `complete lifecycle and role permissions`; `server/server.test.mjs` · `two orders keep their own keys, a stale page is told and changes nothing`|
|写到一半被强行杀掉不会坏库|进程在临时文件写入期间被 SIGKILL|重启读取上一次完整数据或完整新数据，不会读到半个 JSON，已回复成功的订单只保留一条|`server/server.test.mjs` · `random SIGKILL during atomic writes leaves one complete order after every restart`|
|断网和超时不报假成功|接口离线或响应超时|保留草稿并说明未保存，恢复网络后再发送|`server/server.test.mjs` · `offline changes are never reported as done: join, cancel, accept and prices all fail again and are sent once back online`|
|数据库写失败不显示成功|文件不可写或 Firestore 事务失败|显示错误，不推进本地版本号，原文件保持原字节|`server/server.test.mjs` · `local file write failure is reported and leaves the previous bytes untouched`; `server/server.test.mjs` · `lost acknowledgement then outage then secret rotation, same key still returns one order`|
|库文件内容坏了不清空订单|JSON 被截断或无法解析|启动报错，原文件不动，修复文件后原订单仍能读取|`server/server.test.mjs` · `truncated local JSON is an error and never becomes an empty database`|
|持久化失败不污染内存|服务先改内存后写盘失败|本次请求报错，下一次从已保存数据继续，不能把未落盘订单当成功|`server/server.test.mjs` · `a failed persist does not change memory, so a retry reads the durable order list`|
|价格被别人改过会提醒|价格快照 `b.was` 过期|返回“价格刚被改过”，当前价格不被覆盖|`server/server.test.mjs` · `stale price snapshots are rejected before the new price is persisted`|
|客人看不到分成明细|客户查询订单|只返回已付金额，不返回搭配师或平台分成|`server/server.test.mjs` · `customer projections never expose stylist or platform money splits`|
|重启后数据一条不少|服务停止后重新启动|订单、申请、会话规则按已保存数据恢复|`server/server.test.mjs` · `SIGKILL after HTTP success, booking and join retries survive a server restart`; `a fixed SESSION_SECRET keeps a staff session valid across service restarts`|
|搭配师只能看自己的客人资料|搭配师请求别人的订单|返回无权限，电话和身材不泄露|`server/server.test.mjs` · `no cross-order access, no private fields for admin or pending orders, delivery and 30 day erasure`|
|管理员看不到客人私密资料|管理员查看订单|只看到裁决所需字段|`server/server.test.mjs` · `no cross-order access, no private fields for admin or pending orders, delivery and 30 day erasure`|
|口令猜测有限速|同一账号或地址连续失败|返回限速提示，成功登录后按规则清零|`server/server.test.mjs` · `passcode guessing is limited per account and visitor, the forged address hop is ignored`|
|时钟和时区一致|浏览器在其他时区、时间回拨或过期|按广州时间提示可约、签到和超时|`timezone-and-state.test.mjs` · `R1 Guangzhou today ignores American browser timezone`; `server/server.test.mjs` · `check-in only near the appointed time, and an order nobody checks in goes to the admin and is erased 30 days after its end`|
|资料到期按约清理|订单结束或裁决后超过保留期|电话、自由文本和卡片消失，统计仍在|`server/server.test.mjs` · `no cross-order access, no private fields for admin or pending orders, delivery and 30 day erasure`; `suspension cancellation gets closedAt and is cleaned after 30 days`|
|静态版与服务器版规则一致|前端和后端分别判断价格、冲突或退款|两端给出同一结果|`rules.test.mjs` · `unavailable and conflicting slots disabled by same booking rule`; `server/server.test.mjs` · `payment off, photo uploads, stale quotes and past Guangzhou slots fail, 2h timeout refunds`|

不保证真实支付、短信、实名核验、多实例锁、人工审核或生产级密钥管理。故意破坏测试的记录和截图属于发布前审计材料，不放进运行代码。

## 故意破坏审计

以下变更只在临时副本中做，源文件没有被改动。每项用 `node --test --test-timeout=10000` 跑对应测试，表中每项都被测试抓住。

|故意破坏|抓住它的具体测试|结果|
|---|---|---|
|去掉写入队列 `service.mjs` 的 `queue.then` 串行段|`server/server.test.mjs` · `ten independent HTTP requests, one winner, partial overlap blocked, cancel releases`|抓住，出现多于一个成功|
|去掉时段冲突判断 `rules.mjs` 的 `slotAvailable` 检查|`rules.test.mjs` · `overlaps rejected; adjacent intervals, other dates and other stylists allowed`|抓住，重叠时段未被拒绝|
|去掉重复请求判断 `service.mjs` 的 `prior` 查找|`server/server.test.mjs` · `lost acknowledgement then outage then secret rotation, same key still returns one order`|抓住，重试产生第二单|
|去掉版本号核对 `storage.mjs` 的 Firestore `version` 比较|`server/server.test.mjs` · `Firestore adapter loads all 501 orders, retries failed page and rejects stale writer`|抓住，旧版本写入未拒绝|
|把退款分账算错 `rules.mjs` 的快照比例和余数计算|`rules.test.mjs` · `partial refund uses snapshot ratio and floor remainder to platform`|抓住，分账金额不符|
|让搭配师看到别人的单 `service.mjs` 的 stylistId 过滤|`server/server.test.mjs` · `no cross-order access, no private fields for admin or pending orders, delivery and 30 day erasure`|抓住，跨订单资料泄露|
|让管理员看到电话 `service.mjs` 的 `project` 脱敏|`server/server.test.mjs` · `no cross-order access, no private fields for admin or pending orders, delivery and 30 day erasure`|抓住，管理员返回电话|
|让限速失效 `auth.mjs` 的 visitor/account meter|`server/server.test.mjs` · `passcode guessing is limited per account and visitor, the forged address hop is ignored`|抓住，猜口令没有 429|
|写失败当成功 `storage.mjs` 的 `localStore.save` 错误处理|`server/server.test.mjs` · `local file write failure is reported and leaves the previous bytes untouched`|抓住，失败写入推进了状态|
|断网当成功 `server/client.mjs` 的离线队列完成回调|`server/server.test.mjs` · `offline changes are never reported as done: join, cancel, accept and prices all fail again and are sent once back online`|抓住，离线改动没有回滚|
|把时区改成本机 `rules.mjs` 的 Guangzhou 日期转换|`timezone-and-state.test.mjs` · `R1 Guangzhou today ignores American browser timezone`|抓住，广州日期随本机时区改变|
|去掉坏 JSON 抛错 `storage.mjs` 的非 ENOENT 分支|`server/server.test.mjs` · `truncated local JSON is an error and never becomes an empty database`|抓住，截断文件被当空库|
|让 `persist` 先改内存再写盘 `service.mjs` 的 `state = next` 顺序|`server/server.test.mjs` · `a failed persist does not change memory, so a retry reads the durable order list`|抓住，未落盘订单出现在后续查询|
|去掉价格快照判断 `service.mjs` 的 `b.was` 条件|`server/server.test.mjs` · `stale price snapshots are rejected before the new price is persisted`|抓住，旧价格覆盖新价格|
|去掉客户分成脱敏 `service.mjs` 的 `project` money 投影|`server/server.test.mjs` · `customer projections never expose stylist or platform money splits`|抓住，客户响应带出 stylist 或 platform|

没有发现漏抓项，本审计没有为了通过而改期望值。
