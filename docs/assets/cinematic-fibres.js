/* ==========================================================================
   Buwen's Space — Cinematic Scroll Fibres Engine (WebGL2 + 2D Fallback)
   Inspired by Motionsites Ambrel Energy Fibres · Bidirectional Scroll Story
   ========================================================================== */

(function () {
    "use strict";

    const trackEl = document.getElementById("cinemaTrack");
    const canvas = document.getElementById("cinemaCanvas");
    if (!trackEl || !canvas) return;

    const reducedMotion = Boolean(
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
    const isMobile = Boolean(
        (window.matchMedia && window.matchMedia("(hover: none) and (pointer: coarse)").matches) ||
        window.innerWidth <= 820
    );

    const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
    const lerp = (a, b, t) => a + (b - a) * t;
    const smoothstep = (e0, e1, x) => {
        const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
        return t * t * (3 - 2 * t);
    };

    /* ----------------------------------------------------------------------
       1. Fritsch–Carlson Monotone Cubic Keyframe Track (no overshoot)
       ---------------------------------------------------------------------- */
    function createTrack(pairs) {
        const n = pairs.length;
        const xs = pairs.map((p) => p[0]);
        const ys = pairs.map((p) => p[1]);
        if (n === 1) return () => ys[0];

        const m = new Array(n).fill(0);
        const dx = new Array(n - 1);
        const dy = new Array(n - 1);
        const s = new Array(n - 1);
        for (let i = 0; i < n - 1; i += 1) {
            dx[i] = xs[i + 1] - xs[i] || 1e-6;
            dy[i] = ys[i + 1] - ys[i];
            s[i] = dy[i] / dx[i];
        }
        // Flat tangents at both ends for gentle settle
        m[0] = 0;
        m[n - 1] = 0;
        for (let i = 1; i < n - 1; i += 1) {
            if (s[i - 1] * s[i] <= 0) {
                m[i] = 0;
            } else {
                const w1 = 2 * dx[i] + dx[i - 1];
                const w2 = dx[i] + 2 * dx[i - 1];
                m[i] = (w1 + w2) / (w1 / s[i - 1] + w2 / s[i]);
            }
        }
        for (let i = 0; i < n - 1; i += 1) {
            if (Math.abs(s[i]) < 1e-8) {
                m[i] = 0;
                m[i + 1] = 0;
            } else {
                const a = m[i] / s[i];
                const b = m[i + 1] / s[i];
                const h = a * a + b * b;
                if (h > 9) {
                    const t = 3 / Math.sqrt(h);
                    m[i] = t * a * s[i];
                    m[i + 1] = t * b * s[i];
                }
            }
        }
        return function evalTrack(x) {
            if (x <= xs[0]) return ys[0];
            if (x >= xs[n - 1]) return ys[n - 1];
            let lo = 0;
            let hi = n - 1;
            while (hi - lo > 1) {
                const mid = (lo + hi) >> 1;
                if (xs[mid] <= x) lo = mid;
                else hi = mid;
            }
            const h = xs[hi] - xs[lo] || 1e-6;
            const t = (x - xs[lo]) / h;
            const t2 = t * t;
            const t3 = t2 * t;
            return (
                (2 * t3 - 3 * t2 + 1) * ys[lo] +
                (t3 - 2 * t2 + t) * h * m[lo] +
                (-2 * t3 + 3 * t2) * ys[hi] +
                (t3 - t2) * h * m[hi]
            );
        };
    }

    // Piecewise-linear mapping: scroll units s (0..18) -> story time tau (3.2..22.6)
    // Balanced pacing across 250vh track so scenes cross-fade with zero empty gaps
    const S_MAP = [0, 4.5, 9.0, 13.5, 18.0];
    const T_MAP = [3.2, 8.0, 13.0, 18.0, 22.6];
    function scrollToTau(s) {
        if (s <= S_MAP[0]) return T_MAP[0];
        if (s >= S_MAP[S_MAP.length - 1]) return T_MAP[T_MAP.length - 1];
        for (let i = 0; i < S_MAP.length - 1; i += 1) {
            if (s <= S_MAP[i + 1]) {
                const u = (s - S_MAP[i]) / (S_MAP[i + 1] - S_MAP[i]);
                return lerp(T_MAP[i], T_MAP[i + 1], u);
            }
        }
        return T_MAP[T_MAP.length - 1];
    }

    function tauToScroll(tau) {
        if (tau <= T_MAP[0]) return S_MAP[0];
        if (tau >= T_MAP[T_MAP.length - 1]) return S_MAP[S_MAP.length - 1];
        for (let i = 0; i < T_MAP.length - 1; i += 1) {
            if (tau <= T_MAP[i + 1]) {
                const u = (tau - T_MAP[i]) / (T_MAP[i + 1] - T_MAP[i]);
                return lerp(S_MAP[i], S_MAP[i + 1], u);
            }
        }
        return S_MAP[S_MAP.length - 1];
    }

    // Choreography tracks — smooth, stepless evolution with zero abrupt spins or pops
    const trHeroDolly = createTrack([[3.2, 0.0], [4.5, 0.5], [6.5, 1.4], [9.0, 2.0], [12.0, 0.6]]);
    const trHeroYaw = createTrack([[3.2, 0.0], [5.8, 0.14], [9.0, 0.10], [12.5, 0.0]]);
    const trHeroDrop = createTrack([[3.2, 0.0], [6.0, 0.18], [9.5, 0.12], [12.5, 0.0]]);
    const trHeroWave = createTrack([[3.2, 0.03], [5.0, 0.12], [7.5, 0.18], [10.5, 0.10]]);
    const trHeroWallX = createTrack([[3.2, 0.49], [5.0, 0.52], [7.5, 0.58], [11.5, 0.90]]);
    const trHeroAlpha = createTrack([[3.2, 1.0], [6.8, 0.86], [9.6, 0.34], [12.2, 0.0]]);
    const trHeroShiftX = createTrack([[3.2, 0.0], [8.0, 0.04], [12.0, 0.40]]);
    const trHeroWallGlow = createTrack([[3.2, 0.32], [4.4, 0.92], [7.2, 0.72], [9.6, 0.0]]);
    const trBokehScroll = createTrack([[3.2, 1.0], [6.2, 0.0]]);

    const trBrushReveal = createTrack([[4.2, 0.0], [5.6, 0.35], [7.2, 0.78], [8.8, 1.0]]);
    const trBrushDroop = createTrack([[4.6, 1.85], [7.5, 1.35], [9.6, 0.48], [11.8, 0.10]]);
    const trBrushSpread = createTrack([[4.6, 1.0], [7.8, 1.35], [10.5, 1.88], [12.5, 2.05]]);
    const trBrushNodeX = createTrack([[4.2, 0.62], [7.5, 0.68], [10.2, 0.88], [12.8, 1.06]]);
    const trBrushNodeY = createTrack([[4.2, 0.50], [7.5, 0.46], [10.2, 0.34], [12.8, 0.22]]);
    const trBrushAlpha = createTrack([[4.2, 0.0], [5.8, 0.88], [10.0, 0.86], [12.2, 0.40], [14.2, 0.0]]);
    const trWall2X = createTrack([[8.0, 0.40], [9.6, 0.50], [11.4, 0.60], [13.2, 0.72]]);
    const trWall2Glow = createTrack([[8.0, 0.0], [9.4, 0.85], [11.5, 0.60], [13.2, 0.0]]);

    // Gentle wide morph from Beam -> Hourglass -> Tube with no abrupt snap around Scene 2 -> Scene 3
    const trBeamReveal = createTrack([[8.0, 0.0], [9.6, 0.52], [11.4, 1.0]]);
    const trBeamAnchorX = createTrack([[8.0, 0.54], [10.4, 0.56], [12.8, 0.50]]);
    const trBeamRoll = createTrack([[8.0, 0.0], [11.2, -0.32], [14.0, -0.78], [16.4, -1.15]]);
    const trMorphHourglass = createTrack([[10.4, 0.0], [12.4, 0.42], [14.4, 0.92], [15.4, 1.0]]);
    const trHourglassRadius = createTrack([[10.4, 0.48], [12.8, 0.84], [14.8, 1.12], [16.2, 1.02], [17.4, 0.06]]);
    const trHourglassTwist = createTrack([[10.8, 0.45], [13.2, 1.45], [15.4, 2.35], [17.4, 0.45]]);
    const trMorphTube = createTrack([[16.2, 0.0], [17.6, 1.0]]);
    const trTubeScale = createTrack([[16.2, 0.78], [17.4, 1.08], [18.4, 1.52], [19.2, 1.88]]);
    const trTubePushZ = createTrack([[16.2, 0.0], [17.4, 1.1], [18.4, 2.6], [19.2, 4.1]]);
    const trTubeTiltX = createTrack([[16.2, 0.0], [17.8, 0.42], [19.2, 0.82]]);
    const trBeamAlpha = createTrack([[8.0, 0.0], [10.4, 0.92], [17.8, 0.92], [19.1, 0.0]]);

    const trIrisAlpha = createTrack([[18.1, 0.0], [19.2, 0.95], [21.5, 0.88], [22.6, 0.74]]);
    const trIrisInner = createTrack([[18.1, 0.02], [19.2, 0.12], [20.6, 0.28], [22.6, 0.36]]);
    const trIrisOuter = createTrack([[18.1, 0.08], [19.2, 0.34], [20.6, 0.84], [22.6, 1.02]]);
    const trIrisTilt = createTrack([[18.1, 0.78], [20.6, 0.48], [22.6, 0.42]]);
    const trIrisY = createTrack([[18.1, 0.48], [20.8, 0.34], [22.6, 0.28]]);

    /* ----------------------------------------------------------------------
       2. Text Scramble Decoder (Safe for CJK + Latin)
       ---------------------------------------------------------------------- */
    const SCRAMBLE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/·+*—";
    const scrambleItems = Array.from(document.querySelectorAll("[data-scramble]")).map((el) => {
        const original = el.dataset.scrambleText || el.textContent || "";
        el.dataset.scrambleText = original;
        return { el, original, lastProgress: -1 };
    });

    function applyScramble(item, progress) {
        if (reducedMotion) {
            if (item.lastProgress !== 1) {
                item.el.textContent = item.original;
                item.lastProgress = 1;
            }
            return;
        }
        const p = clamp(progress, 0, 1);
        if (Math.abs(p - item.lastProgress) < 0.015 && p > 0 && p < 1) return;
        if (p === item.lastProgress) return;
        item.lastProgress = p;

        if (p >= 0.995) {
            item.el.textContent = item.original;
            return;
        }
        if (p <= 0.005) {
            item.el.textContent = item.original;
            return;
        }

        const chars = Array.from(item.original);
        const len = chars.length;
        const resolvedCount = Math.floor(p * len);
        let out = "";
        for (let i = 0; i < len; i += 1) {
            const ch = chars[i];
            if (ch === " " || ch === "\n" || ch === "。" || ch === "，") {
                out += ch;
            } else if (i < resolvedCount) {
                out += ch;
            } else if (i < resolvedCount + 4) {
                const idx = Math.floor((Math.sin(i * 19.3 + p * 83.7) * 0.5 + 0.5) * SCRAMBLE_CHARS.length);
                out += SCRAMBLE_CHARS[idx % SCRAMBLE_CHARS.length];
            } else {
                out += ch;
            }
        }
        item.el.textContent = out;
    }

    /* ----------------------------------------------------------------------
       3. Scene DOM Elements & Chapter Rail Navigation
       ---------------------------------------------------------------------- */
    const scenes = {
        s1: document.querySelector('[data-scene="1"]'),
        s2: document.querySelector('[data-scene="2"]'),
        s3: document.querySelector('[data-scene="3"]'),
    };
    const scrollHint = document.getElementById("cinemaScrollHint");
    const workspaceDeck = document.getElementById("workspaceDeck");
    const rail = document.getElementById("cinemaRail");
    const railFill = document.getElementById("cinemaRailFill");
    const railButtons = Array.from(document.querySelectorAll("[data-rail-tau]"));
    const headerWrap = document.querySelector(".topbar-wrap");

    // Keep layers promoted continuously without toggling `visibility` (prevents mobile compositor layer churn)
    function setSceneVisibility(el, opacity, offsetY, scale = 1) {
        if (!el) return;
        const o = clamp(opacity, 0, 1);
        el.style.opacity = o.toFixed(3);
        el.style.transform = `translate3d(0, ${offsetY.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
        const interactive = o > 0.18;
        if (el._interactive !== interactive) {
            el._interactive = interactive;
            el.style.pointerEvents = interactive ? "auto" : "none";
        }
    }

    function scrollToTauSmooth(targetTau) {
        const s = tauToScroll(targetTau);
        const scrollable = Math.max(1, trackEl.offsetHeight - window.innerHeight);
        const trackTop = trackEl.getBoundingClientRect().top + window.scrollY;
        const targetY = trackTop + (s / 18) * scrollable;
        window.scrollTo({ top: Math.max(0, targetY), behavior: reducedMotion ? "auto" : "smooth" });
    }

    railButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            const target = btn.dataset.railTau;
            if (target === "workspace") {
                const ws = document.getElementById("workspace");
                if (ws) ws.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
                return;
            }
            const t = Number(target);
            if (Number.isFinite(t)) scrollToTauSmooth(t);
        });
    });

    document.querySelectorAll("[data-jump-posts]").forEach((el) => {
        el.addEventListener("click", (e) => {
            e.preventDefault();
            const target = document.getElementById("workspace") || document.getElementById("posts");
            if (target) target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
        });
    });

    function sceneScrambleFactor(el, tau, startTau, endTau) {
        if (!el) return;
        const p = clamp((tau - startTau) / (endTau - startTau || 1e-6), 0, 1);
        scrambleItems.forEach((item) => {
            if (el.contains(item.el)) applyScramble(item, p);
        });
    }

    // Smooth stepless bell-curve opacity + continuous gentle parallax drift (zero hard stops or snaps)
    function updateDom(tau, introSec, outsideRatio, goalScroll) {
        // Scene 1: Hero — continuous gentle lift as user scrolls away (τ 3.2 -> 8.6)
        const s1Prog = clamp((tau - 3.2) / 5.4, 0, 1);
        const s1Exit = smoothstep(5.4, 8.6, tau);
        setSceneVisibility(scenes.s1, 1 - s1Exit, -s1Prog * 96, 1 - s1Exit * 0.02);

        // Scene 2: Research & AI Workflow — continuous upward glide (6.8..9.2 -> 11.4..13.6)
        const s2In = smoothstep(6.8, 9.2, tau);
        const s2Out = smoothstep(11.4, 13.6, tau);
        const s2Op = s2In * (1 - s2Out);
        const s2Life = clamp((tau - 6.8) / (13.6 - 6.8), 0, 1);
        const s2Y = lerp(52, -62, s2Life);
        setSceneVisibility(scenes.s2, s2Op, s2Y, lerp(0.985, 1.0, s2In) * lerp(1.0, 0.985, s2Out));

        // Scene 3: Long-Termism & Clarity — rises cleanly from below as Scene 2 glides up & out (12.6..14.8 -> 17.4..19.8)
        const s3In = smoothstep(12.6, 14.8, tau);
        const s3Out = smoothstep(17.4, 19.8, tau);
        const s3Op = s3In * (1 - s3Out);
        const s3Life = clamp((tau - 12.6) / (19.8 - 12.6), 0, 1);
        const s3Y = lerp(56, -54, s3Life);
        setSceneVisibility(scenes.s3, s3Op, s3Y, lerp(0.985, 1.0, s3In) * lerp(1.0, 0.985, s3Out));

        // Scroll cue fades after initial scroll
        if (scrollHint) {
            const cueOp = 1 - smoothstep(0.05, 1.35, goalScroll);
            scrollHint.style.opacity = cueOp.toFixed(3);
            scrollHint.style.transform = `translate3d(-50%, ${((1 - cueOp) * 14).toFixed(1)}px, 0)`;
        }

        // Workspace Deck 3D perspective lift rising seamlessly right behind Scene 3
        // On mobile, skip giant-layer rotateX to keep touch momentum silky smooth
        if (workspaceDeck) {
            if (isMobile || reducedMotion || tau >= 21.8 || outsideRatio > 0.02) {
                if (workspaceDeck.style.transform !== "") workspaceDeck.style.transform = "";
                if (workspaceDeck.style.opacity !== "1") workspaceDeck.style.opacity = "1";
            } else {
                const lift = smoothstep(18.2, 21.8, tau);
                const rotX = lerp(10, 0, lift);
                const transY = lerp(36, 0, lift);
                workspaceDeck.style.opacity = lerp(0.78, 1, lift).toFixed(3);
                workspaceDeck.style.transform = `perspective(1400px) rotateX(${rotX.toFixed(2)}deg) translate3d(0, ${transY.toFixed(1)}px, 0)`;
            }
        }

        // Chapter rail progress + active state (desktop only)
        if (rail && !isMobile) {
            const pct = clamp(goalScroll / 18, 0, 1);
            if (railFill) railFill.style.transform = `scaleY(${pct.toFixed(4)})`;
            const activeKey =
                outsideRatio > 0.02 || tau >= 19.0 ? "workspace" :
                tau >= 13.0 ? "16.0" :
                tau >= 7.2 ? "10.2" : "3.2";
            railButtons.forEach((btn) => {
                btn.classList.toggle("is-active", btn.dataset.railTau === activeKey);
            });
            const hideRail = outsideRatio > 0.02 || tau >= 19.8;
            rail.classList.toggle("is-hidden", hideRail);
            rail.classList.remove("is-dimmed");
        }

        // Topbar adapts once past the hero cinema stage (only touch classList when state flips)
        if (headerWrap) {
            const scrolled = window.scrollY > 40;
            const inWs = outsideRatio > 0.04 || tau > 19.6;
            if (headerWrap._scrolled !== scrolled) {
                headerWrap._scrolled = scrolled;
                headerWrap.classList.toggle("is-scrolled", scrolled);
            }
            if (headerWrap._inWs !== inWs) {
                headerWrap._inWs = inWs;
                headerWrap.classList.toggle("in-workspace", inWs);
            }
        }
    }

    /* ----------------------------------------------------------------------
       4. WebGL2 Energy Fibres Renderer + Separable 9-Tap Bloom
       ---------------------------------------------------------------------- */
    function initWebGL2() {
        const gl = canvas.getContext("webgl2", {
            alpha: false,
            antialias: false,
            depth: false,
            stencil: false,
            powerPreference: "high-performance",
        });
        if (!gl) return null;

        const hasFloat = !isMobile && Boolean(gl.getExtension("EXT_color_buffer_float"));
        if (hasFloat) gl.getExtension("OES_texture_float_linear");
        // Mobile draws directly to default screen framebuffer in a single pass (0 FBO overhead, 0 texture readback)
        const useFbo = !isMobile;
        const useBloom = !isMobile;
        const ARC_STEPS = isMobile ? 8 : 16;

        function compile(type, src) {
            const sh = gl.createShader(type);
            gl.shaderSource(sh, src);
            gl.compileShader(sh);
            if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
                console.warn("[cinematic-fibres] shader error:", gl.getShaderInfoLog(sh));
                gl.deleteShader(sh);
                return null;
            }
            return sh;
        }

        function link(vsSrc, fsSrc) {
            const vs = compile(gl.VERTEX_SHADER, vsSrc);
            const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
            if (!vs || !fs) return null;
            const p = gl.createProgram();
            gl.attachShader(p, vs);
            gl.attachShader(p, fs);
            gl.linkProgram(p);
            if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
                console.warn("[cinematic-fibres] link error:", gl.getProgramInfoLog(p));
                gl.deleteProgram(p);
                return null;
            }
            return p;
        }

        // Shared strand vertex + fragment shader (mode 0 = Hero/Brush Fan, mode 1 = Beam->Hourglass->Tube, mode 2 = Iris)
        const strandVS = `#version 300 es
        precision highp float;

        layout(location = 0) in vec2 aQuad;     // x: arc 0..1, y: side -1..1
        layout(location = 1) in vec4 aSeed1;
        layout(location = 2) in vec4 aSeed2;

        uniform vec2 uRes;
        uniform float uDpr;
        uniform float uTime;
        uniform float uMode;
        uniform float uReveal;
        uniform float uDensity;
        uniform float uSpread;
        uniform float uDroop;
        uniform float uWaveAmp;
        uniform float uAlpha;
        uniform float uWidth;
        uniform float uFocus;
        uniform float uDof;
        uniform float uDolly;
        uniform float uYaw;
        uniform vec2 uOrigin;       // screen coords 0..1
        uniform float uLength;
        uniform float uWallX;
        uniform float uWallSoft;
        uniform float uMorphHG;
        uniform float uHGRadius;
        uniform float uHGTwist;
        uniform float uMorphTube;
        uniform float uTubeScale;
        uniform float uTubePushZ;
        uniform float uTubeTiltX;
        uniform float uRoll;
        uniform float uIrisIn;
        uniform float uIrisOut;
        uniform float uIrisTilt;
        uniform vec2 uPointer;      // normalized -1..1
        uniform float uPortrait;

        out float vSide;
        out float vArc;
        out float vAlpha;
        out float vSoftness;
        out vec3 vTint;

        const float PI = 3.14159265;
        const float FOV = 0.52359877; // 30 deg

        vec3 evalCatmullRom(float t) {
            // Looping glossy ribbon path sweeping across the frame
            float u = t * 2.0 - 1.0;
            float x = u * 2.35 + sin(t * PI * 2.0 + 0.5) * 0.42;
            float y = sin(t * PI * 2.0 - 0.65) * 0.72 + cos(t * PI * 3.0) * 0.16;
            float z = cos(t * PI * 2.0) * 0.55 - 0.35 + u * 0.45;
            return vec3(x, y, z);
        }

        vec3 rotateY(vec3 p, float a) {
            float c = cos(a); float s = sin(a);
            return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
        }
        vec3 rotateX(vec3 p, float a) {
            float c = cos(a); float s = sin(a);
            return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
        }
        vec3 rotateZ(vec3 p, float a) {
            float c = cos(a); float s = sin(a);
            return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
        }

        vec3 evalPoint(float u, out float edgeFade, out float tubeShade) {
            float aspect = uRes.x / max(uRes.y, 1.0);
            float HH = 6.0 * tan(FOV * 0.5);
            float HW = HH * aspect;
            edgeFade = 1.0;
            tubeShade = 1.0;

            if (uMode < 0.5) {
                // Mode 0: Hero Fan / Node Brush integrating heading along arc
                float ox = (uOrigin.x - 0.5) * 2.0 * HW;
                float oy = (0.5 - uOrigin.y) * 2.0 * HH;
                float sLen = uLength * HW * (0.86 + 0.28 * aSeed2.x) * (uPortrait > 0.5 ? 1.38 : 1.0);

                // Angle distribution slightly denser near outer bands
                float rawAng = aSeed1.x * 2.0 - 1.0;
                float curvedAng = sign(rawAng) * pow(abs(rawAng), 0.82);
                // Soft layer snapping for sculptural silk ribbons
                float snapped = floor((curvedAng * 0.5 + 0.5) * 7.0 + 0.5) / 7.0 * 2.0 - 1.0;
                float theta0 = mix(curvedAng, snapped, 0.52) * uSpread * (uPortrait > 0.5 ? 0.72 : 1.0);

                float curl = (aSeed1.w - 0.5) * 0.35;
                float freq = 1.6 + aSeed2.y * 2.0;
                float phase = aSeed2.w * 6.28318;
                float speed = 0.65 + aSeed2.z * 0.8;

                float arc = u * clamp(uReveal, 0.0, 1.0);
                float ds = (arc * sLen) / ${ARC_STEPS}.0;
                float x = 0.0;
                float y = 0.0;
                float z = 0.0;
                float az = (aSeed1.z - 0.5) * 1.15;

                for (int i = 0; i < ${ARC_STEPS}; i++) {
                    float f = (float(i) + 0.5) / ${ARC_STEPS}.0;
                    float sd = f * arc;
                    float bend = mix(1.0 - exp(-sd * 4.2), 1.0 - exp(-sd * sd * 7.5), aSeed1.y);
                    float waveFade = smoothstep(0.0, 0.34, sd);
                    float wave = sin(sd * freq * 3.1 + phase - uTime * speed * 1.35) * uWaveAmp * waveFade;
                    float ptrInfluence = uPointer.y * 0.10 * waveFade;
                    float heading = theta0 * bend + curl * sd * sd - uDroop * sd * sd * 0.55 + wave + ptrInfluence;
                    heading = max(heading, -1.60);
                    x -= cos(heading) * ds;
                    y += sin(heading) * ds;
                    z += sin(az) * ds * 0.34 * bend;
                }

                vec3 p = vec3(ox + x, oy + y, z);
                p = rotateY(p - vec3(ox, oy, 0.0), uYaw) + vec3(ox, oy, 0.0);
                p.z += uDolly;

                // Soft ragged wall dimming left of wallX
                float screenX = p.x / (2.0 * max(HW * (6.0 - p.z) / 6.0, 0.1)) + 0.5;
                float ragged = uWallX + (aSeed1.w - 0.5) * 0.042;
                float behindWall = smoothstep(ragged + uWallSoft, ragged - uWallSoft, screenX);
                edgeFade = mix(1.0, 0.24, behindWall);
                return p;
            }

            if (uMode < 1.5) {
                // Mode 1: Beam -> Ruled Hourglass -> Catmull-Rom Satin Tube
                float idx72 = floor(aSeed1.x * 72.0) / 72.0;
                float ang = mix(aSeed1.x, idx72, smoothstep(0.15, 0.85, uMorphHG)) * 6.283185;
                float ph = ang;

                // Beam / Horn
                float bx = (u - 0.5) * 2.0 * HW * (uPortrait > 0.5 ? 0.92 : 1.02) * clamp(uReveal, 0.0, 1.0);
                float hornR = mix(0.05, 0.42, pow(abs(u - 0.5) * 2.0, 1.5)) * (0.75 + 0.5 * aSeed1.z);
                vec3 pBeam = vec3(
                    bx + (uOrigin.x - 0.5) * HW * 0.55,
                    sin(ang) * hornR + sin(u * 4.2 + uTime * 1.1 + aSeed2.w * 6.28) * 0.04,
                    cos(ang) * hornR
                );
                pBeam = rotateZ(pBeam, uRoll);

                // Ruled Hourglass: straight lines connecting two twisted rings
                float rHG = uHGRadius * (0.94 + 0.12 * aSeed1.y) * (uPortrait > 0.5 ? 0.62 : 0.86);
                vec3 aRing = vec3(cos(ang) * rHG, -1.08 * (uPortrait > 0.5 ? 0.68 : 0.92), sin(ang) * rHG);
                vec3 bRing = vec3(cos(ang + uHGTwist) * rHG, 1.08 * (uPortrait > 0.5 ? 0.68 : 0.92), sin(ang + uHGTwist) * rHG);
                vec3 pHG = mix(aRing, bRing, u);
                pHG = rotateX(pHG, 0.22);
                pHG = rotateZ(pHG, uRoll * 0.15 + 0.08 * sin(uTime * 0.55));

                vec3 p = mix(pBeam, pHG, uMorphHG);

                // Catmull-Rom Satin Tube flying past the lens
                vec3 center = evalCatmullRom(u);
                vec3 tang = normalize(evalCatmullRom(min(1.0, u + 0.015)) - evalCatmullRom(max(0.0, u - 0.015)));
                vec3 up = vec3(0.0, 1.0, 0.0);
                vec3 right = normalize(cross(up, tang));
                vec3 orthoUp = normalize(cross(tang, right));
                float tubeR = 0.068 * (0.85 + 0.35 * aSeed2.x);
                vec3 pTube = center + (right * cos(ph) + orthoUp * sin(ph)) * tubeR;
                pTube = rotateX(pTube * uTubeScale, uTubeTiltX);
                pTube.z += uTubePushZ;

                p = mix(p, pTube, uMorphTube);
                float rim = pow(abs(cos(ph)), 2.0);
                tubeShade = mix(1.0, mix(0.14, 1.55, rim), uMorphTube);
                return p;
            }

            // Mode 2: Radial Iris fibres opening behind Workspace
            float ang = aSeed1.x * 6.283185 + sin(uTime * 0.32 + aSeed2.w * 6.28) * 0.04;
            float lenScale = (0.86 + 0.24 * aSeed1.y) * (uPortrait > 0.5 ? 0.66 : 1.0);
            float r0 = uIrisIn * lenScale;
            float r1 = uIrisOut * lenScale;
            float r = mix(r0, r1, u);
            vec3 p = vec3(cos(ang) * r * 1.15, sin(ang) * r * 0.92, -r * 0.32);
            p = rotateX(p, uIrisTilt);
            p.x += (uOrigin.x - 0.5) * 2.0 * HW;
            p.y += (0.5 - uOrigin.y) * 2.0 * HH;
            tubeShade = mix(1.22, 0.68, u);
            return p;
        }

        void main() {
            // Density mask so intro fills strands smoothly from 30% -> 100%
            if (aSeed2.w > uDensity) {
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                vAlpha = 0.0;
                return;
            }

            float u = aQuad.x;
            float side = aQuad.y;
            float edgeFade = 1.0;
            float tubeShade = 1.0;
            float edgeFadeN = 1.0;
            float tubeShadeN = 1.0;

            vec3 p = evalPoint(u, edgeFade, tubeShade);
            float du = 0.018;
            vec3 pNext = evalPoint(min(1.0, u + du), edgeFadeN, tubeShadeN);
            vec3 pPrev = ${isMobile ? "p" : "evalPoint(max(0.0, u - du), edgeFadeN, tubeShadeN)"};

            float w = max(6.0 - p.z, 0.45);
            float wNext = max(6.0 - pNext.z, 0.45);
            float wPrev = max(6.0 - pPrev.z, 0.45);

            float tanHalf = tan(FOV * 0.5);
            float aspect = uRes.x / max(uRes.y, 1.0);

            vec2 ndc = vec2(p.x / (w * tanHalf * aspect), p.y / (w * tanHalf));
            vec2 ndcNext = vec2(pNext.x / (wNext * tanHalf * aspect), pNext.y / (wNext * tanHalf));
            vec2 ndcPrev = vec2(pPrev.x / (wPrev * tanHalf * aspect), pPrev.y / (wPrev * tanHalf));

            vec2 dir = (ndcNext - ndcPrev) * uRes;
            float dLen = max(length(dir), 0.0001);
            vec2 normalPx = vec2(-dir.y, dir.x) / dLen;

            // Optical shallow depth-of-field modeling: sharp focal strands + gently defocused background/foreground strands
            float baseWidth = uWidth * uDpr * (6.0 / w) * (0.68 + 0.72 * aSeed1.y);
            float depthBlur = abs(w - uFocus) * uDof * uDpr;
            // Subtle micro-bokeh layer (~38% of strands softly defocused for cinematic depth)
            float layerBlur = smoothstep(0.58, 1.0, aSeed2.y) * 2.6 * uDpr;
            float microSoft = 0.65 * uDpr;
            float finalWidth = clamp(baseWidth + depthBlur + layerBlur + microSoft, 2.2 * uDpr, 24.0 * uDpr);
            float dofAlpha = pow(baseWidth / max(finalWidth, baseWidth), 0.72);
            float blurNorm = clamp((depthBlur + layerBlur) / max(finalWidth, 1.0), 0.0, 1.0);

            vec2 offsetNdc = normalPx * side * (finalWidth / uRes) * 2.0;
            gl_Position = vec4(ndc + offsetNdc, 0.0, 1.0);

            float tipFade = smoothstep(0.0, 0.04, u) * smoothstep(1.0, 0.92, u);
            vSide = side;
            vArc = u;
            vSoftness = blurNorm;
            vAlpha = uAlpha * tipFade * edgeFade * tubeShade * dofAlpha * (0.54 + 0.62 * aSeed1.z);

            // Refined warm gold spectrum with silky champagne highlights
            vec3 cHot = vec3(0.98, 0.88, 0.68);
            vec3 cGold = vec3(0.88, 0.64, 0.22);
            vec3 cDeep = vec3(0.50, 0.26, 0.08);
            vec3 cWarm = vec3(0.95, 0.78, 0.42);
            vec3 grad = mix(cHot, mix(cGold, cDeep, smoothstep(0.35, 1.0, u)), smoothstep(0.02, 0.65, u));
            float hiPick = smoothstep(0.84, 0.98, aSeed2.z);
            vTint = mix(grad, cWarm, hiPick * 0.48);
        }`;

        const strandFS = `#version 300 es
        precision highp float;
        in float vSide;
        in float vArc;
        in float vAlpha;
        in float vSoftness;
        in vec3 vTint;
        uniform float uDirectLight;
        uniform float uDirectDim;
        out vec4 fragColor;

        void main() {
            float x = abs(vSide);
            // Anti-aliased optical envelope: smooth edge rolloff eliminates sub-pixel jaggedness
            float env = smoothstep(1.0, 0.06, x);
            float halo = exp(-x * x * mix(3.4, 1.65, vSoftness)) * env;
            float core = exp(-x * x * mix(9.5, 3.2, vSoftness)) * env;
            float intensity = (halo * 0.46 + core * 0.88) * vAlpha * uDirectDim;
            if (uDirectLight > 0.5) {
                vec3 ink = mix(vec3(0.84, 0.64, 0.28), vec3(0.62, 0.40, 0.11), core);
                fragColor = vec4(ink, clamp(intensity * 0.62, 0.0, 0.76));
            } else {
                vec3 col = vTint * intensity + vec3(0.98, 0.94, 0.84) * core * vAlpha * uDirectDim * (0.36 * (1.0 - vSoftness * 0.5));
                fragColor = vec4(col, 1.0);
            }
        }`;

        // Glowing particle wall & soft bokeh discs
        const particleVS = `#version 300 es
        precision highp float;

        layout(location = 0) in vec4 aSeed;
        uniform vec2 uRes;
        uniform float uDpr;
        uniform float uTime;
        uniform float uAlpha;
        uniform float uWallX;
        uniform float uBokeh;
        uniform float uPortrait;

        out float vAlpha;
        out float vIsBokeh;
        out vec3 vColor;

        void main() {
            float y = aSeed.x * 1.92 - 0.96;
            float drift = sin(uTime * (0.28 + aSeed.z * 0.25) + aSeed.w * 6.28318) * 0.032;
            float x;
            float size;
            float a;
            if (uBokeh > 0.5) {
                float sx = fract(aSeed.y - uTime * 0.009 * (0.4 + aSeed.z));
                x = sx * 2.1 - 1.05;
                y += cos(uTime * 0.22 + aSeed.w * 6.28) * 0.04;
                size = (18.0 + aSeed.z * aSeed.z * 115.0) * uDpr * (uPortrait > 0.5 ? 0.65 : 1.0);
                a = uAlpha * (0.14 + 0.16 * aSeed.w);
                vIsBokeh = 1.0;
            } else {
                float ragged = (uWallX * 2.0 - 1.0) + (aSeed.y - 0.5) * 0.14 + drift;
                x = ragged;
                float isBig = step(0.92, aSeed.w);
                size = mix(3.0 + aSeed.z * aSeed.z * 9.0, 42.0 + aSeed.z * 48.0, isBig) * uDpr;
                float twinkle = 0.65 + 0.35 * sin(uTime * 2.2 + aSeed.w * 28.0);
                a = uAlpha * mix(0.68, 0.18, isBig) * twinkle;
                vIsBokeh = isBig;
            }
            gl_Position = vec4(x, y, 0.0, 1.0);
            gl_PointSize = clamp(size, 2.0, 128.0);
            vAlpha = a;
            vColor = vec3(0.94, 0.74, 0.34);
        }`;

        const particleFS = `#version 300 es
        precision highp float;
        in float vAlpha;
        in float vIsBokeh;
        in vec3 vColor;
        uniform float uDirectLight;
        uniform float uDirectDim;
        out vec4 fragColor;

        void main() {
            vec2 p = gl_PointCoord * 2.0 - 1.0;
            float r = length(p);
            if (r > 1.0) discard;
            float glow = vIsBokeh > 0.5
                ? smoothstep(1.0, 0.18, r) * 0.55
                : exp(-r * r * 5.2) + exp(-r * r * 16.0) * 0.75;
            float a = glow * vAlpha * uDirectDim;
            if (uDirectLight > 0.5) {
                fragColor = vec4(vec3(0.76, 0.54, 0.20), clamp(a * 0.48, 0.0, 0.65));
            } else {
                fragColor = vec4(vColor * a, 1.0);
            }
        }`;

        // Fullscreen quad vertex shader for blur & composite
        const fullVS = `#version 300 es
        precision highp float;
        const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
        out vec2 vUv;
        void main() {
            vec2 pos = P[gl_VertexID];
            vUv = pos * 0.5 + 0.5;
            gl_Position = vec4(pos, 0.0, 1.0);
        }`;

        const blurFS = `#version 300 es
        precision highp float;
        in vec2 vUv;
        uniform sampler2D uTex;
        uniform vec2 uStep;
        out vec4 fragColor;

        void main() {
            vec3 sum = texture(uTex, vUv).rgb * 0.227027;
            sum += texture(uTex, vUv + uStep * 1.384615).rgb * 0.316216;
            sum += texture(uTex, vUv - uStep * 1.384615).rgb * 0.316216;
            sum += texture(uTex, vUv + uStep * 3.230769).rgb * 0.070270;
            sum += texture(uTex, vUv - uStep * 3.230769).rgb * 0.070270;
            fragColor = vec4(sum, 1.0);
        }`;

        const compositeFS = `#version 300 es
        precision highp float;
        in vec2 vUv;
        uniform sampler2D uSharp;
        uniform sampler2D uBloom;
        uniform float uBloomWeight;
        uniform float uLight;
        uniform float uDim;
        uniform vec2 uRes;
        out vec4 fragColor;

        void main() {
            vec3 sharp = texture(uSharp, vUv).rgb;
            vec3 bloom = uBloomWeight > 0.001 ? texture(uBloom, vUv).rgb * uBloomWeight : vec3(0.0);
            vec3 hdr = (sharp + bloom) * uDim;
            vec3 mapped = 1.0 - exp(-hdr * 0.96);

            // Dark mode: warm obsidian stage (#0b0805)
            vec3 stageDark = vec3(0.043, 0.031, 0.020);
            float vig = smoothstep(1.38, 0.28, length((vUv - 0.5) * vec2(1.15, 1.05)));
            vec3 colDark = stageDark * (0.78 + 0.22 * vig) + mapped;

            // Light mode: warm xuan-paper (#f6f2eb) with luminous champagne-gold & amber silk
            vec3 stageLight = vec3(0.965, 0.949, 0.922);
            float energy = clamp(dot(mapped, vec3(0.38, 0.44, 0.18)) * 1.32, 0.0, 1.0);
            vec3 inkAmber = vec3(0.68, 0.45, 0.14);
            vec3 inkChampagne = vec3(0.85, 0.66, 0.32);
            vec3 tint = mix(inkChampagne, inkAmber, smoothstep(0.12, 0.85, energy));
            vec3 colLight = mix(stageLight, tint, energy * 0.48);

            vec3 col = mix(colDark, colLight, uLight);
            float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
            col += (dither - 0.5) / 255.0;
            fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }`;

        const progStrand = link(strandVS, strandFS);
        const progParticle = link(particleVS, particleFS);
        const progBlur = link(fullVS, blurFS);
        const progComp = link(fullVS, compositeFS);
        if (!progStrand || !progParticle || !progBlur || !progComp) return null;

        // Build strand ribbon strip geometry (crisp curved arcs on both desktop & mobile)
        const SEGS = isMobile ? 36 : 72;
        const quadVerts = new Float32Array((SEGS + 1) * 4);
        for (let i = 0; i <= SEGS; i += 1) {
            const u = i / SEGS;
            quadVerts[i * 4] = u;
            quadVerts[i * 4 + 1] = -1;
            quadVerts[i * 4 + 2] = u;
            quadVerts[i * 4 + 3] = 1;
        }
        const quadVbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
        gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);

        // Deterministic PRNG for clean repeatable fibres
        let seedState = 20261230;
        function rand() {
            seedState = (seedState * 1664525 + 1013904223) >>> 0;
            return seedState / 4294967296;
        }

        function makeStrandVao(count) {
            const vao = gl.createVertexArray();
            gl.bindVertexArray(vao);
            gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
            gl.enableVertexAttribArray(0);
            gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

            const s1 = new Float32Array(count * 4);
            const s2 = new Float32Array(count * 4);
            for (let i = 0; i < count * 4; i += 1) {
                s1[i] = rand();
                s2[i] = rand();
            }
            const b1 = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, b1);
            gl.bufferData(gl.ARRAY_BUFFER, s1, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(1);
            gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
            gl.vertexAttribDivisor(1, 1);

            const b2 = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, b2);
            gl.bufferData(gl.ARRAY_BUFFER, s2, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(2);
            gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
            gl.vertexAttribDivisor(2, 1);

            gl.bindVertexArray(null);
            return { vao, count };
        }

        function makeParticleVao(count) {
            const vao = gl.createVertexArray();
            gl.bindVertexArray(vao);
            const data = new Float32Array(count * 4);
            for (let i = 0; i < count * 4; i += 1) data[i] = rand();
            const buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(0);
            gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
            gl.bindVertexArray(null);
            return { vao, count };
        }

        const heroFan = makeStrandVao(isMobile ? 96 : 260);
        const brushFan = makeStrandVao(isMobile ? 104 : 320);
        const beamGroup = makeStrandVao(isMobile ? 84 : 216);
        const irisGroup = makeStrandVao(isMobile ? 168 : 520);
        const wallBeads1 = makeParticleVao(isMobile ? 72 : 240);
        const wallBeads2 = makeParticleVao(isMobile ? 56 : 180);
        const bokehDots = makeParticleVao(isMobile ? 10 : 28);
        const emptyVao = gl.createVertexArray();

        // FBO helper
        function makeFbo(w, h) {
            const tex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, tex);
            const internalFmt = hasFloat ? gl.RGBA16F : gl.RGBA8;
            const type = hasFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
            gl.texImage2D(gl.TEXTURE_2D, 0, internalFmt, w, h, 0, gl.RGBA, type, null);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            const fbo = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
            const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            return ok ? { fbo, tex, w, h } : null;
        }

        let sceneFbo = null;
        let bloomA = null;
        let bloomB = null;
        let cssW = 0;
        let cssH = 0;
        let dpr = 1;

        function resize(force) {
            const nextW = Math.max(1, window.innerWidth);
            const nextH = Math.max(1, window.innerHeight);
            // Ignore small mobile browser address-bar height jitters so scrolling never stalls on FBO realloc
            if (!force && isMobile && cssW === nextW && Math.abs(nextH - cssH) < 160) {
                return;
            }
            cssW = nextW;
            cssH = nextH;
            // High-clarity DPR: crisp retina fibres without pixelated aliasing
            dpr = isMobile
                ? Math.min(window.devicePixelRatio || 1, 1.5)
                : Math.min(window.devicePixelRatio || 1, 2.0);
            const rw = Math.max(2, Math.floor(cssW * dpr));
            const rh = Math.max(2, Math.floor(cssH * dpr));
            canvas.width = rw;
            canvas.height = rh;

            [sceneFbo, bloomA, bloomB].forEach((f) => {
                if (f) {
                    gl.deleteFramebuffer(f.fbo);
                    gl.deleteTexture(f.tex);
                }
            });
            if (useFbo) {
                sceneFbo = makeFbo(rw, rh);
                if (useBloom) {
                    // Half-res separable bloom for velvety micro-bokeh glow without blocky artifacts
                    const bw = Math.max(2, Math.floor(rw * 0.5));
                    const bh = Math.max(2, Math.floor(rh * 0.5));
                    bloomA = makeFbo(bw, bh);
                    bloomB = makeFbo(bw, bh);
                } else {
                    bloomA = null;
                    bloomB = null;
                }
            } else {
                sceneFbo = null;
                bloomA = null;
                bloomB = null;
            }
        }

        resize(true);
        window.addEventListener("resize", () => resize(false), { passive: true });
        if (useFbo && (!sceneFbo || (useBloom && (!bloomA || !bloomB)))) return null;

        // Cache uniform locations
        const U = {};
        [
            "uRes", "uDpr", "uTime", "uMode", "uReveal", "uDensity", "uSpread",
            "uDroop", "uWaveAmp", "uAlpha", "uWidth", "uFocus", "uDof",
            "uDolly", "uYaw", "uOrigin", "uLength", "uWallX", "uWallSoft",
            "uMorphHG", "uHGRadius", "uHGTwist", "uMorphTube", "uTubeScale",
            "uTubePushZ", "uTubeTiltX", "uRoll", "uIrisIn", "uIrisOut",
            "uIrisTilt", "uPointer", "uPortrait", "uDirectLight", "uDirectDim"
        ].forEach((n) => { U[n] = gl.getUniformLocation(progStrand, n); });

        const PU = {
            uRes: gl.getUniformLocation(progParticle, "uRes"),
            uDpr: gl.getUniformLocation(progParticle, "uDpr"),
            uTime: gl.getUniformLocation(progParticle, "uTime"),
            uAlpha: gl.getUniformLocation(progParticle, "uAlpha"),
            uWallX: gl.getUniformLocation(progParticle, "uWallX"),
            uBokeh: gl.getUniformLocation(progParticle, "uBokeh"),
            uPortrait: gl.getUniformLocation(progParticle, "uPortrait"),
            uDirectLight: gl.getUniformLocation(progParticle, "uDirectLight"),
            uDirectDim: gl.getUniformLocation(progParticle, "uDirectDim"),
        };

        const BU = {
            uTex: gl.getUniformLocation(progBlur, "uTex"),
            uStep: gl.getUniformLocation(progBlur, "uStep"),
        };

        const CU = {
            uSharp: gl.getUniformLocation(progComp, "uSharp"),
            uBloom: gl.getUniformLocation(progComp, "uBloom"),
            uBloomWeight: gl.getUniformLocation(progComp, "uBloomWeight"),
            uLight: gl.getUniformLocation(progComp, "uLight"),
            uDim: gl.getUniformLocation(progComp, "uDim"),
            uRes: gl.getUniformLocation(progComp, "uRes"),
        };

        function drawStrands(group, opts) {
            if (opts.alpha <= 0.002) return;
            gl.uniform1f(U.uMode, opts.mode);
            gl.uniform1f(U.uReveal, opts.reveal ?? 1.0);
            gl.uniform1f(U.uDensity, opts.density ?? 1.0);
            gl.uniform1f(U.uSpread, opts.spread ?? 1.8);
            gl.uniform1f(U.uDroop, opts.droop ?? 0.0);
            gl.uniform1f(U.uWaveAmp, opts.waveAmp ?? 0.05);
            gl.uniform1f(U.uAlpha, opts.alpha);
            gl.uniform1f(U.uWidth, opts.width ?? 1.8);
            gl.uniform1f(U.uFocus, opts.focus ?? 6.0);
            gl.uniform1f(U.uDof, opts.dof ?? 0.45);
            gl.uniform1f(U.uDolly, opts.dolly ?? 0.0);
            gl.uniform1f(U.uYaw, opts.yaw ?? 0.0);
            gl.uniform2f(U.uOrigin, opts.ox ?? 1.0, opts.oy ?? 0.5);
            gl.uniform1f(U.uLength, opts.length ?? 2.0);
            gl.uniform1f(U.uWallX, opts.wallX ?? 0.49);
            gl.uniform1f(U.uWallSoft, opts.wallSoft ?? 0.05);
            gl.uniform1f(U.uMorphHG, opts.morphHG ?? 0.0);
            gl.uniform1f(U.uHGRadius, opts.hgRadius ?? 1.0);
            gl.uniform1f(U.uHGTwist, opts.hgTwist ?? 2.0);
            gl.uniform1f(U.uMorphTube, opts.morphTube ?? 0.0);
            gl.uniform1f(U.uTubeScale, opts.tubeScale ?? 1.0);
            gl.uniform1f(U.uTubePushZ, opts.tubePushZ ?? 0.0);
            gl.uniform1f(U.uTubeTiltX, opts.tubeTiltX ?? 0.0);
            gl.uniform1f(U.uRoll, opts.roll ?? 0.0);
            gl.uniform1f(U.uIrisIn, opts.irisIn ?? 0.1);
            gl.uniform1f(U.uIrisOut, opts.irisOut ?? 0.5);
            gl.uniform1f(U.uIrisTilt, opts.irisTilt ?? 0.5);
            gl.bindVertexArray(group.vao);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGS + 1) * 2, group.count);
        }

        function drawParticles(group, alpha, wallX, isBokeh, portrait, time, targetW, targetH) {
            if (alpha <= 0.002) return;
            gl.uniform2f(PU.uRes, targetW, targetH);
            gl.uniform1f(PU.uDpr, dpr);
            gl.uniform1f(PU.uTime, time);
            gl.uniform1f(PU.uAlpha, alpha);
            gl.uniform1f(PU.uWallX, wallX);
            gl.uniform1f(PU.uBokeh, isBokeh ? 1.0 : 0.0);
            gl.uniform1f(PU.uPortrait, portrait);
            gl.bindVertexArray(group.vao);
            gl.drawArrays(gl.POINTS, 0, group.count);
        }

        return function renderFrame(tau, introSec, time, ptrX, ptrY, lightMix, outsideRatio) {
            const portrait = (cssW <= 820 || cssW < cssH) ? 1.0 : 0.0;
            const introGrow = reducedMotion ? 1.0 : smoothstep(0.15, 2.0, introSec);
            const introDensity = reducedMotion ? 1.0 : lerp(0.32, 1.0, smoothstep(0.25, 1.9, introSec));
            const introBokeh = reducedMotion ? 1.0 : smoothstep(0.6, 1.8, introSec);
            const dimFactor = lerp(1.0, 0.34, clamp(outsideRatio * 1.4, 0, 1));
            const targetW = useFbo ? sceneFbo.w : canvas.width;
            const targetH = useFbo ? sceneFbo.h : canvas.height;
            const directLight = !useFbo && lightMix > 0.5 ? 1.0 : 0.0;

            if (useFbo) {
                gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo.fbo);
                gl.viewport(0, 0, targetW, targetH);
                gl.clearColor(0, 0, 0, 1);
                gl.clear(gl.COLOR_BUFFER_BIT);
                gl.enable(gl.BLEND);
                gl.blendFunc(gl.ONE, gl.ONE);
            } else {
                // Single-pass direct-to-screen render on mobile: zero FBO switch, zero texture readback
                gl.bindFramebuffer(gl.FRAMEBUFFER, null);
                gl.viewport(0, 0, targetW, targetH);
                const bgR = lerp(0.043, 0.965, lightMix);
                const bgG = lerp(0.031, 0.949, lightMix);
                const bgB = lerp(0.020, 0.922, lightMix);
                gl.clearColor(bgR, bgG, bgB, 1.0);
                gl.clear(gl.COLOR_BUFFER_BIT);
                gl.enable(gl.BLEND);
                if (directLight > 0.5) {
                    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
                } else {
                    gl.blendFunc(gl.ONE, gl.ONE);
                }
            }

            gl.useProgram(progStrand);
            gl.uniform2f(U.uRes, targetW, targetH);
            gl.uniform1f(U.uDpr, dpr);
            gl.uniform1f(U.uTime, time);
            gl.uniform2f(U.uPointer, ptrX, ptrY);
            gl.uniform1f(U.uPortrait, portrait);
            gl.uniform1f(U.uDirectLight, directLight);
            gl.uniform1f(U.uDirectDim, useFbo ? 1.0 : dimFactor);

            const aBoost = isMobile ? 1.42 : 1.0;
            const wBoost = isMobile ? 1.28 : 1.0;

            // 1. Hero Fan
            const hAlpha = trHeroAlpha(tau);
            const hDolly = trHeroDolly(tau);
            drawStrands(heroFan, {
                mode: 0,
                reveal: introGrow,
                density: introDensity,
                spread: portrait > 0.5 ? 1.55 : 2.05,
                droop: 0.08,
                waveAmp: trHeroWave(tau),
                alpha: hAlpha * 0.42 * aBoost,
                width: 1.95 * wBoost,
                focus: 6.0 - hDolly * 0.85,
                dof: 0.55,
                dolly: hDolly,
                yaw: trHeroYaw(tau),
                ox: 1.02 + trHeroShiftX(tau),
                oy: (portrait > 0.5 ? 0.34 : 0.52) + trHeroDrop(tau) * 0.4,
                length: 2.05,
                wallX: trHeroWallX(tau),
                wallSoft: 0.06,
            });

            // 2. Node Brush
            const bReveal = trBrushReveal(tau);
            const bAlpha = trBrushAlpha(tau);
            if (bReveal > 0.004 && bAlpha > 0.004) {
                drawStrands(brushFan, {
                    mode: 0,
                    reveal: bReveal,
                    density: 1.0,
                    spread: trBrushSpread(tau),
                    droop: trBrushDroop(tau),
                    waveAmp: 0.14,
                    alpha: bAlpha * 0.38 * aBoost,
                    width: lerp(2.6, 1.75, smoothstep(6.2, 8.2, tau)) * wBoost,
                    focus: 6.0,
                    dof: 0.48,
                    ox: trBrushNodeX(tau),
                    oy: trBrushNodeY(tau),
                    length: 1.48,
                    wallX: trWall2X(tau),
                    wallSoft: 0.055,
                });
            }

            // 3. Beam -> Ruled Hourglass -> Catmull-Rom Satin Tube
            const beamAlpha = trBeamAlpha(tau);
            if (beamAlpha > 0.004) {
                drawStrands(beamGroup, {
                    mode: 1,
                    reveal: trBeamReveal(tau),
                    density: 1.0,
                    alpha: beamAlpha * 0.48 * aBoost,
                    width: lerp(2.1, 3.0, smoothstep(13.0, 14.5, tau)) * wBoost,
                    focus: 6.0,
                    dof: 0.38,
                    ox: trBeamAnchorX(tau),
                    oy: 0.5,
                    morphHG: trMorphHourglass(tau),
                    hgRadius: trHourglassRadius(tau),
                    hgTwist: trHourglassTwist(tau),
                    morphTube: trMorphTube(tau),
                    tubeScale: trTubeScale(tau),
                    tubePushZ: trTubePushZ(tau),
                    tubeTiltX: trTubeTiltX(tau),
                    roll: trBeamRoll(tau),
                });
            }

            // 4. Radial Iris opening above Workspace
            const irisAlpha = trIrisAlpha(tau);
            if (irisAlpha > 0.004) {
                drawStrands(irisGroup, {
                    mode: 2,
                    alpha: irisAlpha * 0.36 * aBoost,
                    width: 1.9 * wBoost,
                    focus: 6.0,
                    dof: 0.25,
                    ox: 0.5,
                    oy: trIrisY(tau),
                    irisIn: trIrisInner(tau),
                    irisOut: trIrisOuter(tau),
                    irisTilt: trIrisTilt(tau),
                });
            }

            // Particles: Wall 1, Wall 2, Soft Bokeh
            gl.useProgram(progParticle);
            gl.uniform1f(PU.uDirectLight, directLight);
            gl.uniform1f(PU.uDirectDim, useFbo ? 1.0 : dimFactor);
            drawParticles(wallBeads1, trHeroWallGlow(tau) * 0.62 * aBoost, trHeroWallX(tau), false, portrait, time, targetW, targetH);
            drawParticles(wallBeads2, trWall2Glow(tau) * 0.62 * aBoost, trWall2X(tau), false, portrait, time, targetW, targetH);
            drawParticles(bokehDots, introBokeh * trBokehScroll(tau) * 0.48, 0.5, true, portrait, time, targetW, targetH);

            gl.disable(gl.BLEND);
            if (!useFbo) return;

            gl.bindVertexArray(emptyVao);
            if (useBloom && bloomA && bloomB) {
                // Bloom horizontal pass
                gl.useProgram(progBlur);
                gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA.fbo);
                gl.viewport(0, 0, bloomA.w, bloomA.h);
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, sceneFbo.tex);
                gl.uniform1i(BU.uTex, 0);
                gl.uniform2f(BU.uStep, 1.45 / bloomA.w, 0.0);
                gl.drawArrays(gl.TRIANGLES, 0, 3);

                // Bloom vertical pass
                gl.bindFramebuffer(gl.FRAMEBUFFER, bloomB.fbo);
                gl.bindTexture(gl.TEXTURE_2D, bloomA.tex);
                gl.uniform2f(BU.uStep, 0.0, 1.45 / bloomA.h);
                gl.drawArrays(gl.TRIANGLES, 0, 3);
            }

            // Final composite to screen
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.useProgram(progComp);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, sceneFbo.tex);
            gl.uniform1i(CU.uSharp, 0);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, (useBloom && bloomB) ? bloomB.tex : sceneFbo.tex);
            gl.uniform1i(CU.uBloom, 1);
            gl.uniform1f(CU.uBloomWeight, useBloom ? 0.48 : 0.0);
            gl.uniform1f(CU.uLight, lightMix);
            gl.uniform1f(CU.uDim, dimFactor);
            gl.uniform2f(CU.uRes, canvas.width, canvas.height);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        };
    }

    /* ----------------------------------------------------------------------
       5. High-Craft 2D Canvas Fallback (if WebGL2 unavailable)
       ---------------------------------------------------------------------- */
    function init2DFallback() {
        const ctx = canvas.getContext("2d");
        if (!ctx) return () => {};
        let w = 1;
        let h = 1;

        function resize() {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            w = Math.max(1, window.innerWidth);
            h = Math.max(1, window.innerHeight);
            canvas.width = Math.floor(w * dpr);
            canvas.height = Math.floor(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();
        window.addEventListener("resize", resize, { passive: true });

        return function render2D(tau, _introSec, time, _px, _py, lightMix, outsideRatio) {
            const dim = lerp(1.0, 0.32, clamp(outsideRatio * 1.4, 0, 1));
            ctx.fillStyle = lightMix > 0.5 ? "#f6f2eb" : "#0b0805";
            ctx.fillRect(0, 0, w, h);

            ctx.save();
            ctx.globalCompositeOperation = lightMix > 0.5 ? "source-over" : "lighter";
            const count = 48;
            const stage = smoothstep(3.2, 20.0, tau);
            const ox = lerp(w * 1.02, w * 0.5, smoothstep(10.0, 18.6, tau));
            const oy = lerp(h * 0.52, h * 0.34, smoothstep(14.0, 21.0, tau));

            for (let i = 0; i < count; i += 1) {
                const t = i / (count - 1) - 0.5;
                ctx.beginPath();
                ctx.strokeStyle = lightMix > 0.5
                    ? `rgba(180, 120, 36, ${(0.18 * dim).toFixed(3)})`
                    : `rgba(231, 189, 100, ${((0.18 + Math.abs(t) * 0.14) * dim).toFixed(3)})`;
                ctx.lineWidth = 1.1;
                if (tau > 18.0) {
                    const ang = (i / count) * Math.PI * 2 + time * 0.1;
                    const r1 = lerp(30, 120, smoothstep(18.0, 22.0, tau));
                    const r2 = lerp(120, Math.min(w, h) * 0.48, smoothstep(18.0, 22.0, tau));
                    ctx.moveTo(ox + Math.cos(ang) * r1, oy + Math.sin(ang) * r1 * 0.72);
                    ctx.lineTo(ox + Math.cos(ang) * r2, oy + Math.sin(ang) * r2 * 0.72);
                } else {
                    const span = w * lerp(0.95, 0.7, stage);
                    const spread = h * 0.65;
                    ctx.moveTo(ox, oy);
                    ctx.bezierCurveTo(
                        ox - span * 0.35, oy + t * spread * 0.6 + Math.sin(time + i * 0.3) * 18,
                        ox - span * 0.65, oy + t * spread * 1.15 - Math.cos(time * 0.8 + i * 0.25) * 22,
                        ox - span, oy + t * spread * 0.9
                    );
                }
                ctx.stroke();
            }
            ctx.restore();
        };
    }

    /* ----------------------------------------------------------------------
       6. Single Unified rAF Loop (Cached Metrics + Mobile Idle Sleep)
       ---------------------------------------------------------------------- */
    const draw = initWebGL2() || init2DFallback();
    const tStart = performance.now();
    let lastNow = tStart;
    let sSm = 0;
    let lightMix = document.documentElement.dataset.theme === "light" ? 1 : 0;
    let ptrX = 0;
    let ptrY = 0;
    let ptrTX = 0;
    let ptrTY = 0;

    if (!isMobile) {
        window.addEventListener("pointermove", (e) => {
            ptrTX = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
            ptrTY = -((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1);
        }, { passive: true });
    }

    // Cache layout metrics outside rAF to prevent forced synchronous layout during scroll
    let trackTopDoc = 0;
    let trackScrollable = 1;
    let trackBottomDoc = 1;
    let cachedVh = Math.max(1, window.innerHeight);
    let lastMetricsW = 0;

    function measureTrack(force) {
        const nextW = window.innerWidth;
        const nextH = window.innerHeight;
        if (!force && isMobile && lastMetricsW === nextW && Math.abs(nextH - cachedVh) < 160) {
            return;
        }
        lastMetricsW = nextW;
        cachedVh = Math.max(1, nextH);
        const rect = trackEl.getBoundingClientRect();
        trackTopDoc = rect.top + window.scrollY;
        const trackH = trackEl.offsetHeight;
        trackScrollable = Math.max(1, trackH - cachedVh);
        trackBottomDoc = trackTopDoc + trackH;
    }

    measureTrack(true);
    window.addEventListener("resize", () => {
        measureTrack(false);
        wakeLoop();
    }, { passive: true });

    function computeScrollGoal() {
        const sy = window.scrollY || window.pageYOffset || 0;
        const progress = clamp((sy - trackTopDoc) / trackScrollable, 0, 1);
        const pastPx = Math.max(0, sy - (trackBottomDoc - cachedVh * 0.25));
        const outsideRatio = clamp(pastPx / Math.max(cachedVh * 0.75, 1), 0, 1);
        return { goal: progress * 18, outsideRatio };
    }

    const init = computeScrollGoal();
    sSm = init.goal;
    let rafId = 0;

    function wakeLoop() {
        if (!rafId) {
            lastNow = performance.now();
            rafId = window.requestAnimationFrame(tick);
        }
    }

    window.addEventListener("scroll", wakeLoop, { passive: true });
    if ("MutationObserver" in window) {
        new MutationObserver(wakeLoop).observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme"],
        });
    }

    function tick(now) {
        rafId = 0;
        const dt = Math.min(64, Math.max(1, now - lastNow));
        lastNow = now;
        const introSec = (now - tStart) * 0.001;
        const { goal, outsideRatio } = computeScrollGoal();

        // Mobile touch scrolling already has native 60/120Hz momentum — lock 1:1 with zero lag!
        if (reducedMotion || isMobile) {
            sSm = goal;
        } else {
            sSm += (goal - sSm) * (1 - Math.exp(-dt / 120));
        }

        const tau = scrollToTau(sSm);
        const targetLight = document.documentElement.dataset.theme === "light" ? 1 : 0;
        lightMix += (targetLight - lightMix) * (reducedMotion ? 1 : 0.16);
        if (!isMobile) {
            ptrX += (ptrTX - ptrX) * 0.08;
            ptrY += (ptrTY - ptrY) * 0.08;
        }

        updateDom(tau, introSec, outsideRatio, goal);
        if (!document.hidden) {
            draw(tau, introSec, introSec, ptrX, ptrY, lightMix, outsideRatio);
        }

        // On mobile, pause WebGL loop once user is reading the article workspace so native scrolling runs at full 60/120fps
        const settled = Math.abs(sSm - goal) < 0.015 && Math.abs(lightMix - targetLight) < 0.005;
        if (isMobile && outsideRatio >= 0.98 && settled) {
            return;
        }
        rafId = window.requestAnimationFrame(tick);
    }

    document.documentElement.classList.add("cinema-active");
    updateDom(scrollToTau(sSm), reducedMotion ? 10 : 0.05, init.outsideRatio, init.goal);
    wakeLoop();
})();
