// 首屏：一面灰墙、一件白衬衫，满洲窗的光穿过来落在衣服上。原生 WebGL，不用任何库。
import { drawWindow, GLASS, mix } from './glass.mjs';

const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;
uniform vec2 R,C,sun;uniform float S,T,K;uniform vec3 avg;uniform sampler2D win,shirt;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec4 sh(vec2 p){vec2 u=vec2(p.x/.8+.5,.5-p.y);if(u.x<.004||u.y<.004||u.x>.996||u.y>.996)return vec4(.5,.5,1.,0.);vec2 a=u*.5;return vec4(texture2D(shirt,a).r,texture2D(shirt,a+vec2(.5,0.)).r,texture2D(shirt,a+vec2(0.,.5)).r,texture2D(shirt,a+vec2(.5,.5)).r);}
float mk(vec2 p){vec2 u=vec2(p.x/.8+.5,.5-p.y);if(u.x<.004||u.y<.004||u.x>.996||u.y>.996)return 0.;return texture2D(shirt,u*.5+.5).r;}
vec3 lightAt(vec2 p,float blur){
  vec2 q=p-sun;q=vec2(q.x*.70-q.y*.06,-(q.y+q.x*.36)*.72)/K;
  q+=(vec2(ns(p*7.+3.),ns(p*7.+11.))-.5)*.010;
  vec3 s=vec3(0.);float a=h1(gl_FragCoord.xy)*1.6;
  for(int i=0;i<8;i++){float f=float(i);vec2 o=vec2(cos(a+f*2.4),sin(a+f*2.4))*sqrt((f+.5)/8.)*blur;vec2 u=(q+o+.5)*2.;if(u.x>0.&&u.y>0.&&u.x<2.&&u.y<2.){vec2 b=fract(u);vec2 m=step(vec2(.5),abs(b-.5)*1.03);vec3 c=texture2D(win,b,-.6).rgb*(1.-max(m.x,m.y));s+=c*c*c*.35+c*c*.65;}}
  return s*.125*(.86+.28*ns(q*22.));}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
