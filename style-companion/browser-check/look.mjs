// node look.mjs OUTDIR WxH url... : scroll page, report errors/overflow/broken images, full screenshot
import {spawn} from 'child_process';import {createServer} from 'net';import fs from 'fs';
const [,,OUT,WH,...urls]=process.argv,[W,H]=WH.split('x').map(Number),PORT=await new Promise(r=>{const v=createServer().listen(0,'127.0.0.1',()=>{const n=v.address().port;v.close(()=>r(n))})});fs.mkdirSync(OUT,{recursive:true});
const prof=fs.mkdtempSync('/tmp/kfg-prof-');const chrome=process.env.CHROME_BIN || process.env.CHROME_PATH || 'google-chrome';
const ch=spawn(chrome,['--headless=new','--remote-debugging-port='+PORT,'--user-data-dir='+prof,'--no-first-run','--use-angle=metal','--hide-scrollbars','about:blank'],{stdio:'ignore'});
ch.on('error', error => { console.error(`Unable to start Chrome: ${error.message}`); process.exitCode = 2; });
const sl=t=>new Promise(r=>setTimeout(r,t));let l;for(let i=0;i<40;i++){try{l=await(await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();if(l.length)break}catch{}await sl(250)}
if(!l?.length){console.error('Chrome did not expose a debugging page');ch.kill();fs.rmSync(prof,{recursive:true,force:true});process.exit(2)}
const ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const w=new Map();let errs=[];
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){w.get(d.id)(d);w.delete(d.id)}else if(d.method==='Runtime.exceptionThrown')errs.push('EXC '+d.params.exceptionDetails.exception?.description?.slice(0,200));else if(d.method==='Network.responseReceived'){const r=d.params.response;if(r.status>=400)errs.push(r.status+' '+r.url);if(!r.url.startsWith('data:')&&!r.url.startsWith('blob:')&&new URL(r.url).origin!==new URL(cur).origin)errs.push('EXT '+r.url)}};
const s=(method,params={})=>new Promise(r=>{const i=++id;w.set(i,r);ws.send(JSON.stringify({id:i,method,params}))});
const ev=async e=>(await s('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true})).result.result?.value;let cur=urls[0];
for(const x of ['Runtime','Page','Network'])await s(x+'.enable');await s('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:1,mobile:W<700});
for(cur of urls){errs=[];await s('Page.navigate',{url:cur});await sl(2500);
const r=await ev(`(async()=>{const S=t=>new Promise(r=>setTimeout(r,t));for(let y=0;y<document.documentElement.scrollHeight;y+=innerHeight*.8){scrollTo(0,y);await S(120)}await S(500);const b=[...document.images].filter(i=>!i.hidden&&i.currentSrc&&!i.naturalWidth).map(i=>i.src);scrollTo(0,0);await S(300);return JSON.stringify({title:document.title,overflow:document.documentElement.scrollWidth-innerWidth,broken:b,h:document.documentElement.scrollHeight})})()`);
const n=new URL(cur).pathname.split('/').filter(x=>x&&x!=='index.html').pop()+'-'+W;const h=Math.min(JSON.parse(r).h,9000);
const p=await s('Page.captureScreenshot',{format:'jpeg',quality:80,captureBeyondViewport:true,clip:{x:0,y:0,width:W,height:h,scale:1}});fs.writeFileSync(`${OUT}/${n}.jpg`,Buffer.from(p.result.data,'base64'));console.log(n,r,'errors:',errs)}
ws.close();ch.kill();await sl(400);try{fs.rmSync(prof,{recursive:true,force:true,maxRetries:3,retryDelay:100})}catch{}
