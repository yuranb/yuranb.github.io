# 搭配师预约演示

原生静态页面，品牌、开放城市、商圈、公共商场、默认价格与分成在 `config.mjs`；违禁词示例在 `blocked-words.mjs`；业务规则在 `rules.mjs`，UI 在 `app.mjs`。

完整范围见 [SPEC.md](./SPEC.md)，已完成、限制与验收证据见 [ACCEPTANCE.md](./ACCEPTANCE.md)。下一步由仓库维护者审阅 PR，决定是否合并。

在仓库根目录运行 `python3 -m http.server 8765 --bind 127.0.0.1`，打开 <http://127.0.0.1:8765/style-companion/>。页面使用 ES modules，应通过静态服务器打开，不能直接双击 file URL。完成后在终端 Ctrl-C 关闭服务器。

在仓库根目录运行 `node --test`（Node 24；不安装任何依赖）。首页选择客户、搭配师或管理员体验不同流程；搭配师接单台可选择虚构账号。页面底部“重置演示数据”只重置本应用命名空间内的数据。

数据仅保存于当前浏览器的 localStorage，不跨设备。所有实名、成年、学生认证、订单、支付、退款、评价、投诉和求助均是模拟状态；请勿输入真实个人信息。商场仅作公共见面地点示例，与平台没有合作关系。

真实上线需要可信后端与数据库、登录鉴权及角色权限、实名与成年核验、合规的持牌机构分账支付及退款清算、短信通知、客服和紧急事件流程、人工内容审核与申诉、反滥用、隐私政策和数据保护。客户端词表、localStorage 和角色切换不能用于生产保障，时段需在后端事务中锁定，价格需后端签发快照；实际服务还需取消政策、履约争议和资质审核。GitHub Pages 不允许用于经营性交易网站，正式商业平台应迁至适合的托管并核查适用条款。参考 [GitHub Pages 使用限制](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)。
