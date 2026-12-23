# 三版共用预约

入口为 `../../index.html?style=<slug>#detail/s1`。省略或传入未知 style 仍显示丝绸版。
`skins.mjs` 登记首页、锚点、主题色和样式路径。magazine、minimal 回 #who，window3d 回 #stylists。
各版只改自己的 `styles/<slug>/`，包括首页、文案、素材、测试和 skin.css。
公共入口、模块、价格、订单结构、theme.css、card.css 由共用层维护。其他风格目录保持原样。

## 从风格页进入

```js
import { saveHandoff, bookingUrl } from '../../handoff.mjs?v=5';
saveHandoff({ occasion: 'travel', gender: '女', height: 165, styles: ['简约'], hours: 2 },
  { touched: ['height', 'plan'] });
location.href = bookingUrl('magazine', person.id);
```

同一标签页跳转。普通链接也可把 bookingUrl 的结果赋给 href，点击时保存。未选人时省略第二个参数，返回本页锚点。
选项按 `service-content.mjs` 传。occasion 用 id，gender、age、budget 用原选项，styles（最多 3 项）、goals 用字符串数组。
height 为 120–220 cm 整数，weight 为 30–200 kg（最多一位小数），note 最多 500 字，不能写联系方式。
hours 为 1–8 整数，services 是服务 id 数组。只传时长时优先配同档服务，当前方案由 plan-choice.mjs 管理。
saveHandoff 返回存储是否成功。仅用 sessionStorage，坏值丢弃。每项记住风格页上次传来的值，时长和服务合算一项。
首页打开或从往返缓存恢复时，用 readHandoff().data 回填资料，调用 planChoice.load() 后用 planChoice.get() 回填当前方案。
第二个参数可省略。touched 只列本次在首页亲手改过的字段，时长和服务用 plan，点“约某某”保存后清空列表。
未传的项不动。重复传原值时保留预约页的修改或主动清空。传新值或列入 touched 时，采用这次传入的值并取消该项的修改标记。
“清除带入内容”只清还没改过的带入项，手填的刷新后仍保留。付款成功或重置后清除资料，重置也清所选方案。
引用 handoff.mjs、skins.mjs 和 skin.css 时版本号跟随共用入口的 app.mjs，同一模块只用一种地址。
日期、开始时间、商场及成年确认由客户在预约页选择。网址不放个人资料。

## 皮肤范围

skin.css 最后加载。以 `html[data-skin="magazine"]` 为前缀（换成自己的 slug），按 `body[data-view]` 区分页。
- 共用页眉页脚用 header、.brand、#nav、#role、footer，提示用 .notice-dock。
- detail 用 .detail-split、.booking-panel、#booking、.handoff、.profile-form、#pay、.sticky-booking-bar。
- confirmation 用 .invitation-card，orders 和 desk 用 .panel[data-order]、.brief-summary、.image-sheet、.outfit-card。
- apply 用 .application，admin 用 #pricing。保留控件、焦点、错误和状态提示，可点区域至少 44 × 44 px。

常用变量以 `--` 开头。底色用 bg-paper、bg-surface、bg-stone、bg-cotton，文字用 ink-primary、ink-secondary、ink-tertiary。
主按钮和选中项用 brand-deep、brand-hover、ink-on-dark，边线用 line-hairline、line-strong，字体用 font-serif、font-sans。
强调用 accent-light-ui、accent-ink、accent-wash，报错用 danger、danger-wash。卡片可单改 card-ink、card-soft、card-rule、card-art、card-trim。