void main(){
  vec2 p=(gl_FragCoord.xy-C)/S;float px=1./S;
  float an=sin(T*.42)*.010;vec2 hk=vec2(0.,.52),z=p-hk;z=mat2(cos(an),-sin(an),sin(an),cos(an))*z+hk;
  vec3 L=normalize(vec3(-.55,.52,.66));
  float n=ns(p*3.1)*.5+ns(p*9.)*.3+ns(p*31.)*.2,g=ns(p*140.);
  vec2 e=vec2(.004,0.);float bx=ns((p+e)*26.)-ns((p-e)*26.),by=ns((p+e.yx)*26.)-ns((p-e.yx)*26.);
  vec3 wall=vec3(.62,.655,.61)*(.88+.18*n+.05*g);
  float far=clamp(-p.y*.5+.5,0.,1.);
  vec3 lt=lightAt(p,.0035+.0045*far);
  float sd=0.,cs=0.;vec2 off=vec2(.055,-.062);
  float ja=h1(gl_FragCoord.yx)*2.4;for(int i=0;i<12;i++){float f=float(i)*2.4+ja;vec2 o=vec2(cos(f),sin(f))*sqrt((float(i)+.5)/12.);sd+=mk(z-off+o*.013);cs+=mk(z-off*.42+o*.04);}
  sd/=12.;cs/=12.;
  float hookS=seg(p-off*.5,vec2(0.,.43),vec2(0.,.515));sd=max(sd,.7*smoothstep(.010,.002,hookS));
  vec3 amb=vec3(.024,.040,.037)*(1.-.35*far)+avg*.030;
  float ndl=.70+.55*(bx*L.x+by*L.y);
  vec3 col=wall*(amb*(1.-.55*cs)+lt*ndl*1.6*(1.-sd));
  // 衣架钩与墙钉
  vec2 hc=vec2(.018,.505);float arc=abs(length(z-hc)-.018);if(z.y<hc.y&&z.x>hc.x-.004)arc=1.;
  float hook=min(arc,seg(z,vec2(0.,.42),vec2(0.,.505)))-.0028,aa=1.2*px;
  vec3 brass=vec3(.75,.56,.28);
  col=mix(col,brass*(amb*2.+lt*1.3+.02),smoothstep(aa,-aa,hook));
  float peg=length(p-vec2(.018,.521))-.0095;col=mix(col,brass*(amb*2.5+lightAt(p,.01)*1.8*(1.+.5*clamp((p.y-.521)/.01,-1.,1.))),smoothstep(aa,-aa,peg));
  vec4 t=sh(z);
  if(t.a>.01){
    vec3 N=vec3(t.r*2.-1.,t.g*2.-1.,0.);N.z=sqrt(max(.03,1.-dot(N.xy,N.xy)));
    vec3 l2=lightAt(p+N.xy*.034+vec2(.012,-.014),.003+.004*far);
    float d=max(0.,dot(N,L)),ao=t.b,weave=.985+.03*h1(floor(gl_FragCoord.xy*.5));
    vec3 c=vec3(.93,.925,.89)*weave*(amb*2.6*(.25+.75*ao)*(.75+.35*N.y+.2*N.z)+l2*(pow(d,1.7)*(.25+.75*ao)*3.15+.07*ao)+dot(l2,vec3(.33))*.07);
    col=mix(col,c,smoothstep(.15,.85,t.a));
  }
  vec2 v=gl_FragCoord.xy/R;col*=1.-.30*pow(length(v-vec2(.55,.52))*1.25,2.2);
  col=1.-exp(-col*1.32);col=pow(col,vec3(.4545));col+=(h1(gl_FragCoord.xy+fract(T))-.5)*.014;
  gl_FragColor=vec4(col,1.);}`;

export function startHero(canvas, { still = false, onFail }) {
  // 四档：0 正常；1、2 降像素和帧率；3 只在换场合时画。只有软件渲染的设备直接从第 3 档开始
  const TIERS = [[1, 30], [.75, 40], [.55, 60], [.55, 60]], opt = { antialias: false, alpha: false, powerPreference: 'low-power' };
  let tier = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4 ? 1 : 0, sum = 0, count = -4, clock = 6;
  const every = () => Math.max(TIERS[tier][1], innerWidth < 700 ? 40 : 0); // 手机每秒约 20 次，光走得慢，看不出差别
  let gl = canvas.getContext('webgl', { ...opt, failIfMajorPerformanceCaveat: true });
  if (!gl) { gl = canvas.getContext('webgl', opt); tier = 3; }
  if (!gl) { onFail(); return null; }
  const info = gl.getExtension('WEBGL_debug_renderer_info'); if (/swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) tier = 3;
  let U, tex, dead = false, ready = false, raf = 0, seen = true, last = 0, scroll = 0;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 }, pat = document.createElement('canvas'); pat.width = pat.height = 512; const pg = pat.getContext('2d');
  let from = GLASS.daily, to = GLASS.daily, now = GLASS.daily, t0 = -1e9;
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  function texture(unit) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  try {
    const pr = gl.createProgram(); gl.attachShader(pr, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link'); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = Object.fromEntries(['R', 'C', 'S', 'T', 'K', 'sun', 'avg', 'win', 'shirt'].map(k => [k, gl.getUniformLocation(pr, k)])); tex = [texture(0), texture(1)]; gl.uniform1i(U.win, 0); gl.uniform1i(U.shirt, 1);
  } catch { onFail(); return null; }
  const upload = () => {
    drawWindow(pg, 512, now); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[0]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pat); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const s = [0, 0, 0]; for (const c of now) for (let k = 0; k < 3; k++) s[k] += (parseInt(c.slice(1 + k * 2, 3 + k * 2), 16) / 255) ** 2 / 8; gl.uniform3f(U.avg, ...s);
  };
  const size = () => { const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 1.5) * TIERS[tier][0], w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } gl.viewport(0, 0, w, h); return [w, h]; };
  function draw(ms) {
    const k = still ? 1 : Math.min(1, (ms - t0) / 900); if (now !== to) { const e = k * k * (3 - 2 * k); now = k >= 1 ? to : from.map((c, i) => mix(c, to[i], e)); upload(); }
    const [w, h] = size(), wide = w / h > 1, s = wide ? Math.min(h * 1.06, w * .74) : Math.min(h * .70, w * 1.30), t = still ? 6 : tier === 3 ? clock : clock = ms / 1000;
    ptr.x += (ptr.tx - ptr.x) * .06; ptr.y += (ptr.ty - ptr.y) * .06;
    gl.uniform2f(U.R, w, h); gl.uniform2f(U.C, wide ? w * .705 : w * .53, wide ? h * .455 : h * .655); gl.uniform1f(U.S, s); gl.uniform1f(U.T, t); gl.uniform1f(U.K, wide ? 1.02 : 1.0);
    gl.uniform2f(U.sun, (wide ? .10 : .06) + Math.sin(t * .13) * .035 + ptr.x * .10 + scroll * .10, .0 + Math.cos(t * .10) * .02 - ptr.y * .06 - scroll * .22);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const step = n => { tier = n; sum = 0; count = -4; canvas.dataset.tier = tier; };
  const loop = ms => {
    raf = 0; if (dead || !ready) return; const gap = ms - last;
    if (gap > every()) { last = ms; draw(ms); if (!still && tier < 3 && gap < 600 && ++count > 0) { sum += gap; if (count === 24 || sum > 900) { const avg = sum / count; if (avg > every() * 1.7) step(avg > 120 ? 3 : tier + 1); else sum = count = 0; } } }
    if (!still && seen && !document.hidden && (tier < 3 || now !== to)) raf = requestAnimationFrame(loop);
  };
  canvas.dataset.tier = tier;
  const kick = () => { if (!raf && !dead && ready) raf = requestAnimationFrame(loop); };
  const im = new Image(); im.onload = () => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[1]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, im); upload(); ready = true; draw(performance.now()); canvas.classList.add('on'); kick(); }; im.onerror = () => onFail(); im.src = new URL('./img/shirt.webp', import.meta.url).href;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) kick(); }).observe(canvas);
  document.addEventListener('visibilitychange', kick); addEventListener('resize', () => { last = 0; kick(); });
  if (!still) { addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { ptr.tx = e.clientX / innerWidth - .5; ptr.ty = e.clientY / innerHeight - .5; } }, { passive: true }); addEventListener('scroll', () => { scroll = Math.min(1, scrollY / innerHeight); }, { passive: true }); }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; onFail(); });
  return { setOccasion(id) { from = now; to = [...GLASS[id]]; t0 = performance.now(); last = 0; kick(); } };
}
