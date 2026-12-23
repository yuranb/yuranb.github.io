import { CONFIG, SCENES } from './config.mjs';
import { REFUND_COPY } from './rules.mjs';
import { $, esc, yuan, option, options, verification, badges, rating, boundary, mallDisclaimer } from './ui.mjs';

function card(person, index, config) {
  return [
    '<article class="card">',
    '<div class="card-profile"><div class="portrait ' + ['', 'b', 'c'][index % 3] + '" aria-label="抽象人物占位图"></div>',
    '<div class="card-heading">',
    '<div class="order-top"><h3>' + esc(person.name) + '</h3><span>' + rating(person) + '</span></div>',
    '<small>广州 · ' + esc(person.area) + '</small>',
    '<small class="portrait-note">虚构搭配师 · 示意头像</small></div></div>',
    '<div class="card-body">',
    badges(person),
    '<p>' + esc(person.bio) + '</p>',
    '<p class="subtle">擅长：' + esc(person.scene) + '<br>商品预算参考：' + esc(person.budget) + '</p>',
    verification,
    '<div class="price">' + yuan(config.hourlyCents) + '<small> / 小时</small></div>',
    '<a class="button" href="#detail/' + esc(person.id) + '">了解并预约 ↗</a>',
    '</div></article>',
  ].join('');
}

export function home(ctx) {
  $('#main').innerHTML = [
    '<section class="hero"><div><span class="eyebrow">广州首发 · 为日常穿搭找同伴</span>',
    '<h1>一起逛，<br>找到你的穿衣节奏。</h1>',
    '<p class="muted">按风格、预算与时间了解搭配师，在商场公共区域交流穿搭建议。</p>',
    '<div class="pills"><span class="tag">价格提前确认</span><span class="tag">本地订单记录</span></div>',
    '<a class="button" href="#discover">找一位搭配师 ↗</a></div>',
    '<div class="hero-art" aria-label="抽象衣橱插画"><span><b>好好穿衣</b><b>自在出门</b><small>你的风格，由你决定</small></span></div></section>',
    '<section id="discover" aria-label="寻找搭配师"><form id="filters" class="filters">',
    '<label>搜索<input name="query" placeholder="试试：通勤、休闲、小禾"></label>',
    '<label>广州商圈<select name="area">' + option('', '全部商圈') + options(CONFIG.areas) + '</select></label>',
    '<label>穿搭场景<select name="scene">' + option('', '全部场景') + SCENES.map(scene => option(scene.id, scene.label)).join('') + '</select></label>',
    '<label>风格<select name="style">' + option('', '全部风格') + options(['简约通勤', '休闲运动', '复古层次']) + '</select></label>',
    '<label>语言<select name="language">' + option('', '不限语言') + options(['粤语', '普通话']) + '</select></label>',
    '<label>服务费 / 小时<select name="budget">' + option('', '不限') + option('20000', '200 元以内') + option('30000', '300 元以内') + '</select></label>',
    '<label>可约时间<select name="time">' + option('', '不限时段') + option('10', '10:00 开始') + option('14', '14:00 开始') + option('19', '19:00 开始') + '</select></label>',
    '</form><div class="section-head"><h2>了解不同风格的搭配师</h2><small id="count"></small></div>',
    '<div id="results" class="grid"></div><p class="subtle">目前仅开放广州，所有人物与评价均为虚构示例。</p></section>',
    '<section class="trust"><div><b>01 / 了解服务内容</b><p>' + boundary + '。</p></div>',
    '<div><b>02 / 公共区域见面</b><p>双方须年满 18 岁。' + mallDisclaimer + '</p></div>',
    '<div><b>03 / 取消与投诉</b><p>' + REFUND_COPY + '。签到后只能通过投诉处理。</p></div></section>',
    '<section class="panel recruit"><h2>想把搭配经验用于兼职？</h2>',
    '<p>演示默认到手 ' + yuan(ctx.state.config.stylistCents) + '/小时，不保证单量。实际每单以预约时的分成快照为准。</p>',
    '<button id="join" class="quiet">了解演示入驻申请</button></section>',
  ].join('');

  const filter = () => {
    const filters = Object.fromEntries(new FormData($('#filters')));
    const found = ctx.state.stylists.filter(person => person.status === 'approved'
      && (!filters.query || (person.name + person.styles + person.bio).includes(filters.query))
      && (!filters.area || person.area === filters.area)
      && (!filters.scene || person.sceneIds.includes(filters.scene))
      && (!filters.style || person.styles === filters.style)
      && (!filters.language || person.languages.includes(filters.language))
      && (!filters.budget || ctx.state.config.hourlyCents <= Number(filters.budget))
      && (!filters.time || (person.available[0] <= Number(filters.time) && person.available[1] > Number(filters.time))));
    $('#count').textContent = found.length + ' 位可了解';
    $('#results').innerHTML = found.length
      ? found.map((person, index) => card(person, index, ctx.state.config)).join('')
      : '<p class="empty">暂无符合条件的搭配师，试试调整筛选。</p>';
  };
  $('#filters').oninput = filter;
  $('#filters').onsubmit = event => event.preventDefault();
  $('#join').onclick = () => ctx.setRole('stylist', 'apply');
  filter();
}

