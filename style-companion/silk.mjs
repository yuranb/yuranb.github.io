// 原生 WebGL2 / WebGL1 实时丝绸渲染器：无第三方依赖、无外部 CDN。
// 定版：柔光深邃长幅丝缎（版本 C），以 2bcb16a 褶皱几何为底板，6 采样平滑高光法线 + 偏青浅绿宽柔缎面。

const VERTEX_SHADER = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

varying vec2 vUv;

uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uPointer;
uniform float uScroll;

const float PI = 3.14159265359;

// 定版 C 参数：柔光深邃长幅丝缎
const float FOLD_SCALE = 1.18;
const float DIFF_RELIEF = 1.08;
const float SPEC_RELIEF = 0.60;
const float AX = 0.28;
const float AY = 0.74;
const float SHADOW_K = 2.60;
const float VALLEY_FLOOR = 0.02;
const float SPEC_GAIN = 0.70;
const float FRESNEL_GAIN = 0.48;

mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

float drapeProfile(float x) {
  // 紧致拱脊 + 宽柔深谷，还原重磅真丝垂坠时的雕塑感折面
  float s = sin(x);
  return s + 0.34 * sin(2.0 * x - 0.95) + 0.11 * sin(3.0 * x - 1.55);
}

float silkHeight(vec2 p) {
  float t = uTime * 0.24;
  vec2 ps = p;
  ps.y -= uScroll * 0.12;
  // 只缩放波纹坐标，指针与左右构图权重始终锚定屏幕坐标
  vec2 pm = ps * FOLD_SCALE;

  // 有机流体域扭曲：让褶皱自然弯转交汇
  vec2 warp = vec2(
    sin(pm.y * 1.25 + pm.x * 0.42 - t * 0.40) * 0.26 + cos(pm.y * 0.68 - t * 0.24) * 0.16,
    cos(pm.x * 0.92 - pm.y * 0.56 + t * 0.34) * 0.22 + sin(pm.x * 1.55 + t * 0.20) * 0.10
  );
  vec2 q = pm + warp;

  // 主斜向雕塑大褶皱（4–5 道清晰流畅的 S 型绸峰）
  vec2 a = rot(-0.62) * q;
  float h = 0.72 * drapeProfile(a.x * 3.15 + sin(a.y * 1.05 + t * 0.30) * 0.42 + t * 0.26);

  // 次级交叉折痕：强化立体起伏与折角
  vec2 b = rot(0.36) * (q + vec2(0.38, -0.14));
  h += 0.36 * drapeProfile(b.x * 4.45 + cos(b.y * 1.32 - t * 0.28) * 0.36 - t * 0.22 + 1.05);

  // 细柔绸面涟漪
  vec2 c = rot(-1.02) * q;
  h += 0.13 * sin(c.x * 7.2 + sin(c.y * 2.4 + t * 0.46) * 0.48 - t * 0.35);

  // 指针悬停轻推丝绸的平滑凹陷/隆起
  vec2 d = ps - uPointer;
  float r2 = dot(d, d);
  h += exp(-r2 * 2.6) * (0.14 + 0.03 * sin(sqrt(r2 + 0.01) * 9.0 - uTime * 1.2));

  // 右侧起伏立体饱满，左侧维持安静柔暗影谷承载文字
  float mask = mix(0.62, 1.22, smoothstep(-0.98, 0.72, ps.x + ps.y * 0.22));
  return h * mask;
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// 宽柔丝缎各向异性高光：平滑肩峰压缩，沿褶皱走向拉宽延展，消除白线与划痕感
float silkSpecular(vec3 N, vec3 V, vec3 L, vec3 T, vec3 B, float ax, float ay) {
  float ndl = max(dot(N, L), 0.0);
  float ndv = max(dot(N, V), 0.001);
  if (ndl <= 0.001) return 0.0;
  vec3 H = normalize(L + V);
  float ndh = max(dot(N, H), 0.001);
  float ht = dot(H, T) / ax;
  float hb = dot(H, B) / ay;
  float expo = -(ht * ht + hb * hb) / (ndh * ndh);
  float raw = exp(expo) / max(4.0 * PI * ax * ay * sqrt(ndl * ndv), 0.004);
  return raw / (1.0 + raw * 1.15);
}

vec3 acesFilm(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 centered = (vUv - 0.5) * vec2(aspect, 1.0) * 1.42;

  // 仅 6 次 height 采样：兼具雕塑褶皱法线与宽步长平滑高光法线
  float eps = 0.008;
  float epsBack = 0.044;
  float hC = silkHeight(centered);
  float hR = silkHeight(centered + vec2(eps, 0.0));
  float hU = silkHeight(centered + vec2(0.0, eps));
  float dx = (hR - hC) / eps;
  float dy = (hU - hC) / eps;
  vec3 Ndiff = normalize(vec3(-dx * DIFF_RELIEF, -dy * DIFF_RELIEF, 1.0));

  // 复用 hR/hU 与宽偏移 hL/hD 计算平滑高光法线（跨度 0.052，消除尖脊划痕）
  float hL = silkHeight(centered - vec2(epsBack, 0.0));
  float hD = silkHeight(centered - vec2(0.0, epsBack));
  float span = eps + epsBack;
  float dxS = (hR - hL) / span;
  float dyS = (hU - hD) / span;
  vec3 Nspec = normalize(vec3(-dxS * SPEC_RELIEF, -dyS * SPEC_RELIEF, 1.0));

  // 沿主褶皱走向对齐的切线基底（Bspec 顺着主斜褶方向延展）
  vec3 flowAxis = normalize(vec3(0.84, -0.54, 0.0));
  vec3 Tspec = normalize(flowAxis - Nspec * dot(flowAxis, Nspec));
  vec3 Bspec = normalize(cross(Nspec, Tspec));

  vec3 V = normalize(vec3(-centered.x * 0.12, -centered.y * 0.10, 1.0));

  // 平行侧掠橱窗主光（低 z 角度拉开明暗层次，取消点光源与聚光圆斑）
  float sweep = uTime * 0.20;
  vec3 Lkey = normalize(vec3(
    0.76 + 0.14 * sin(sweep) + uPointer.x * 0.14,
    0.44 + 0.10 * cos(sweep * 0.65) + uPointer.y * 0.10,
    0.48
  ));
  vec3 Lfill = normalize(vec3(-0.82, 0.34, 0.58));

  // 单步背光自阴影（第 6 次采样）
  float hOcc = silkHeight(centered + normalize(Lkey.xy + 0.0001) * (0.12 / FOLD_SCALE));
  float selfShadow = exp(-max(hOcc - hC - 0.01, 0.0) * SHADOW_K);

  // 褶皱谷底 AO：深沉天鹅绒影谷衬托青绿缎面高光
  float ridgeAO = smoothstep(-0.92, 0.72, hC);
  float valleyDepth = mix(VALLEY_FLOOR, 1.0, ridgeAO * ridgeAO * 0.82 + ridgeAO * 0.18);

  // 偏青浅绿丝绸色盘：与降级静态图统一，拒绝灰白高光
  vec3 cTrough = vec3(0.002, 0.010, 0.010);
  vec3 cMid = vec3(0.010, 0.062, 0.058);
  vec3 cSheen = vec3(0.24, 0.64, 0.58);
  vec3 cSheenPeak = vec3(0.46, 0.84, 0.76);
  vec3 cFill = vec3(0.08, 0.30, 0.28);

  vec3 baseColor = mix(cTrough, cMid, valleyDepth);

  // 克制漫反射，让缎面高光与掠射微纤维光泽成为真丝质感主角
  float wrapKey = pow(max((dot(Ndiff, Lkey) + 0.16) / 1.16, 0.0), 1.65);
  float wrapFill = max((dot(Ndiff, Lfill) + 0.12) / 1.12, 0.0);

  // 宽柔单一主缎面高光 + 轻柔补光缎晕（无窄白线、无孤立亮点）
  float sheenMain = silkSpecular(Nspec, V, Lkey, Tspec, Bspec, AX, AY);
  float sheenFill = silkSpecular(Nspec, V, Lfill, Tspec, Bspec, AX * 1.45, AY * 1.25);

  // Fresnel 丝绒掠射反光（仅托起向光侧褶脊，避免暗谷发灰）
  float ndv = max(dot(Nspec, V), 0.0);
  float ndlSmooth = smoothstep(-0.08, 0.52, dot(Ndiff, Lkey));
  float fresnel = pow(1.0 - ndv, 2.85) * (0.20 + 0.80 * ridgeAO) * (0.24 + 0.76 * selfShadow) * (0.28 + 0.72 * ndlSmooth);

  // 沿褶皱走向柔和渐隐的右侧主光包络
  float rightBody = mix(0.24, 1.22, smoothstep(-0.90, 0.58, centered.x + centered.y * 0.10));
  float specEdgeFade = mix(0.60, 1.0, 1.0 - smoothstep(1.05, 1.92, abs(centered.x)));
  float specVerticalFade = mix(0.66, 1.0, smoothstep(-1.02, -0.18, centered.y));
  float specMask = smoothstep(-0.74, 0.44, centered.x + centered.y * 0.12) * specEdgeFade * specVerticalFade;
  float readMask = mix(0.24, 1.0, smoothstep(-1.02, 0.22, centered.x + centered.y * 0.06));

  vec3 col = baseColor * (0.14 + 0.86 * valleyDepth);
  col += baseColor * vec3(0.56, 0.90, 0.84) * wrapKey * selfShadow * rightBody * 1.18;
  col += baseColor * cFill * wrapFill * valleyDepth * 0.78;

  // 偏青浅绿宽柔缎面光泽层
  vec3 sheenColor = mix(cSheen, cSheenPeak, smoothstep(0.10, 0.48, sheenMain));
  col += sheenColor * sheenMain * selfShadow * (0.20 + 0.80 * ridgeAO) * specMask * SPEC_GAIN;
  col += cFill * sheenFill * valleyDepth * rightBody * 0.18;
  col += mix(cSheen, cSheenPeak, 0.35) * fresnel * rightBody * FRESNEL_GAIN;

  // 左侧标题区保持深邃暗部对比
  col *= readMask;

  // 边缘自然沉入橱窗暗框
  float vigX = 1.0 - smoothstep(0.76, 1.98, abs(centered.x));
  float vigY = mix(0.70, 1.0, smoothstep(-0.90, -0.10, centered.y));
  col *= mix(0.64, 1.0, vigX) * vigY;

  // 电影感色调映射与伽马
  col = acesFilm(col * 1.48);
  col = pow(col, vec3(1.0 / 2.2));

  // 极弱抖动消除 8-bit 暗部色带（不含任何横纹或条带噪声）
  float dither = (hash21(gl_FragCoord.xy + fract(uTime) * 13.0) - 0.5) * (1.2 / 255.0);
  col = clamp(col + dither, 0.0, 1.0);

  gl_FragColor = vec4(col, 1.0);
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl) {
  const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vert || !frag) {
    if (vert) gl.deleteShader(vert);
    if (frag) gl.deleteShader(frag);
    return null;
  }
  const program = gl.createProgram();
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.deleteShader(vert);
  gl.deleteShader(frag);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

function shouldForceFallback(options) {
  if (options.forceFallback) return true;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('silk') === 'fallback';
  } catch {
    return false;
  }
}

