// 原生 WebGL2 / WebGL1 实时丝绸渲染器：无第三方依赖、无外部 CDN。
// 物理感重磅桑蚕丝斜向悬垂褶皱、宽柔各向异性缎面光泽、深邃影谷与阻尼指针交互。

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
  p.y -= uScroll * 0.12;

  // 有机流体域扭曲：让褶皱自然弯转交汇
  vec2 warp = vec2(
    sin(p.y * 1.25 + p.x * 0.42 - t * 0.40) * 0.26 + cos(p.y * 0.68 - t * 0.24) * 0.16,
    cos(p.x * 0.92 - p.y * 0.56 + t * 0.34) * 0.22 + sin(p.x * 1.55 + t * 0.20) * 0.10
  );
  vec2 q = p + warp;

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
  vec2 d = p - uPointer;
  float r2 = dot(d, d);
  h += exp(-r2 * 2.6) * (0.14 + 0.03 * sin(sqrt(r2 + 0.01) * 9.0 - uTime * 1.2));

  // 右侧起伏立体饱满，左侧维持安静柔暗影谷承载文字
  float mask = mix(0.62, 1.22, smoothstep(-0.98, 0.72, p.x + p.y * 0.22));
  return h * mask;
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// 宽柔丝缎各向异性高光：平滑缎面高光带，无刺眼白线
float silkSpecular(vec3 N, vec3 V, vec3 L, vec3 T, vec3 B, float ax, float ay) {
  float ndl = max(dot(N, L), 0.0);
  float ndv = max(dot(N, V), 0.001);
  if (ndl <= 0.001) return 0.0;
  vec3 H = normalize(L + V);
  float ndh = max(dot(N, H), 0.001);
  float ht = dot(H, T) / ax;
  float hb = dot(H, B) / ay;
  float expo = -(ht * ht + hb * hb) / (ndh * ndh);
  float raw = exp(expo) / max(4.0 * PI * ax * ay * sqrt(ndl * ndv), 0.002);
  // 柔和肩部压缩，还原真实胶片里的缎面高光滚落
  return raw / (1.0 + raw * 0.55);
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

  // 前向差分（仅 3 次采样即可获得超光滑法线，帧率接近翻倍）
  float eps = 0.0065;
  float hC = silkHeight(centered);
  float hR = silkHeight(centered + vec2(eps, 0.0));
  float hU = silkHeight(centered + vec2(0.0, eps));

  float dx = (hR - hC) / eps;
  float dy = (hU - hC) / eps;
  // 清晰雕塑级法线立体感：形成利落流畅的丝绸折面转折
  vec3 N = normalize(vec3(-dx * 0.88, -dy * 0.88, 1.0));

  // 随大褶皱方向连续流转的丝线切线（零摩尔纹高频网格）
  vec3 flowAxis = normalize(vec3(0.84, -0.54, 0.0));
  vec3 T = normalize(flowAxis - N * dot(flowAxis, N));
  vec3 B = normalize(cross(N, T));

  // 细腻丝缎微斜纹呼吸感（低频柔顺，绝不出现网格摩尔点）
  float fiberGrain = sin((centered.x * 0.85 + centered.y * 0.55 + hC * 0.42) * 58.0) * 0.5 + 0.5;
  float subtleSheenVar = mix(0.955, 1.045, fiberGrain);

  vec3 V = normalize(vec3(-centered.x * 0.12, -centered.y * 0.10, 1.0));

  // 缓慢扫过的橱窗主暖射灯（从右上斜照向中右方）
  float sweep = uTime * 0.20;
  vec3 keyPos = vec3(
    0.85 + 0.34 * sin(sweep) + uPointer.x * 0.26,
    0.72 + 0.24 * cos(sweep * 0.65) + uPointer.y * 0.18,
    0.96
  );
  vec3 Lkey = normalize(keyPos - vec3(centered * 0.32, hC * 0.22));
  // 左侧冷孔雀绿环境补光，勾勒暗部褶皱轮廓
  vec3 Lfill = normalize(vec3(-0.85, 0.32, 0.62));
  // 上缘微暖掠射逆光
  vec3 Lrim = normalize(vec3(0.18, 0.92, 0.34));

  // 单步柔和自阴影（沿着主光方向探测前方是否被更高的丝绸褶脊遮挡）
  vec2 lightDir2d = normalize(keyPos.xy - centered * 0.25 + 0.0001);
  float hOcc = silkHeight(centered + lightDir2d * 0.13);
  float selfShadow = exp(-max(hOcc - hC - 0.015, 0.0) * 2.25);

  // 褶皱谷底 AO：宽谷深如天鹅绒，峰顶通透如墨绿翡翠缎
  float ridgeAO = smoothstep(-0.92, 0.72, hC);
  float valleyDepth = mix(0.08, 1.0, ridgeAO * ridgeAO * 0.80 + ridgeAO * 0.20);

  // 真实深墨绿桑蚕丝色盘（对标高奢深松石墨绿真丝）
  vec3 cTrough = vec3(0.003, 0.012, 0.010);
  vec3 cMid = vec3(0.016, 0.078, 0.066);
  vec3 cHighlightTint = vec3(0.28, 0.50, 0.43);
  vec3 baseColor = mix(cTrough, cMid, valleyDepth) * subtleSheenVar;

  // 包裹式丝绸漫反射
  float wrapKey = pow(max((dot(N, Lkey) + 0.28) / 1.28, 0.0), 1.48);
  float wrapFill = max((dot(N, Lfill) + 0.18) / 1.18, 0.0);

  // 双层各向异性缎面高光：清晰的丝缎光泽脊 + 宽柔翡翠过渡晕
  float sheenBroad = silkSpecular(N, V, Lkey, T, B, 0.18, 0.46);
  float sheenEdge = silkSpecular(N, V, Lkey, T, B, 0.09, 0.26);
  float sheenFill = silkSpecular(N, V, Lfill, T, B, 0.28, 0.60);
  float sheenRim = silkSpecular(N, V, Lrim, T, B, 0.22, 0.50);

  // Fresnel 丝绒掠射反光（赋予褶脊珍珠般的雕塑边缘）
  float ndv = max(dot(N, V), 0.0);
  float fresnel = pow(1.0 - ndv, 2.5) * (0.28 + 0.72 * ridgeAO);

  // 橱窗光束：右侧明亮、左上压暗保护冷白标题阅读对比度（>12:1）
  float spotDist = length(centered - vec2(0.56 + 0.18 * sin(sweep * 0.7), 0.08));
  float spot = mix(0.28, 1.48, exp(-spotDist * spotDist * 0.56));
  float readMask = mix(0.32, 1.0, smoothstep(-1.18, 0.18, centered.x + centered.y * 0.08));

  vec3 keyColor = vec3(0.97, 0.90, 0.78);       // 暖白香槟光
  vec3 champagne = vec3(0.86, 0.74, 0.52);      // 克制的古铜缎面反射
  vec3 emeraldRim = vec3(0.30, 0.62, 0.54);     // 冷翠轮廓反光

  vec3 col = baseColor * (0.28 + 0.72 * valleyDepth);
  col += baseColor * keyColor * wrapKey * selfShadow * spot * 1.62;
  col += baseColor * emeraldRim * wrapFill * valleyDepth * 0.72;

  // 翡翠—香槟各向异性光泽层
  col += mix(cHighlightTint, champagne, 0.24) * sheenBroad * selfShadow * spot * 0.34;
  col += mix(cHighlightTint, keyColor, 0.45) * sheenEdge * selfShadow * spot * 0.20;
  col += emeraldRim * sheenFill * valleyDepth * 0.16;
  col += mix(emeraldRim, keyColor, 0.35) * sheenRim * valleyDepth * 0.15;
  col += mix(cHighlightTint, champagne, 0.20) * fresnel * 0.28;

  // 保护标题区暗部层次（仍然隐约看见柔滑暗纹，绝不死黑）
  col *= readMask;

  // 边缘自然沉入橱窗暗框
  float vigX = 1.0 - smoothstep(0.68, 1.92, abs(centered.x));
  float vigY = mix(0.70, 1.0, smoothstep(-0.88, -0.10, centered.y));
  col *= mix(0.62, 1.0, vigX) * vigY;

  // 电影感色调映射与伽马
  col = acesFilm(col * 1.38);
  col = pow(col, vec3(1.0 / 2.2));

  // 微弱抖动去除 8-bit 暗部色带
  float dither = (hash21(gl_FragCoord.xy + fract(uTime) * 13.0) - 0.5) / 255.0;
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
    // 柔顺丝绸渐变在 1.0–1.25x 逻辑像素下视觉已极其丝滑，并保证高刷 60fps
    const maxDpr = cssWidth < 768 ? 1.25 : 1.25;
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
