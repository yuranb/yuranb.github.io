import { exampleSheet } from '../brief.mjs';
const root = location.pathname.endsWith('/index.html') || location.pathname === '/index.html';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const yuan = cents => '¥' + (Number(cents || 0) / 100).toFixed(2);
const api = async (action, body = {}) => {
  const r = await fetch('/api/' + action, {method:'POST', credentials:'same-origin',
    headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
  const data = await r.json();
  if (!r.ok) throw new Error(data.message || '请求失败。');
  return data;
};
const keys = {get(){try{return JSON.parse(localStorage.getItem('dabian-keys') || '[]')}catch{return[]}},
  add(key){const all=this.get();if(!all.includes(key))localStorage.setItem('dabian-keys',JSON.stringify(all.concat(key)));}};
let role=sessionStorage.getItem('dabian-role') || 'customer', account=sessionStorage.getItem('dabian-account') || '';
const note = m => { const el=document.querySelector('#notice,#feedback'); if(el) el.textContent=m || ''; };
async function state() {
  return api('state', role === 'customer' ? {role,keys:keys.get()} : {role,account});
}
function shell(title, body) {
  document.body.innerHTML='<header><a class="brand" href="/style-companion/styles/window3d/">搭伴</a><span class="city">广州共享预约</span><nav><a href="/style-companion/styles/window3d/">找搭配师</a><a href="#orders">我的订单</a><a href="#account">账号</a></nav></header><main id="main" tabindex="-1"><p class="eyebrow">'+esc(title)+'</p>'+body+'</main><footer><p>演示版，不会扣款，不接收照片，人物为虚构示例。</p></footer>';
}
function cards(data) {
  return data.stylists.filter(p=>p.status==='approved').map(p=>'<article class="panel stylist-card"><h2>'+esc(p.name)+'</h2><p>'+esc(p.bio)+'</p><p>'+esc(p.area)+' · '+esc(p.languages)+' · '+esc(p.scene)+'</p><p>'+p.available[0]+':00–'+p.available[1]+':00 · '+yuan(data.config.hourlyCents)+' / 小时</p><a class="button" href="/style-companion/index.html?style=window3d#detail/'+encodeURIComponent(p.id)+'">约 '+esc(p.name)+'</a></article>').join('');
}
async function windowPage() {
  const data=await state(), list=document.querySelector('#list'), price=document.querySelector('#hourly');
  if(price) price.textContent=yuan(data.config.hourlyCents);
  if(list) list.innerHTML=cards(data);
  const demo=document.querySelector('.demo'); if(demo) demo.textContent='共享预约 · 演示，不会扣款 · 所有身份和订单均为示例';
  document.querySelectorAll('a[href*="#orders"]').forEach(a=>a.href='/style-companion/index.html?style=window3d#orders');
}
function bookingForm(person) {
  const date=new Date(Date.now()+172800000).toISOString().slice(0,10);
  return '<section class="panel"><h2>预约 '+esc(person.name)+'</h2><p>'+esc(person.bio)+'</p><form id="book-form" class="form-grid"><label>日期<input name="date" type="date" value="'+date+'" required></label><label>开始时间<select name="start">'+Array.from({length:11},(_,i)=>'<option value="'+(i+10)+'">'+(i+10)+':00</option>').join('')+'</select></label><label>时长<select name="hours"><option value="1">1 小时</option><option value="2">2 小时</option><option value="3">3 小时</option></select></label><label>公共商场<select name="mall"><option>正佳广场</option><option>太古汇</option><option>广州K11购物艺术中心</option><option>光明广场</option><option>荔湾广场</option></select></label><label>汇合点<select name="meet"><option>一楼服务台</option><option>一楼正门内侧</option><option>一楼主扶梯旁</option></select></label><label>手机号<input name="phone" inputmode="numeric" required></label><label>场合<select name="occasion"><option value="travel">旅行</option><option value="daily">日常</option><option value="commute">通勤</option><option value="date">约会</option></select></label><label>服务<select name="service"><option value="outfit">服装搭配</option><option value="shoes">鞋子</option></select></label><label>身高 cm<input name="height" type="number" min="120" max="220"></label><label class="full">补充说明<textarea name="note" maxlength="500"></textarea></label><label class="full"><input name="adult" type="checkbox" required>我已满 18 岁，同意只在公共商场见面</label><p id="feedback" class="field-error" role="alert"></p><button class="button" type="submit">演示下单（不会扣款）</button></form></section>';
}
async function detailPage(id) {
  const data=await state(), person=data.stylists.find(p=>p.id===decodeURIComponent(id));
  if(!person){shell('预约','<p class="empty">搭配师不存在或已停用。</p>');return;}
  shell('选择时间和需求',bookingForm(person));
  document.querySelector('#book-form').onsubmit=async e=>{
    e.preventDefault(); const f=e.currentTarget, b=Object.fromEntries(new FormData(f));
    try {
      const key=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');
      const result=await api('book',{...b,id:person.id,stylistId:person.id,city:'广州',start:Number(b.start),hours:Number(b.hours),adult:b.adult==='on',quote:Number(b.hours)*data.config.hourlyCents,key,
        brief:{occasion:b.occasion,services:[b.service],gender:'',age:'',height:b.height?Number(b.height):null,weight:null,size:'',styles:[],goals:[],avoid:'',budget:'',note:b.note||''}});
      keys.add(key); location.hash='confirmation/'+result.id;
    }catch(error){note(error.message);}
  };
}
async function confirmation(id) {
  const data=await state(), o=data.orders.find(x=>x.id===id);
  shell('预约单',o?'<article class="panel"><h1>预约单 '+esc(id.slice(0,8).toUpperCase())+'</h1><p>状态：'+esc(o.status)+'</p><p>金额：'+yuan(o.money.paid)+'（演示）</p><p>'+esc(o.date)+' '+o.start+':00–'+(o.start+o.hours)+':00 · '+esc(o.mall)+'</p><div class="actions"><button id="cancel" class="quiet">取消并退款</button><a class="button" href="#orders">看我的订单</a></div></article>':'<p class="empty">订单不存在。</p>');
  document.querySelector('#cancel')?.addEventListener('click',async()=>{try{await api('cancel',{id,key:keys.get()[0]});location.reload()}catch(e){note(e.message)}});
}
async function ordersPage() {
  const data=await state(), rows=data.orders.map(o=>'<article class="panel" data-id="'+esc(o.id)+'"><h2>'+esc(o.status)+' · '+esc(o.date)+'</h2><p>'+esc(o.mall)+' · '+o.start+':00–'+(o.start+o.hours)+':00 · '+yuan(o.money.paid)+'</p>'+ (o.sheet?'<p>形象卡片已交付</p>':'') + '<div class="actions">'+(o.status==='待接单'?'<button class="quiet" data-cancel>取消并退款</button>':'')+(o.status==='待确认'?'<button data-confirm>确认逛完了</button>':'')+(['已接单','服务中','待确认','已完成'].includes(o.status)?'<button class="quiet" data-complain>投诉</button>':'')+'</div></article>').join('');
  shell('我的订单',rows||'<p class="empty">还没有订单。</p>');
  document.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=async e=>{await api('cancel',{id:e.target.closest('[data-id]').dataset.id,key:keys.get()[0]});location.reload()});
  document.querySelectorAll('[data-confirm]').forEach(b=>b.onclick=async e=>{await api('confirm',{id:e.target.closest('[data-id]').dataset.id,key:keys.get()[0]});location.reload()});
  document.querySelectorAll('[data-complain]').forEach(b=>b.onclick=async e=>{const reason=prompt('投诉说明');if(reason){await api('complain',{id:e.target.closest('[data-id]').dataset.id,key:keys.get()[0],category:'其他服务问题',reason});location.reload()}});
}
async function accountPage() {
  shell('体验角色登录','<section class="panel"><form id="login" class="form-grid"><label>账号<input name="id" value="s1" required></label><label>口令<input name="pass" type="password" required></label><label>角色<select name="role"><option value="stylist">搭配师</option><option value="admin">管理员</option></select></label><button>登录</button><p id="feedback" role="alert"></p></form></section>');
  document.querySelector('#login').onsubmit=async e=>{e.preventDefault();const b=Object.fromEntries(new FormData(e.currentTarget));try{await api('login',b);role=b.role;account=b.id;sessionStorage.setItem('dabian-role',role);sessionStorage.setItem('dabian-account',account);location.hash=role==='admin'?'admin':'desk'}catch(error){note(error.message)}};
}
async function desk() {
  const data=await state(), rows=data.orders.map(o=>'<article class="panel" data-id="'+esc(o.id)+'"><h2>'+esc(o.status)+' · '+esc(o.date)+'</h2><p>'+esc(o.mall)+' · 客户资料在接单后可见</p><div class="actions">'+(o.status==='待接单'?'<button data-a="accept">接单</button><button data-a="reject">拒单并退款</button>':'')+(o.status==='已接单'?'<button data-a="checkin">到场签到</button>':'')+(o.status==='服务中'?'<button data-a="end">用示例卡片结束服务</button>':'')+'</div></article>').join('');
  shell('搭配师接单台',rows||'<p class="empty">暂无订单。</p>');
  document.querySelectorAll('[data-a]').forEach(b=>b.onclick=async e=>{const id=e.target.closest('[data-id]').dataset.id,a=e.target.dataset.a;try{const body={role:'stylist',account,id};if(a==='end')body.sheet=exampleSheet(data.orders.find(o=>o.id===id).brief);await api(a,body);location.reload()}catch(error){note(error.message)}});
}
async function admin() { const data=await state(); shell('管理员概览','<section class="panel"><h1>'+data.orders.length+' 张订单</h1><p>待处理投诉 '+data.orders.filter(o=>o.status==='投诉处理中').length+' 件。</p></section>'+data.orders.map(o=>'<article class="panel"><h2>'+esc(o.status)+' · '+esc(o.date)+'</h2><p>'+esc(o.mall)+' · '+yuan(o.money.paid)+' · 退款 '+yuan(o.refund)+'</p></article>').join('')); }
async function render() {
  if(!root) return windowPage();
  const h=location.hash.slice(1)||'home';
  if(h==='account') return accountPage();
  if(h==='orders') return ordersPage();
  if(h==='desk') return desk();
  if(h==='admin') return admin();
  if(h.startsWith('confirmation/')) return confirmation(h.split('/')[1]);
  if(h.startsWith('detail/')) return detailPage(h.slice(7));
  const data=await state(); shell('广州陪逛搭配师','<section class="panel"><h1>找一位搭配师</h1><p>共享预约已开启。演示不会扣款。</p><div class="grid">'+cards(data)+'</div></section>');
}
addEventListener('hashchange',()=>render().catch(e=>note(e.message)));
render().catch(e=>note(e.message));
