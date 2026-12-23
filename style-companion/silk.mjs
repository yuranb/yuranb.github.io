// 原生 WebGL2 / WebGL1 实时丝绸渲染器：无第三方依赖、无外部 CDN。
// 同向流动的重磅桑蚕丝悬垂阔褶、宽柔各向异性缎面光泽、无划痕/无孤立亮斑与阻尼交互。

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

// 宽润连续的悬垂正弦profile：形成饱满圆滑的绸面拱峰与宽谷，不产生尖脊
float drapeWave(float x) {
  return sin(x) + 0.22 * sin(2.0 * x - 0.72);
}

float silkHeight(vec2 p) {
  float t = uTime * 0.22;
  p.y -= uScroll * 0.10;

  // 同向斜向坐标：所有褶皱沿着一条主流动方向舒展，消除正交交叉导致的孤立亮斑/鼓包
  vec2 d = rot(-0.52) * p;

  // 温和的有机 S 形弯曲：让整匹真丝像垂挂在微风中的大幅帷幕一样自然摇曳
  float bend = sin(d.y * 0.95 - t * 0.36) * 0.42
             + cos(d.y * 0.48 + t * 0.22) * 0.28;
  float phase = d.x * 2.55 + bend + t * 0.24;

  // 主阔褶 + 同向宽幅谐波 + 柔和的斜向次级折纹（夹角很小，确保高光沿褶皱连续延展）
  float h = 0.62 * drapeWave(phase);
  h += 0.24 * drapeWave(d.x * 4.35 + bend * 1.18 - t * 0.19 + 1.15);
  h += 0.09 * sin((d.x * 1.0 + d.y * 0.18) * 6.2 + bend * 0.8 + t * 0.30);

  // 轻柔的指针/触摸流动推移（宽半径平滑高斯，绝不制造局部硬亮斑）
  vec2 diff = p - uPointer;
  float r2 = dot(diff, diff);
  h += exp(-r2 * 1.65) * 0.10;

  // 右侧起伏饱满承接光影，左侧舒缓压暗保证标题高对比度
  float weight = mix(0.62, 1.12, smoothstep(-0.98, 0.78, p.x + p.y * 0.16));
  return h * weight;
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// 宽柔丝缎各向异性高光：沿褶皱方向延展为柔和丝带光泽，平滑压缩避免刺眼白线
float softAnisoSheen(vec3 N, vec3 V, vec3 L, vec3 T, vec3 B, float ax, float ay) {
  float ndl = max(dot(N, L), 0.0);
  float ndv = max(dot(N, V), 0.001);
  if (ndl <= 0.001) return 0.0;
  vec3 H = normalize(L + V);
  float ndh = max(dot(N, H), 0.001);
  float ht = dot(H, T) / ax;
  float hb = dot(H, B) / ay;
  float expo = -(ht * ht + hb * hb) / (ndh * ndh);
  float raw = exp(expo) / max(4.0 * PI * ax * ay * sqrt(ndl * ndv), 0.004);
  return raw / (1.0 + raw * 0.85);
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
  vec2 centered = (vUv - 0.5) * vec2(aspect, 1.0) * 1.40;

  // 前向差分求解超顺滑宏观褶皱法线
  float eps = 0.008;
  float hC = silkHeight(centered);
  float hR = silkHeight(centered + vec2(eps, 0.0));
  float hU = silkHeight(centered + vec2(0.0, eps));

  float dx = (hR - hC) / eps;
  float dy = (hU - hC) / eps;
  // 温和雕塑法线：折面浑圆丝滑，拒绝锐利划痕感
  vec3 N = normalize(vec3(-dx * 0.52, -dy * 0.52, 1.0));

  // 经纬切线严格跟随主褶皱走向（沿脊拉伸高光为宽阔连贯的绸缎光带）
  vec3 foldFlow = normalize(vec3(0.50, 0.86, 0.0));
  vec3 T = normalize(foldFlow - N * dot(foldFlow, N));
  vec3 B = normalize(cross(N, T));

  // 极柔和的丝缎微纤维明暗呼吸
  float weave = sin((centered.x * 0.5 + centered.y * 0.86 + hC * 0.25) * 44.0) * 0.5 + 0.5;
  float sheenMod = mix(0.97, 1.03, weave);

  vec3 V = normalize(vec3(-centered.x * 0.08, -centered.y * 0.08, 1.0));

  // 橱窗平行柔光（宽广面光感，不会制造孤立圆点亮斑）
  float sweep = uTime * 0.18;
  vec3 Lkey = normalize(vec3(
    0.66 + 0.18 * sin(sweep) + uPointer.x * 0.12,
    0.46 + 0.14 * cos(sweep * 0.72) + uPointer.y * 0.10,
    0.78
  ));
  vec3 Lfill = normalize(vec3(-0.72, 0.26, 0.68));

  // 单步柔和自阴影（仅微弱压深背光谷底）
  float hOcc = silkHeight(centered + Lkey.xy * 0.14);
  float selfShadow = mix(0.45, 1.0, exp(-max(hOcc - hC - 0.03, 0.0) * 1.45));

  // 谷底 AO：深墨绿天鹅绒宽谷过渡到通透孔雀墨绿阔峰
  float ridge = smoothstep(-0.92, 0.82, hC);
  float ao = mix(0.18, 1.0, ridge * ridge * 0.62 + ridge * 0.38);

  vec3 cTrough = vec3(0.004, 0.014, 0.012);
  vec3 cMid = vec3(0.016, 0.072, 0.060);
  vec3 cSilkTint = vec3(0.24, 0.44, 0.38);
  vec3 baseColor = mix(cTrough, cMid, ao) * sheenMod;

  // 包裹式漫反射
  float diffKey = pow(max((dot(N, Lkey) + 0.40) / 1.40, 0.0), 1.32);
  float diffFill = max((dot(N, Lfill) + 0.26) / 1.26, 0.0);

  // 宽柔双层丝缎光泽：无刺眼窄白线
  float sheenWide = softAnisoSheen(N, V, Lkey, T, B, 0.30, 0.72);
  float sheenSilk = softAnisoSheen(N, V, Lkey, T, B, 0.22, 0.52);
  float sheenFill = softAnisoSheen(N, V, Lfill, T, B, 0.38, 0.78);

  // Fresnel 柔滑掠射光
  float ndv = max(dot(N, V), 0.0);
  float fresnel = pow(1.0 - ndv, 3.0) * (0.28 + 0.72 * ridge);

  // 整体右侧宽幅柔光梯度（亮部稳定留在右侧，左上标题区保持深邃高对比）
  float rightGlow = mix(0.28, 1.28, smoothstep(-0.85, 0.78, centered.x + centered.y * 0.12));
  float readMask = mix(0.32, 1.0, smoothstep(-1.12, 0.24, centered.x + centered.y * 0.08));

  vec3 keyLight = vec3(0.95, 0.89, 0.78);    // 暖白橱窗面光
  vec3 champagne = vec3(0.84, 0.72, 0.52);   // 温润香槟丝缎反光
  vec3 rimCool = vec3(0.26, 0.52, 0.46);     // 冷翠暗部反光

  vec3 col = baseColor * (0.28 + 0.72 * ao);
  col += baseColor * keyLight * diffKey * selfShadow * rightGlow * 1.42;
  col += baseColor * rimCool * diffFill * ao * 0.62;

  // 宽柔沿褶流动的翡翠—香槟光泽
  col += mix(cSilkTint, champagne, 0.24) * sheenWide * selfShadow * rightGlow * 0.34;
  col += mix(cSilkTint, keyLight, 0.34) * sheenSilk * selfShadow * rightGlow * 0.16;
  col += rimCool * sheenFill * ao * 0.14;
  col += mix(cSilkTint, champagne, 0.18) * fresnel * rightGlow * 0.18;

  // 标题区暗部柔和遮罩
  col *= readMask;

  // 上下左右自然沉入深色橱窗边
  float vigX = 1.0 - smoothstep(0.76, 1.98, abs(centered.x));
  float vigY = mix(0.74, 1.0, smoothstep(-0.88, -0.08, centered.y));
  col *= mix(0.66, 1.0, vigX) * vigY;

  col = acesFilm(col * 1.36);
  col = pow(col, vec3(1.0 / 2.2));

  // 微弱抖动消除暗部色带
  float dither = (hash21(gl_FragCoord.xy + fract(uTime) * 11.0) - 0.5) / 255.0;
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
  let elapsed = 1.9;
  let fpsFrames = 0;
  let fpsElapsed = 0;

  let targetX = 0.12;
  let targetY = 0.04;
  let currentX = 0.12;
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
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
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
      elapsed = 1.9;
      currentX = 0.12;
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
    targetX = 0.12;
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
      elapsed = 1.9;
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
