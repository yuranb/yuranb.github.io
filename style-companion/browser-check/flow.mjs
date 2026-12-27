import {spawn} from 'child_process';import fs from 'fs';
const [,,U,OUT,PORT='9342']=process.argv;fs.mkdirSync(OUT,{recursive:true});
const prof=fs.mkdtempSync('/tmp/kfg-prof-');
const chrome=process.env.CHROME_BIN || process.env.CHROME_PATH || 'google-chrome';
const ch=spawn(chrome,['--headless=new','--remote-debugging-port='+PORT,'--user-data-dir='+prof,'--no-first-run','--use-angle=metal','--hide-scrollbars','about:blank'],{stdio:'ignore'});
ch.on('error', error => { console.error(`Unable to start Chrome: ${error.message}`); process.exitCode = 2; });
const sl=t=>new Promise(r=>setTimeout(r,t));let l;
for(let i=0;i<40;i++){try{l=await(await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();if(l.length)break}catch{}await sl(250)}
if(!l?.length){console.error('Chrome did not expose a debugging page');ch.kill();fs.rmSync(prof,{recursive:true,force:true});process.exit(2)}
const ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const w=new Map(),errs=[],ext=new Set(),bad=[];
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){w.get(d.id)(d);w.delete(d.id)}
 else if(d.method==='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description);
 else if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')errs.push('console.error');
 else if(d.method==='Page.javascriptDialogOpening')s('Page.handleJavaScriptDialog',{accept:true});
 else if(d.method==='Network.responseReceived'){const r=d.params.response;if(r.status>=400)bad.push(r.status+' '+r.url);if(!r.url.startsWith(new URL(U).origin)&&!r.url.startsWith('data:'))ext.add(r.url)}};
