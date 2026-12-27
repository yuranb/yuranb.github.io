// 只有服务器版才有的几块：登录、私密链接、邀请、可约时间和结算。其余页面和静态版是同一份。
import { shanghaiDate } from '../time.mjs';
import { NO_CHECKIN, recognized } from '../rules.mjs';
import { payTerms } from '../stylist.mjs';
import { notifyDone } from '../orders.mjs';
import { $, esc, yuan, options, notify, handleForm } from '../ui.mjs';
import { account, api, blank, keyring, pull, remote, returnDrafts, visit } from './client.mjs';

const PAGE = '/style-companion/index.html?style=window3d';
const link = hash => location.origin + PAGE + '#' + hash;
const statusText = { approved: '已审核', pending: '待审核', suspended: '已暂停' };
const hours = Array.from({ length: 12 }, (_, i) => i + 10);
let context;
let invite = '';

const head = (eyebrow, title) => '<p class="eyebrow">' + eyebrow + '</p><h1>' + title + '</h1>';
const copyRow = (label, id, value) => '<label class="copy-row">' + label + '<input id="' + id + '" readonly value="' + esc(value) + '"></label>'
  + '<div class="actions"><button type="button" class="quiet" data-copy="' + esc(value) + '">复制链接</button></div>';

function loginPage(admin) {
  document.body.dataset.view = 'apply';
  $('#main').innerHTML = '<div class="application">' + head(admin ? '平台管理' : '搭配师工作室', admin ? '管理员登录' : '搭配师登录')
    + '<div class="panel"><form id="login" class="form-grid">'
    + (admin ? '' : '<label class="full">账号<input name="account" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="32" value="' + esc(account.get()) + '"></label>')
    + '<label class="full">口令<input name="pass" type="password" autocomplete="current-password" required maxlength="128"></label>'
    + '<button class="full">登录</button></form></div>'
    + '<p class="subtle">' + (admin ? '口令只在店主自己的电脑里。' : '没有账号？要先拿到平台发的邀请链接。') + '登录 12 小时内有效。客户不用登录。</p></div>';
  const form = $('#login');
  form.onsubmit = event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    handleForm(form, async () => {
      const id = admin ? 'admin' : form.elements.account.value.trim().toLowerCase();
      await api('login', { id, pass: form.elements.pass.value }).catch(error => {
        if (!error.field) error.field = 'pass';
        throw error;
      });
      if (!admin) account.set(id);
      remote.problem = 'loading';
      await pull();
      remote.arrive();
      returnDrafts();
    }, 'pass').finally(() => { button.disabled = false; });
  };
}

function offlinePage() {
  document.body.dataset.view = 'apply';
  $('#main').innerHTML = '<div class="application">' + head('搭伴', '暂时打不开') + '<div class="panel"><p>' + esc(remote.why || '连不上服务器。')
    + '</p><p class="subtle">已经约好的单都在服务器上，不会丢。</p><button type="button" data-retry>再试一次</button></div></div>';
}

function noInvitePage(ctx) {
  $('#main').innerHTML = '<div class="application">' + head('成为陪逛搭配师', '会搭衣服，就来陪人逛') + payTerms(ctx.state.config)
    + '<div class="panel"><h2>入驻要用邀请链接</h2><p>请打开平台管理员发给你的链接，一条只能用一次，24 小时内有效。</p>'
    + '<a class="button quiet" href="#desk">已有账号，去登录</a></div></div>';
}

// 重画以后，展开过的说明还展开，焦点还在原来的按钮上。
function keepPlace(draw) {
  const main = $('#main');
  const name = element => (element.closest('[data-order], [data-person-card]')?.querySelector('h3')?.textContent || '')
    + (element.closest('[data-order]')?.dataset.order || '');
  const foldName = fold => name(fold) + fold.querySelector('summary')?.textContent;
  const open = new Set([...main.querySelectorAll('details[open]')].map(foldName));
  const active = main.contains(document.activeElement) && document.activeElement.matches('button, a, summary') ? document.activeElement : null;
  const wanted = active && [name(active), active.textContent];
  draw();
  for (const fold of main.querySelectorAll('details')) if (open.has(foldName(fold))) fold.open = true;
  if (wanted) {
    [...main.querySelectorAll('button, a, summary')].find(el => name(el) === wanted[0] && el.textContent === wanted[1])?.focus({ preventScroll: true });
  }
}

export function showOrder(id) {
  const card = [...document.querySelectorAll('[data-order]')].find(element => element.dataset.order === id);
  const title = card?.querySelector('h3');
  if (!title) return;
  title.tabIndex = -1;
  card.scrollIntoView({ behavior: 'instant', block: 'start' });
  title.focus({ preventScroll: true });
}

