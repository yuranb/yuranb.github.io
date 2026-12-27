# 搭伴

广州商场陪逛搭配师预约演示。默认入口是光影橱窗 `styles/window3d/`，另有杂志版 `styles/magazine/`、极简版 `styles/minimal/` 和保留的丝绸版 `?style=silk`。静态版把演示数据放在当前浏览器，`server/` 是可接本地文件或 Firestore 的服务器版，二者使用同一套订单规则。

## 运行

需要 Node 22 以上。静态页面需要 HTTP 服务，在仓库根目录运行

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

然后打开 `http://127.0.0.1:8765/style-companion/`。服务器版运行 `node style-companion/server/start.mjs`，环境变量和数据格式见 `server/README.md`。不要把真实姓名、联系方式、住址或口令放进演示数据。

## 检查

```sh
cd style-companion
./check
```

这会运行静态测试和服务器测试，并在临时目录复制整个 `style-companion/` 后再跑一次。测试不装依赖，也不连接真实数据库。页面规范检查需要先启动静态服务，再按项目要求运行 `node ~/.orca/bots/bot-5/skills/ui-spec/check.mjs`。

可靠性承诺、失败表现和对应测试见 [`RELIABILITY.md`](./RELIABILITY.md)。

这是演示系统。它不提供真实支付、短信、实名核验、多实例协调、照片上传或人工争议处理，也不应直接用于经营性交易。数据库、环境变量和现有订单格式保持原样，正式上线前仍需独立的支付、鉴权、隐私和运维审查。

前端和服务器的价格、时长、退款、时段冲突、状态转换、内容审核与资料保留规则只写在 `rules.mjs`，服务器通过模块导入使用同一份规则。`config.mjs` 保存价格和搭配师配置，`store.mjs` 保存静态数据，`server/storage.mjs` 负责本地原子写入和 Firestore 事务。

文件和素材的真实加载关系见 [`LOAD_MAP.md`](./LOAD_MAP.md)。早期备选风格、总览页及只给它们使用的素材和测试已经删除。
