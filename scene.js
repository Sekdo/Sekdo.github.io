// 배경 장면 (WebGL 한 장) : 아래쪽 크게 휜 행성 (구름 · 폭격 자국) , 지평선 왼쪽 태양 (빛 번짐 · 가로 렌즈 빛줄) ,
//   오른쪽 위 청록 대기 행성 , 별 · 옅은 성운 . 구름은 천천히 흐르고 폭격 자국은 숨 쉬듯 빛남
(() => {
  const cv = document.getElementById('scene');
  const gl = cv.getContext('webgl', {alpha: false, antialias: false});
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!gl) { cv.style.background = 'radial-gradient(ellipse at 20% 65%, #7a3a10 0%, #1a0d08 35%, #04060b 70%)'; return; }
  const VS = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }';
  const FS = `precision highp float;
uniform vec2 res; uniform float time;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } // 격자 줄무늬 없는 난수 (Hoskins)
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 6; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return v; }
float fbm3(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 3; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return v; }
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }

void main() {
  float A = res.x / res.y; vec2 p = gl_FragCoord.xy / res.y;      // x : 0 ~ A , y : 0 (아래) ~ 1 (위)
  bool narrow = A < .9;
  // ----- 큰 행성 (아래) : 지평선이 왼쪽 낮고 오른쪽 높게
  vec2 C = narrow ? vec2(A * .5, -3.55) : vec2(A * .95, -4.45); float R = narrow ? 4.05 : 5.;
  float sx = narrow ? A * .22 : A * .2;
  float sy = C.y + sqrt(R * R - (sx - C.x) * (sx - C.x));
  vec2 sun = vec2(sx, sy + .012);
  // ----- 둘째 행성 (오른쪽 위)
  vec2 P2 = narrow ? vec2(A * .92, .9) : vec2(A * .86, .93); float R2 = narrow ? .2 : .3;

  vec3 col = vec3(0.);
  // 우주 : 어두운 바탕 + 옅은 성운 + 별
  float neb = fbm(p * 2.2 + vec2(time * .004, 0.));
  col += vec3(.02, .03, .06) + vec3(.05, .08, .16) * smoothstep(.45, .9, neb) * smoothstep(.2, 1., p.y);
  col += vec3(.10, .05, .02) * smoothstep(.5, .95, fbm(p * 3.1 + 9.)) * .6;
  vec2 g = gl_FragCoord.xy / 2.2; vec2 gi = floor(g); float st = h21(gi);
  if (st > .993) { vec2 o = vec2(h21(gi + 7.), h21(gi + 13.)) - .5; float d = length(fract(g) - .5 - o * .6);
    float tw = .55 + .45 * sin(time * (1. + st * 3.) + st * 50.); col += vec3(.85, .9, 1.) * (1. - smoothstep(0., .55, d)) * (st - .993) * 110. * tw; }

  // ----- 둘째 행성
  vec2 d2 = (p - P2) / R2; float r2 = length(d2);
  vec3 Ls = normalize(vec3(sun - P2, .25));                       // 태양 쪽에서 오는 빛
  if (r2 < 1.) {
    vec3 n = vec3(d2, sqrt(1. - r2 * r2));
    float df = max(dot(n, Ls), 0.);
    vec2 tq = vec2(atan(n.x, n.z) * 1.6 + time * .006, n.y * 2.);
    float t = fbm(tq * 3.);
    vec3 surf = mix(vec3(.05, .08, .12), vec3(.25, .4, .5), t);
    col = surf * (.04 + 1.6 * df * sqrt(df)) + vec3(.3, .8, 1.) * (df * df) * (df * df) * (df * df) * .5;
    col += vec3(.2, .7, 1.) * (1. - n.z) * (1. - n.z) * (1. - n.z) * (.25 + 1.2 * df);   // 가장자리 대기
  }
  float halo = exp(-max(r2 - 1., 0.) * 9.) * step(1., r2);
  col += vec3(.25, .75, 1.) * halo * (.25 + .9 * max(dot(normalize(vec3(d2, 0.)), Ls), 0.)) * .8;

  // ----- 큰 행성
  vec2 dc = p - C; float r = length(dc);
  float h = R - r;                                                // 지평선 아래 깊이 (0 = 지평선)
  vec2 sp = p - sun; float sd = length(sp * vec2(1., 1.6));
  if (h > 0.) {
    float ang = atan(dc.x, dc.y) * R;                             // 지평선을 따라
    float w = .32 / (h + .004);                                   // 바닥 원근 : 바닥 (가로 , 깊이) = (화면 가로 , 초점) × 높이 / 지평선 아래 깊이
    vec2 q = vec2((ang - sun.x) * w, 1.25 * w) + vec2(time * .02, 0.);
    float c1 = fbm(q) * .75 + fbm(q * 3.1 + 5.) * .25, c2 = fbm(q + vec2(-.06, .015)) * .75 + fbm((q + vec2(-.06, .015)) * 3.1 + 5.) * .25;
    float relief = clamp((c1 - c2) * 14. + .45, 0., 1.4);          // 구름 둔덕 : 태양 (왼쪽) 쪽 면이 밝고 반대쪽은 그늘
    float far2 = smoothstep(12., 45., w);                         // 지평선 바로 앞은 무늬를 흐리게 (계단 방지)
    float cloud = mix(smoothstep(.38, .72, c1), .5, far2); relief = mix(relief, .5, far2);
    float lit = exp(-sd * 2.6) * 1.8 + exp(-sd * .9) * .45 + .07;  // 태양에 가까울수록 밝음
    float depthFade = exp(-h * 1.7);
    vec3 dark = vec3(.035, .02, .015), warm = vec3(1., .5, .18), hot = vec3(1., .82, .5);
    vec3 s = dark * (.6 + cloud);
    s += mix(warm, hot, cloud * min(relief, 1.)) * lit * (.12 + 1.15 * cloud * relief) * depthFade;
    s += vec3(.04, .07, .1) * (1. - smoothstep(0., .25, h)) * smoothstep(.3, 1.5, abs(p.x - sun.x)); // 먼 쪽 지평선 푸른 안개
    // 폭격 자국 (빛나는 고리)
    for (int k = 0; k < 4; k++) {
      float fk = float(k);
      vec2 cpos = vec2(narrow ? A * (.62 + .1 * fk) : A * (.55 + .12 * fk), 0.);
      float cy = C.y + sqrt(R * R - (cpos.x - C.x) * (cpos.x - C.x)) - (.06 + .05 * mod(fk * 1.7, 3.));
      vec2 e = (p - vec2(cpos.x, cy)) * vec2(1., 3.2 + fk);
      float rr = length(e) / (.035 + .012 * fk);
      float pulse = .8 + .2 * sin(time * (.6 + fk * .23) + fk * 2.);
      s += vec3(1., .55, .15) * (exp(-abs(rr - 1.) * 6.) * .9 + exp(-rr * 2.2) * .5) * pulse * (1.4 - .25 * fk);
    }
    col = s;
  }
  // 대기 띠 (지평선 위아래) : 태양 쪽 주황 → 먼 쪽 청록
  float far = smoothstep(.05, 1.2, abs(p.x - sun.x));
  vec3 atm = mix(vec3(1., .5, .16), vec3(.25, .65, 1.), far);
  float band = exp(-abs(h) * (h > 0. ? 60. : 28.));
  col += atm * band * (.35 + 1.6 * exp(-sd * 2.)) * (1. - .5 * far);
  // 태양 : 심 · 번짐 · 빛살 · 가로 렌즈 빛줄
  float core = exp(-sd * 55.) * 4. + exp(-sd * 14.) * 1.2 + exp(-sd * 4.) * .35;
  float above = smoothstep(-.005, .03, -h);                       // 지평선 위만 (빛살 · 빛줄이 땅에 안 박히게)
  float rw = clamp(.5 + .5 * sin(atan(sp.y, sp.x) * 14. + time * .05), 0., 1.), rw2 = rw * rw, rw4 = rw2 * rw2; // pow 는 0 근처에서 화소가 깨져 곱셈으로
  float ray = rw4 * rw4 * rw2 * exp(-sd * 5.) * .3 * above;
  float streak = exp(-abs(sp.y) * 160.) * exp(-abs(sp.x) * 1.1) * 1.;
  col += vec3(1., .78, .45) * core + vec3(1., .7, .4) * ray + vec3(.55, .85, 1.) * streak;
  // 렌즈 고스트 (태양 → 화면 가운데 반대쪽)
  vec2 ctr = vec2(A * .5, .5); vec2 dir = ctr - sun;
  for (int k = 1; k <= 3; k++) { vec2 gp = sun + dir * (.6 + .45 * float(k)); float gd = length(p - gp);
    col += vec3(.3, .55, .9) * .05 * (1. - smoothstep(0., .06 + .03 * float(k), gd)); }

  col = aces(col * 1.15);
  vec2 vq = gl_FragCoord.xy / res - .5; col *= 1. - .55 * dot(vq, vq) * 1.6;   // 가장자리 어둡게
  col += (h21(gl_FragCoord.xy + fract(time) * 100.) - .5) * .018;               // 필름 알갱이
  gl_FragColor = vec4(col, 1.);
}`;
  function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(s); return s; }
  let pr;
  try { pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw gl.getProgramInfoLog(pr); } catch (e) { console.warn('배경 셰이더', e); return; }
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(pr, 'res'), uTime = gl.getUniformLocation(pr, 'time');
  function size() { // 화면 크기 × 배율 (무거운 셰이더라 낮춰 그림 , 화면이 부드럽게 늘려 줌)
    const k = innerWidth < 600 ? .5 : .62, w = Math.round(innerWidth * k), h = Math.round(innerHeight * k);
    cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); gl.uniform2f(uRes, w, h);
  }
  let last = 0; const t0 = performance.now();
  function draw(t) {
    if (!still) requestAnimationFrame(draw);
    if (t - last < 40) return; last = t;                                         // 초당 25 번
    gl.uniform1f(uTime, still ? 20 : (t - t0) / 1000 + 20); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { size(); last = 0; draw(performance.now()); }, 150); });
  size(); requestAnimationFrame(draw);
})();