export const server = {
  privacy: '身高、体重、年龄段和性别，只有接单的搭配师在服务结束前看得到。服务结束满 30 天会删除客户资料、卡片和投诉文字；没有签到的单，从约定结束算起。',
  bookingNote: '演示不扣款。约好后会给你一条私密链接，换手机也能打开这一单。',
  pendingNote: '搭配师接单后，这里会自动更新。演示不扣款。',
  waiting: '等搭配师接单。接了、拒了或到时间没人接，这里都会自动更新。',

  view(ctx, path) {
    context = ctx;
    if (path === 'home' || path === 'stylists') return;
    visit(path);
    remote.shown = remote.need + remote.problem;
    if (remote.problem) return remote.problem;
    if (path === 'apply' || path.startsWith('join/')) {
      ctx.role = 'stylist';
      return 'apply';
    }
  },
  draw(ctx, view, path) {
    if (view === 'login') loginPage(remote.need === 'admin');
    else if (view === 'offline') offlinePage();
    else if (view === 'loading') $('#main').innerHTML = '<h1>正在读取…</h1>';
    else if (view === 'apply' && !path.startsWith('join/')) noInvitePage(ctx);
    else return false;
    return true;
  },
  links(ctx, links) {
    if (ctx.role === 'stylist') links.splice(1, 1, ['home', '看首页']);
    if (ctx.role === 'admin') links.push(['home', '看首页']);
  },
  redraw(ctx, first, news) {
    if (!first) {
      keepPlace(() => ctx.render(true));
      // 读完就收，不一直压着卡片。
      if (news) notifyDone(ctx, news, 6000);
      return;
    }
    ctx.render();
    const title = $('#main h1');
    if (title) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  },

  // 预约
  phoneField: '<label class="full">联系手机 *<input name="phone" type="tel" inputmode="numeric" autocomplete="off" maxlength="11" required placeholder="例如 13000000000">'
    + '<small class="field-hint">请填虚构号码。只有接单的搭配师看得到，服务结束后最多保留 30 天，没签到的从约定结束算起。</small></label>',
  openBooked(ctx) {
    const { id, body } = remote.booked;
    ctx.go('confirmation/' + id);
    const order = ctx.state.orders.find(entry => entry.id === id);
    // 上一次断网时其实约成了，这次提交的又改过，要说清楚是哪一单。
    if (order && ['stylistId', 'date', 'start', 'hours', 'mall'].some(name => order[name] !== body[name])) {
      setTimeout(() => notify('刚才断网那次其实已经约成了，这就是那一单。想改就先取消，再重新约。'), 300);
    }
  },
  linkPanel(ctx, order) {
    const key = keyring.of(order.id);
    if (!key) return;
    $('#main').insertAdjacentHTML('beforeend', '<section class="panel private-link"><h2>这一单的私密链接</h2>'
      + '<p>换手机或换浏览器，靠它查进度、取消、看卡片。请自己存好，丢了找不回来。谁拿到都能操作这一单。</p>'
      + copyRow('私密链接', 'private-link', link('o/' + key)) + '</section>');
  },
  copyButton(order) {
    const key = keyring.of(order.id);
    return key ? '<button type="button" class="quiet" data-copy="' + esc(link('o/' + key)) + '">复制私密链接</button>' : '';
  },

  // 搭配师
  deskTop(ctx, person, orders) {
    const total = list => yuan(list.reduce((sum, order) => sum + order.settlement.stylist, 0));
    const settled = orders.filter(recognized);
    const open = orders.filter(order => ['已接单', '服务中', '待确认', '投诉处理中', NO_CHECKIN].includes(order.status));
    return '<section class="panel desk-summary"><div class="order-top"><h2>' + esc(person.name) + '</h2><span class="status">' + statusText[person.status] + '</span></div>'
      + (person.status === 'pending' ? '<p class="warning">资料已交，等管理员审核。通过后这里会自动更新，客户也能约你了。</p>' : '')
      + (person.status === 'suspended' ? '<p class="warning">账号已暂停：做完手上的单，不再接新单。理由：' + esc(person.suspensionReason) + '</p>' : '')
      + '<div class="money"><span>已结算 ' + settled.length + ' 单<b>' + total(settled) + '</b></span><span>还没结算 ' + open.length + ' 单<b>' + total(open) + '</b></span></div>'
      + '<details><summary>改可约时间（现在 ' + person.available.map(hour => hour + ':00').join('–') + '）</summary>'
      + '<form id="hours" class="form-grid"><label>每天从<select name="from">' + options(hours.slice(0, -1)) + '</select></label>'
      + '<label>到<select name="to">' + options(hours.slice(1)) + '</select></label>'
      + '<p class="full subtle">只影响之后的新预约，已经约好的单照旧。</p><button' + (person.status === 'approved' ? '' : ' disabled') + '>保存可约时间</button></form></details>'
      + '<div class="actions"><button type="button" class="quiet" data-logout>退出登录</button></div></section>';
  },
  bindDesk(ctx, person) {
    const form = $('#hours');
    [form.elements.from.value, form.elements.to.value] = person.available;
    form.onsubmit = event => {
      event.preventDefault();
      handleForm(form, async () => {
        const available = [Number(form.elements.from.value), Number(form.elements.to.value)];
        if (available[0] >= available[1]) throw Object.assign(new Error('结束要晚于开始。'), { field: 'to' });
        ctx.state.stylists.find(entry => entry.id === person.id).available = available;
        await ctx.save();
        ctx.render();
        ctx.notify('可约时间已改成 ' + available.map(hour => hour + ':00').join('–') + '。');
      }, 'from');
    };
  },
  joinFields: '<label>登录账号<input name="id" required minlength="4" maxlength="32" pattern="[a-z][a-z0-9_\\-]{3,31}" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="例如 xiaochun">'
    + '<small class="field-hint">4 到 32 位小写字母或数字，字母开头。</small></label>'
    + '<label>登录口令<input name="pass" type="password" required minlength="12" maxlength="128" autocomplete="new-password"><small class="field-hint">至少 12 位，忘了找不回来，请记好。</small></label>',
  joining(data) {
    return { id: data.id, pass: data.pass, invite: location.hash.split('/')[1] };
  },

  // 管理员
  adminTop(ctx) {
    const { orders, stylists } = ctx.state;
    const today = shanghaiDate(ctx.now());
    const names = Object.fromEntries(stylists.map(person => [person.id, person.name]));
    const count = (list, text) => list.length ? '<li><b>' + list.length + '</b> ' + text + '</li>' : '';
    const todo = count(orders.filter(order => order.status === '投诉处理中'), '件投诉等裁决')
      + count(orders.filter(order => order.status === NO_CHECKIN), '单没有签到，等裁决')
      + count(stylists.filter(person => person.status === 'pending'), '位搭配师等审核')
      + count(orders.filter(order => order.status === '待接单'), '单还没人接，满 2 小时或到约定时间自动退款');
    const list = orders.filter(order => order.date === today && !['已取消', '已拒单'].includes(order.status)).sort((a, b) => a.start - b.start);
    const tests = orders.filter(order => order.test).length;
    return '<section class="panel"><h2>今天 · ' + today + '</h2>'
      + (todo ? '<ul class="todo">' + todo + '</ul>' : '<p>没有要处理的事。</p>')
      + '<h3>今天的预约</h3>' + (list.length ? '<ul class="todo">' + list.map(order => '<li><b>' + order.start + ':00</b> ' + esc(names[order.stylistId])
        + ' · ' + esc(order.mall) + ' · ' + order.hours + ' 小时 · ' + esc(order.status) + '</li>').join('') + '</ul>' : '<p>今天没有预约。</p>')
      + '<div class="actions">' + (tests ? '<button type="button" class="quiet" data-clear-test>清掉 ' + tests + ' 张测试单</button>' : '')
      + '<button type="button" class="quiet" data-logout>退出登录</button></div></section>'
      + '<section class="panel"><h2>邀请搭配师</h2><p>生成一条链接发给对方。只能用一次，24 小时内有效，对方填完资料后在下面审核。</p>'
      + (invite ? copyRow('邀请链接', 'invite-link', link('join/' + invite)) : '')
      + '<div class="actions"><button type="button" data-invite>' + (invite ? '再生成一条' : '生成邀请链接') + '</button></div></section>';
  },
};