const s=(method,params={})=>new Promise(r=>{const i=++id;w.set(i,r);ws.send(JSON.stringify({id:i,method,params}))});
const ev=async e=>{const r=await s('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});return r.result.exceptionDetails?'EXC '+(r.result.exceptionDetails.exception?.description||''):r.result.result.value};
for(const x of ['Runtime','Page','Network'])await s(x+'.enable');
const vp=(W,H,m)=>s('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:1,mobile:m});
const shot=async n=>{const r=await s('Page.captureScreenshot',{format:'png'});fs.writeFileSync(OUT+'/'+n,Buffer.from(r.result.data,'base64'))};
const log=(k,v)=>console.log(k.padEnd(16),v);
const over=`document.documentElement.scrollWidth-innerWidth`;

const go=async path=>{await s('Page.navigate',{url:U+path});await sl(550);await ev("document.fonts.ready.then(()=>1)")};
await s('Emulation.setEmulatedMedia',{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
const sizes=[[390,844],[768,1024],[1440,900]].filter(x=>!process.argv[6]||x[0]===+process.argv[6]);
const $=async expr=>{const r=await ev(expr); if(typeof r==='string'&&r.startsWith('EXC '))throw Error(r+' '+expr);return r};
try{

const check=async (expr,msg)=>{if(!await $(expr)) throw Error(msg+' '+JSON.stringify(await ev('[location.href,document.body.innerText.slice(-850)]')))};
const click=async sel=>{await $('document.querySelector('+JSON.stringify(sel)+').click()');await sl(135)};
const role=async r=>{await $('(()=>{ const d=document.querySelector("#role");d.value="'+r+'";d.dispatchEvent(new Event("change",{bubbles:true}))})()');await sl(170)};
const screenshot=async (name,target)=>{if(target) await $('document.querySelector("'+target+'").scrollIntoView({behavior:"instant",block:"start"})');await sl(150);await shot(name+'.png')};
const ensure=async (slug,stage)=>{
const t0=Date.now();while(Date.now()-t0<8000&&await ev("document.body?.dataset.view")!==stage)await sl(40);if(Date.now()-t0>100)log("waited",stage+" "+(Date.now()-t0)+"ms");
const data=await $('({view:document.body.dataset.view,skin:document.documentElement.dataset.skin,width:document.documentElement.scrollWidth-innerWidth,script:performance.getEntriesByType("resource").filter(e=>/(silk|home|hero)\\.mjs/.test(e.name)).map(e=>e.name),small:[...document.querySelectorAll("a,button,select,summary,.choice-chip,.slot-option,.plan-card")].filter(e=>e.offsetWidth&&e.offsetHeight&&(e.offsetWidth<44||e.offsetHeight<44)).map(e=>e.innerText+"="+e.offsetWidth+"/"+e.offsetHeight).slice(0,8)})');
if(data.view!==stage||data.skin!==slug||data.width||data.script.length||data.small.length)log("ISSUE",data);
await check('document.body.dataset.view==="'+stage+'" && !document.documentElement.hidden',slug+' '+stage);
}
for (const [slug,anchor] of [['magazine','#who'],['minimal','#who'],['window3d','#stylists']].filter(x=>!process.argv[5]||x[0]===process.argv[5])) {
const home='styles/'+slug+'/index.html', entry='index.html?style='+slug;
for (const [width,height] of sizes) {
const n=slug+'-'+width;
log('starting',n);
await vp(width,height,width<820);
await go(home+anchor);
await check('!!document.querySelector(location.hash)','anchor');
const link=await $('import("../../handoff.mjs").then(m=>{m.saveHandoff({occasion:"travel",gender:"女",height:"165",weight:"50.5",age:"25–34 岁",styles:["优雅","简约"],goals:["好打理"],budget:"300–800 元",note:"去看雪",hours:3,services:["outfit","analysis","hair","shoes"]}); return m.bookingUrl("'+slug+'","s1")})');
await $('location.href="'+link+'"');await sl(490);
await ensure(slug,'detail');
await check('document.querySelector("#brand").getAttribute("href")==="'+home+'" && document.querySelector("#nav a").getAttribute("href")==="'+home+anchor+'" && document.querySelector(".back-link").getAttribute("href")==="'+home+anchor+'"','link');
await check('(()=>{let f=document.querySelector("#booking"),d=new FormData(f);return !!d.get("date")&&!d.get("mall")&&!d.get("start")&&d.get("hours")==="3"&&d.getAll("services").length===4&&d.get("occasion")==="travel"&&d.get("height")==="165"&&d.get("weight")==="50.5"&&d.get("gender")==="女"&&d.get("note")==="去看雪"&&d.getAll("styles").length===2&&d.get("age")==="25–34 岁"&&d.get("budget")==="300–800 元"&&d.get("goals")==="好打理"})()','prefill');
await screenshot(n+'-detail');
await screenshot(n+'-plans','.booking-panel');
await $('(()=>{let f=document.querySelector("#booking");f.elements.height.value="172";f.elements.height.dispatchEvent(new Event("input",{bubbles:true}));f.elements.gender.value="";f.elements.gender.dispatchEvent(new Event("change",{bubbles:true}));})()');
await s('Page.reload');await sl(420);
await check('document.querySelector("[name=height]").value==="172" && !document.querySelector("[name=gender]").value','reload');
await $('(()=>{let f=document.querySelector("#booking");f.elements.date.value=new Date(Date.now() + 3*864e5).toISOString().slice(0,10);f.elements.date.dispatchEvent(new Event("change",{bubbles:true}));f.elements.mall.selectedIndex=1;f.elements.mall.dispatchEvent(new Event("change",{bubbles:true}));})()');
await click('[name=start]:enabled');
await click('[name=adult]');
await screenshot(n+'-pay','.profile-form');
await click('#pay');await sl(170);
await ensure(slug,'confirmation');
await check('!sessionStorage.getItem("style-companion-plan")&&!sessionStorage.getItem("style-companion-handoff")&&document.querySelector(".invitation-card .button.quiet").getAttribute("href")==="'+home+'"','paid');
await screenshot(n+'-invite','.invitation-card');
await click('.invitation-card .button');await ensure(slug,'orders');
await role('stylist');await ensure(slug,'desk');
await click('[data-action=accept]');await click('[data-arrive]');await $('window.confirm=()=>true');await click('[data-action=checkin]');await click('[data-example]');await ensure(slug,'desk');await click('[data-action=end]');
await role('admin');await ensure(slug,'admin');
await role('customer');await sl(430);
await check('location.pathname.endsWith("/'+home+'")','customer');
await go(entry+'#orders');await ensure(slug,'orders');
await screenshot(n+'-order');
await screenshot(n+'-card','.outfit-card');
await click('.outfit-tabs label:last-child');await check('document.querySelector(".outfit-tabs label:last-child input").checked','tabs');
await click('#reset');await sl(310);
await check('location.pathname.endsWith("/'+home+'")&&JSON.parse(localStorage.getItem("style-companion-v3")).orders.length===0','reset');
}
}
}finally{console.log({errs,bad,ext});ws.close();ch.kill();try{fs.rmSync(prof,{recursive:true,force:true,maxRetries:3,retryDelay:100})}catch{}}