export function createSilkStage(canvas, options = {}) {
  const host = options.host || canvas?.parentElement;
  const reducedMotionQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  const stats = {
    mode: 'init',
    running: false,
    fps: 0,
    frameCount: 0,
    dpr: 1,
    width: 0,
    height: 0,
    renderer: '',
    reducedMotion: Boolean(reducedMotionQuery?.matches),
  };

  const publishStats = () => {
    window.__STYLE_COMPANION_SILK__ = { ...stats };
  };

  const applyFallbackImage = () => {
    const img = host?.querySelector('[data-fallback-src]');
    if (img && !img.getAttribute('src')) {
      img.setAttribute('src', img.dataset.fallbackSrc);
    }
  };

  const enterFallback = reason => {
    stats.mode = reason || 'fallback';
    stats.running = false;
    stats.fps = 0;
    applyFallbackImage();
    if (host) host.classList.add('is-silk-fallback');
    publishStats();
  };

  if (!canvas || shouldForceFallback(options)) {
    enterFallback('fallback-forced');
    return {
      destroy() {},
      setScroll() {},
      getStats: () => ({ ...stats }),
      isFallback: true,
    };
  }

  let gl = null;
  let modeName = 'webgl';
  try {
    const attrs = {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'default',
      preserveDrawingBuffer: false,
    };
    gl = canvas.getContext('webgl2', attrs);
    if (gl) {
      modeName = 'webgl2';
    } else {
      gl = canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs);
      modeName = 'webgl';
    }
  } catch {
    gl = null;
  }

  if (!gl) {
    enterFallback('fallback-no-webgl');
    return {
      destroy() {},
      setScroll() {},
      getStats: () => ({ ...stats }),
      isFallback: true,
    };
  }

  const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
  if (debugExt) {
    try {
      stats.renderer = String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '');
    } catch {
      stats.renderer = String(gl.getParameter(gl.RENDERER) || '');
    }
  } else {
    stats.renderer = String(gl.getParameter(gl.RENDERER) || '');
  }

  let program = null;
  let buffer = null;
  let uniforms = null;
  let destroyed = false;
  let contextLost = false;
  let rafId = 0;
  let visible = true;
  let tabActive = !document.hidden;
  let lastTimestamp = 0;
  let elapsed = 2.15;
  let fpsFrames = 0;
  let fpsElapsed = 0;

  // 阻尼指针与滚动状态
  let targetX = 0.08;
  let targetY = 0.04;
  let currentX = 0.08;
  let currentY = 0.04;
  let targetScroll = 0;
  let currentScroll = 0;

  const initResources = () => {
    program = createProgram(gl);
    if (!program) return false;
    gl.useProgram(program);

    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );

    const loc = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    uniforms = {
      resolution: gl.getUniformLocation(program, 'uResolution'),
      time: gl.getUniformLocation(program, 'uTime'),
      pointer: gl.getUniformLocation(program, 'uPointer'),
      scroll: gl.getUniformLocation(program, 'uScroll'),
    };
    return true;
  };

  const resize = () => {
    if (!host || destroyed || contextLost) return;
    const rect = host.getBoundingClientRect();
    const cssWidth = Math.max(1, Math.round(rect.width || window.innerWidth));
    const cssHeight = Math.max(1, Math.round(rect.height || 560));
    // 桌面端柔滑丝绸在 1.0x 下视觉细腻且填充率降低 36%，手机端保留 1.25x
    const maxDpr = cssWidth >= 900 ? 1.0 : 1.25;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const width = Math.max(1, Math.round(cssWidth * dpr));
    const height = Math.max(1, Math.round(cssHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    stats.dpr = dpr;
    stats.width = width;
    stats.height = height;
    gl.viewport(0, 0, width, height);
  };

  const drawFrame = () => {
    if (!program || destroyed || contextLost) return;
    gl.useProgram(program);
    gl.uniform2f(uniforms.resolution, stats.width, stats.height);
    gl.uniform1f(uniforms.time, elapsed);
    gl.uniform2f(uniforms.pointer, currentX, currentY);
    gl.uniform1f(uniforms.scroll, currentScroll);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    stats.frameCount += 1;
  };

  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    stats.running = false;
    publishStats();
  };

  const tick = timestamp => {
    rafId = 0;
    if (destroyed || contextLost || !visible || !tabActive || stats.reducedMotion) {
      stats.running = false;
      publishStats();
      return;
    }

    if (lastTimestamp === 0) lastTimestamp = timestamp;
    const delta = Math.min((timestamp - lastTimestamp) / 1000, 0.08);
    lastTimestamp = timestamp;

    elapsed += delta;
    currentX += (targetX - currentX) * 0.05;
    currentY += (targetY - currentY) * 0.05;
    currentScroll += (targetScroll - currentScroll) * 0.06;

    drawFrame();

    fpsFrames += 1;
    fpsElapsed += delta;
    if (fpsElapsed >= 0.5) {
      stats.fps = Math.round(fpsFrames / fpsElapsed);
      fpsFrames = 0;
      fpsElapsed = 0;
      publishStats();
    }

    stats.running = true;
    rafId = requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (destroyed || contextLost || !visible || !tabActive) return;
    if (stats.reducedMotion) {
      stopLoop();
      elapsed = 2.15;
      currentX = 0.08;
      currentY = 0.04;
      currentScroll = 0;
      drawFrame();
      stats.running = false;
      publishStats();
      return;
    }
    if (!rafId) {
      lastTimestamp = 0;
      stats.running = true;
      publishStats();
      rafId = requestAnimationFrame(tick);
    }
  };

  if (!initResources()) {
    enterFallback('fallback-shader-error');
    return {
      destroy() {},
      setScroll() {},
      getStats: () => ({ ...stats }),
      isFallback: true,
    };
  }

  if (host) host.classList.remove('is-silk-fallback');
  stats.mode = modeName;
  resize();
  drawFrame();
  publishStats();

  const onPointerMove = event => {
    if (!host || stats.reducedMotion) return;
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 1.4;
    const ny = (0.5 - (event.clientY - rect.top) / rect.height) * 1.1;
    targetX = Math.max(-0.85, Math.min(0.85, nx));
    targetY = Math.max(-0.65, Math.min(0.65, ny));
  };

  const onPointerLeave = () => {
    targetX = 0.08;
    targetY = 0.04;
  };

  const onScroll = () => {
    if (!host) return;
    const rect = host.getBoundingClientRect();
    const progress = Math.max(0, Math.min(1, -rect.top / Math.max(rect.height, 1)));
    targetScroll = progress;
  };

  const onResize = () => {
    resize();
    if (stats.reducedMotion || !stats.running) drawFrame();
  };

  const onVisibility = () => {
    tabActive = !document.hidden;
    if (tabActive) startLoop();
    else stopLoop();
  };

  const onReducedChange = event => {
    stats.reducedMotion = Boolean(event.matches);
    if (stats.reducedMotion) {
      stopLoop();
      elapsed = 2.15;
      drawFrame();
      publishStats();
    } else {
      startLoop();
    }
  };

  const onContextLost = event => {
    event.preventDefault();
    contextLost = true;
    stopLoop();
    applyFallbackImage();
    if (host) host.classList.add('is-silk-fallback');
    stats.mode = 'fallback-context-lost';
    publishStats();
  };

  const onContextRestored = () => {
    if (destroyed) return;
    contextLost = false;
    if (initResources()) {
      if (host) host.classList.remove('is-silk-fallback');
      stats.mode = modeName;
      resize();
      drawFrame();
      startLoop();
    } else {
      enterFallback('fallback-restore-failed');
    }
  };

  let observer = null;
  if (typeof IntersectionObserver === 'function' && host) {
    observer = new IntersectionObserver(entries => {
      const entry = entries[0];
      visible = Boolean(entry?.isIntersecting);
      if (visible) startLoop();
      else stopLoop();
    }, { threshold: 0.02 });
    observer.observe(host);
  }

  let resizeObserver = null;
  if (typeof ResizeObserver === 'function' && host) {
    resizeObserver = new ResizeObserver(() => onResize());
    resizeObserver.observe(host);
  }

  if (host) {
    host.addEventListener('pointermove', onPointerMove, { passive: true });
    host.addEventListener('pointerleave', onPointerLeave, { passive: true });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);
  if (reducedMotionQuery?.addEventListener) {
    reducedMotionQuery.addEventListener('change', onReducedChange);
  }

  startLoop();

  return {
    destroy() {
      destroyed = true;
      stopLoop();
      if (observer) observer.disconnect();
      if (resizeObserver) resizeObserver.disconnect();
      if (host) {
        host.removeEventListener('pointermove', onPointerMove);
        host.removeEventListener('pointerleave', onPointerLeave);
      }
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      if (reducedMotionQuery?.removeEventListener) {
        reducedMotionQuery.removeEventListener('change', onReducedChange);
      }
      if (!contextLost) {
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
      }
    },
    setScroll(value) {
      targetScroll = Math.max(0, Math.min(1, Number(value) || 0));
    },
    getStats: () => ({ ...stats }),
    isFallback: false,
  };
}
