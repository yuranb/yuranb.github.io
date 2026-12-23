import test from 'node:test';
import assert from 'node:assert/strict';
import { validateBrief, validateSheet, visibleBrief, exampleSheet, renderSheet } from './brief.mjs';
import { freshState, loadStateInfo } from './store.mjs';
import { mergeStates } from './sync.mjs';
import { transition } from './rules.mjs';
const brief=()=>({occasion:'travel',services:['outfit'],gender:'女',age:'18–24 岁',height:162,weight:50.5,size:'M',styles:['简约'],goals:[],avoid:'',budget:'先逛再说',note:''});
test('structured brief rejects unknown, invalid, excessive and unmoderated values',()=>{
 assert.equal(validateBrief(brief()).height,162);
 for(const patch of [{services:[]},{height:119},{height:162.1},{weight:50.55},{styles:['简约','休闲','优雅','甜美']},{gender:'bad'},{occasion:'other'},{note:'https://example.com'},{extra:'x'}]) assert.throws(()=>validateBrief({...brief(),...patch}));
});
test('private profile is restricted by role and order state',()=>{for(const status of ['待接单','已接单','服务中','待确认','已完成','已取消','已拒单','投诉处理中']){const o={brief:brief(),status};assert.equal(visibleBrief(o,'customer').height,162);assert.equal(visibleBrief(o,'admin').height,undefined);assert.equal(visibleBrief(o,'stylist').height,['待接单','已取消','已拒单'].includes(status)?undefined:162);}});
test('selected services require sheet entries and block ending, legacy is exempt',()=>{const o={createdAt:0,status:'服务中',checkedInAt:1,brief:brief()};assert.throws(()=>transition(o,'end','stylist',2),/整体分析.*服装搭配/);o.sheet=exampleSheet(o.brief);assert.equal(transition(o,'end','stylist',2).status,'待确认');assert.throws(()=>validateSheet({analysis:'x'.repeat(201)},o.brief));assert.throws(()=>validateSheet({analysis:'https://example.com'},o.brief));delete o.brief;assert.equal(transition(o,'end','stylist',2).status,'待确认');assert.equal(renderSheet({...o,endedAt:null},'customer'),'');});
test('seed refresh retains moderation status and merges without artificial conflicts',()=>{const s=freshState();s.stylists[0].bio='旧简介';s.stylists[0].status='suspended';s.stylists[0].suspensionReason='测试暂停';const loaded=loadStateInfo(JSON.stringify(s));assert.equal(loaded.recovered,false);assert.equal(loaded.state.stylists[0].status,'suspended');assert.notEqual(loaded.state.stylists[0].bio,'旧简介');assert.doesNotThrow(()=>mergeStates(s,loaded.state,loaded.state));});

test('state validates persisted brief and sheet without changing storage version',()=>{const s=freshState();assert.equal(s.version,3);const base={id:'test',stylistId:'s1',date:'2026-12-26',city:'广州',mall:'正佳广场',note:'',start:10,hours:1,status:'待接单',createdAt:0,checkedInAt:null,endedAt:null,completedAt:null,money:{paid:20000,stylist:5000,platform:15000},refund:0,settlement:{refund:0,stylist:5000,platform:15000},reviews:{},complaints:[],adjudication:null,timeout:null};s.orders=[base];assert.equal(loadStateInfo(JSON.stringify(s)).recovered,false);base.brief=brief();base.sheet=exampleSheet(base.brief);assert.equal(loadStateInfo(JSON.stringify(s)).recovered,false);base.brief.height=230;assert.equal(loadStateInfo(JSON.stringify(s)).recovered,true);});
