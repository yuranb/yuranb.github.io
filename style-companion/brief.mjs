import { OCCASIONS, SERVICES, GENDERS, AGE_RANGES, STYLES, GOALS, GOODS_BUDGETS, PLAN_SHEET_FIELDS } from './service-content.mjs';
import { moderate } from './moderation.mjs';
import { esc } from './ui.mjs';
const fail = message => { throw new Error(message); };
const text = (v, max = 500) => { if (typeof v !== 'string' || v.length > max) fail('资料文字过长或格式错误'); return moderate(v); };
export function validateBrief(b) {
 if (!b || Array.isArray(b) || typeof b !== 'object') fail('资料格式错误');
 const keys=['occasion','services','gender','age','height','weight','size','styles','goals','avoid','budget','note'];
 if(Object.keys(b).some(k=>!keys.includes(k)) || keys.some(k=>!(k in b))) fail('资料字段错误');
 if(!OCCASIONS.some(x=>x.id===b.occasion)) fail('请选择场合');
 for(const [k, values, min, max] of [['services',SERVICES.map(x=>x.id),1,6],['styles',STYLES,0,3],['goals',GOALS,0,GOALS.length]]) {
 if(!Array.isArray(b[k]) || b[k].length<min || b[k].length>max || new Set(b[k]).size!==b[k].length || b[k].some(v=>!values.includes(v))) fail('请检查服务、风格（最多三个）或效果'); }
 for(const [k,values] of [['gender',GENDERS],['age',AGE_RANGES],['budget',GOODS_BUDGETS]]) if(b[k]!==''&&!values.includes(b[k])) fail('资料选项错误');
 if(b.height!==null && (!Number.isInteger(b.height)||b.height<120||b.height>220)) fail('身高须为120–220整数');
 if(b.weight!==null && (!Number.isFinite(b.weight)||b.weight<30||b.weight>200||Math.abs(b.weight*10-Math.round(b.weight*10))>1e-8)) fail('体重须为30–200，最多一位小数');
 for(const k of ['size','avoid','note']) if(text(b[k])!==b[k]) fail('资料包含不合适文字');
 if(b.occasion==='other'&&!b.note.trim()) fail('其他场合请填写补充说明');
 return b;
}
export function readBrief(form) {
 const d=new FormData(form), b={};
 for(const k of ['occasion','gender','age','size','avoid','budget','note']) b[k]=String(d.get(k)||'').trim();
 for(const k of ['services','styles','goals']) b[k]=d.getAll(k);
 for(const k of ['height','weight']) b[k]=d.get(k)?Number(d.get(k)):null;
 return validateBrief(b);
}
export function validateSheet(sheet, brief, complete=false) {
 if(!sheet || typeof sheet!=='object'||Array.isArray(sheet)||Object.keys(sheet).some(k=>!PLAN_SHEET_FIELDS.some(f=>f.id===k))) fail('建议单格式错误');
 const missing=[];
 for(const f of PLAN_SHEET_FIELDS) { const v=sheet[f.id]??''; if(text(v,200)!==v) fail('建议单包含不合适文字'); if(complete&&!f.optional&&(!f.service||brief.services.includes(f.service))&&!v.trim()) missing.push(f.label); }
 if(missing.length) fail('请填写建议单：'+missing.join('、'));
 return sheet;
}
export function exampleSheet(brief) { return Object.fromEntries(PLAN_SHEET_FIELDS.map(f=>[f.id, (!f.service||brief.services.includes(f.service)) ? f.placeholder + '（演示参考，见面后按实际情况确认。）' : ''])); }
export function visibleBrief(order, role) {
 if(!order.brief) return null;
 const b=structuredClone(order.brief);
 if(role!=='customer' && !(role==='stylist'&&!['待接单','已取消','已拒单'].includes(order.status))) for(const k of ['height','weight','age','gender','size']) delete b[k];
 return b;
}
export function renderBrief(order,role) {
 const b=visibleBrief(order,role); if(!b)return '';
 const labels={occasion:'场合',services:'服务',gender:'性别',age:'年龄段',height:'身高 cm',weight:'体重 kg',size:'尺码',styles:'风格',goals:'效果',avoid:'不想要的',budget:'商品预算',note:'补充说明'};
 const label=v=>OCCASIONS.find(x=>x.id===v)?.label||SERVICES.find(x=>x.id===v)?.label||v;
 return '<dl class="brief-summary">'+Object.entries(b).filter(([,v])=>v!==null&&v!==''&&(!Array.isArray(v)||v.length)).map(([k,v])=>'<div class="'+(['height','weight','age','gender','size'].includes(k)?'brief-private':'')+'"><dt>'+labels[k]+'</dt><dd>'+esc(Array.isArray(v)?v.map(label).join('、'):label(v))+'</dd></div>').join('')+'</dl>'+(role==='admin'?'<p>身材资料不向管理员显示</p>':'');
}
export function renderSheet(order,role) {
 if(!order.sheet || role==='admin'||(role==='customer'&&order.endedAt===null)) return '';
 return '<section class="image-sheet"><h3>形象建议单</h3>'+PLAN_SHEET_FIELDS.filter(f=>order.sheet[f.id]).map(f=>'<div class="image-sheet-row"><h4>'+esc(f.label)+'</h4><p>'+esc(order.sheet[f.id])+'</p></div>').join('')+'</section>';
}
