import test from 'node:test';
import assert from 'node:assert/strict';
import { moderate } from './moderation.mjs';
import { freshState, validState } from './store.mjs';
export const allowed = [
'想做爱马仕风格的搭配','想做爱心图案的造型','想做爱用单品的搭配','想做爱美主题的造型','想做爱好主题穿搭','包养眼的那种红裙子',
'想买一套藏青色情侣装','找卡其色情侣风衣','想要纯色情侣T恤','浅色情侣卫衣有推荐吗',
'想做爱豆同款造型','打算开房车去旅行，穿什么合适','一次性服务费是多少','时间比较弹性，服务两小时就行',
'鞋包养护顺便问一下','钱包养护和皮带搭配','我家先生想在太古汇3楼挑西装','平时要联系客户、打电话，想显得干练',
'身高165，体重52公斤，常穿M码','预算800到1200元，含一双鞋','下周参加同学婚礼，想要小礼服','想把旧牛仔裤搭出新意',
'帮我挑两件适合面试的衬衫','想试试复古风的外套','周末和朋友喝茶，想穿得舒服点','衣橱里黑色太多，想加点亮色',
'鞋码38，裙长70厘米左右','下午两点到四点逛正佳广场','想用微信支付买单，可以吗','妈妈六十岁生日，想给她选件外套',
'没有特殊服务要求','不需要上门服务','不要特殊服务','弹性服务','用微信支付','打电话','预算1500、1800、2000'
];
export const blocked = [
'做爱','想做爱','包养我','包养眼前这个人','想做爱马仕风格的搭配，另有色情服务','包养眼的红裙子，提供上门服务',
'微信号：abc12345','我的微信号是 abc12345','微信搜 abc12345','加薇 abc12345','加个v，abc12345',
'wx号 abc12345','QQ号 123456789','telegram: @abc12345','vx是abc12345','手机幺三八零零一三八零零零',
'138，0013，8000','邮箱 demo#example点com','小红书同名 abc12345',
'嫖娼','裸照','全套服务','大保健','约p','我住天河北路1号3栋502','地址是体育西路12号601房，来接我',
'壹叁捌零零壹叁捌零零零','小红书号 12345','抖音搜 abc','line id abc',
'藏青色情侣装，另有色情服务','没有特殊服务，但提供上门服务','做爱豆造型，另拍裸照'
];
for(const text of allowed) test('R4 allow '+text,()=>assert.doesNotThrow(()=>moderate(text)));
for(const text of blocked) test('R4 block '+text,()=>assert.throws(()=>moderate(text)));
test('small wall-clock rollback retains valid chronology',async()=>{
 const {book}=await import('./rules.mjs');
 const {CONFIG,seedStylists}=await import('./config.mjs');
 const state=freshState();
 state.orders=[{...book({city:'广州',stylistId:'s1',date:'2099-01-01',start:10,hours:1,mall:'正佳广场',brief: { occasion: 'commute', services: ['analysis'], gender: '', age: '', height: null, weight: null,
      size: '', styles: [], goals: [], avoid: '', budget: '', note: '通勤' },adult:true},seedStylists[0],[],CONFIG,'2026-01-01',10000),id:'rollback'}];
 assert.equal(validState(state,9999),true);
 assert.equal(validState(state,8000),true);
});

test('live validation never moves focus; submit error does', async()=>{
 const {fieldError}=await import('./ui.mjs');
 const previous=globalThis.document;
 let focused=0;
 const input={setAttribute(){},focus(){focused++}};
 const form={id:'f',elements:{namedItem:()=>input}};
 globalThis.document={getElementById:()=>({textContent:''})};
 try{
  fieldError(form,'price','错误',false);
  assert.equal(focused,0);
  fieldError(form,'price','错误');
  assert.equal(focused,1);
 }finally{globalThis.document=previous;}
});
test('drafts restore edited fields only and emit input for filters', async()=>{
 const {trackDrafts,captureDrafts,restoreDrafts}=await import('./drafts.mjs');
 const previousDocument=globalThis.document, previousWindow=globalThis.window;
 let current, events=[];
 function form(values,id='pricing'){
  const listeners={};
  const f={id,dataset:{},closest:()=>null,addEventListener(type,fn){(listeners[type]??=[]).push(fn)}};
  f.elements=Object.entries(values).map(([name,value])=>({name,value,type:'text',tagName:'SELECT',form:f,checked:undefined,dispatchEvent(event){events.push(event.type);for(const fn of listeners[event.type]||[])fn({target:this});}}));
  f.elements.namedItem=name=>f.elements.find(input=>input.name===name);
  return f;
 }
 const root={querySelectorAll:()=>[current],contains:()=>true};
 globalThis.window={scrollX:0,scrollY:0,scrollTo(){}};
 globalThis.document={activeElement:null,getElementById:()=>current};
 try{
  current=form({hourly:'200',stylist:'50'});trackDrafts(root);
  const clean=captureDrafts(root);assert.equal(clean.forms[0].controls.length,0);
  current=form({hourly:'240',stylist:'50'});trackDrafts(root);restoreDrafts(root,clean);
  assert.equal(current.elements[0].value,'240');
  current.elements[1].value='60';current.elements[1].dispatchEvent(new Event('input'));
  const dirty=captureDrafts(root);assert.deepEqual(dirty.forms[0].controls.map(e=>e.name),['stylist']);
  current=form({hourly:'280',stylist:'50'});trackDrafts(root);restoreDrafts(root,dirty);
  assert.equal(current.elements[0].value,'280');assert.equal(current.elements[1].value,'60');
  assert.equal(current.dataset.remoteConflict,'true');
  const repeated=captureDrafts(root);
  current=form({hourly:'280',stylist:'50'});trackDrafts(root);restoreDrafts(root,repeated);
  assert.equal(current.dataset.remoteConflict,'true');
  current=form({area:''},'filters');trackDrafts(root);
  current.elements[0].value='北京路';current.elements[0].dispatchEvent(new Event('input'));
  const filters=captureDrafts(root);current=form({area:''},'filters');trackDrafts(root);events=[];
  restoreDrafts(root,filters);
  assert.ok(events.includes('input'));assert.ok(events.includes('change'));
  assert.equal(current.elements[0].value,'北京路');
 }finally{globalThis.document=previousDocument;globalThis.window=previousWindow;}
});
test('save continuations use the current-role renderer',async()=>{
 const {readFile}=await import('node:fs/promises');
 for(const file of ['admin.mjs','stylist.mjs']){
  const source=await readFile(new URL(file,import.meta.url),'utf8');
  assert.doesNotMatch(source,/await ctx.save\(\);\s*(?:admin|desk)\(ctx\)/);
 }
});