const staff = body => ({ role: remote.need, account: account.get(), ...body });
const clicks = {
  async copy(button) {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      notify('链接已复制。');
    } catch {
      const input = [...document.querySelectorAll('input[readonly]')].find(entry => entry.value === button.dataset.copy);
      if (input) input.select();
      else window.prompt('请手动复制这条链接', button.dataset.copy);
      if (input) notify('没能自动复制，链接已选中，请手动复制。');
    }
  },
  async logout() {
    await api('logout', staff());
    Object.assign(remote, { problem: 'login', state: blank(), loaded: '', version: undefined, stash: null });
    invite = '';
    context.state.orders = [];
    context.render();
    notify('已退出登录。');
  },
  async invite() {
    ({ invite } = await api('invite', staff()));
    keepPlace(() => context.render(true));
    notify('邀请链接已生成，复制后发给对方。');
  },
  async clearTest() {
    const { removed } = await api('cleartest', staff());
    await remote.check();
    notify('已清掉 ' + removed + ' 张测试单。');
  },
  async retry(button) {
    button.disabled = true;
    remote.problem = 'loading';
    await pull();
    remote.arrive();
    button.disabled = false;
  },
};
document.addEventListener('click', async event => {
  const button = event.target.closest?.('button');
  const name = button && Object.keys(clicks).find(key => key in button.dataset);
  if (!name) return;
  try { await clicks[name](button); }
  catch (error) {
    if (error.status === 401) {
      remote.problem = 'login';
      context.render();
    }
    notify(error.message);
  }
});
