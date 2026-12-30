/* ==========================================================================
   Buwen's Space — Apple Spatial Fluid & Kinetic Physics Runtime v2
   Aurora & Constellation Canvas · 3D Prism Tilt · View Transition · Magnetics
   ========================================================================== */

(function () {
    "use strict";

    const rootPrefix = document.body.dataset.rootPrefix || "./";
    const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let toastTimer = null;

    /* 1. Spatial Toast Notification */
    function ensureToast() {
        let el = document.getElementById("spatialToast");
        if (!el) {
            el = document.createElement("div");
            el.id = "spatialToast";
            el.className = "spatial-toast";
            el.setAttribute("role", "status");
            el.setAttribute("aria-live", "polite");
            document.body.appendChild(el);
        }
        return el;
    }

    function showToast(message) {
        const el = ensureToast();
        el.textContent = message;
        el.classList.add("is-visible");
        if (toastTimer) window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => {
            el.classList.remove("is-visible");
        }, 2100);
    }

    let triggerShaderDroplet = null;

    /* 2. VisionOS Optical Refraction Halo & Shader Droplet Coupling */
    function ensureBurstLayer() {
        let layer = document.getElementById("fxBurstLayer");
        if (!layer) {
            layer = document.createElement("div");
            layer.id = "fxBurstLayer";
            layer.className = "fx-burst-layer";
            layer.setAttribute("aria-hidden", "true");
            document.body.appendChild(layer);
        }
        return layer;
    }

    function spawnParticleBurst(clientX, clientY, mode) {
        if (reducedMotion || !clientX || !clientY) return;
        if (typeof triggerShaderDroplet === "function") {
            triggerShaderDroplet(clientX, clientY, mode === "like" ? 1.15 : 0.85);
        }
        const layer = ensureBurstLayer();
        const ring = document.createElement("span");
        ring.className = mode === "like" ? "fx-optical-ring is-like" : "fx-optical-ring";
        ring.style.left = `${clientX.toFixed(1)}px`;
        ring.style.top = `${clientY.toFixed(1)}px`;
        layer.appendChild(ring);

        const anim = ring.animate(
            [
                { transform: "scale(0.18)", opacity: 0.92 },
                { transform: "scale(0.82)", opacity: 0.52, offset: 0.55 },
                { transform: "scale(1.28)", opacity: 0 }
            ],
            { duration: 560, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
        );
        anim.onfinish = () => ring.remove();
    }

    /* 3. Clipboard Copy Utility */
    async function copyToClipboard(text) {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return true;
        }
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.left = "-9999px";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        area.remove();
        if (!ok) throw new Error("Copy failed");
        return true;
    }

    /* 4. Circular Liquid View-Transition Theme Switcher */
    window.toggleTheme = function toggleTheme(evt) {
        const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
        const next = current === "dark" ? "light" : "dark";

        const btn = (evt && evt.currentTarget) || document.querySelector(".theme-toggle");
        let cx = window.innerWidth - 48;
        let cy = 36;
        if (btn) {
            const rect = btn.getBoundingClientRect();
            cx = rect.left + rect.width / 2;
            cy = rect.top + rect.height / 2;
        }

        const applyTheme = () => {
            document.documentElement.dataset.theme = next;
            try {
                localStorage.setItem("site-theme", next);
            } catch (_) {}
        };

        if (document.startViewTransition && !reducedMotion) {
            const endRadius = Math.hypot(
                Math.max(cx, window.innerWidth - cx),
                Math.max(cy, window.innerHeight - cy)
            );
            const transition = document.startViewTransition(applyTheme);
            transition.ready.then(() => {
                document.documentElement.animate(
                    {
                        clipPath: [
                            `circle(0px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`,
                            `circle(${endRadius.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`
                        ]
                    },
                    {
                        duration: 560,
                        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                        pseudoElement: "::view-transition-new(root)"
                    }
                );
            }).catch(() => {});
        } else {
            applyTheme();
        }

        spawnParticleBurst(cx, cy, "accent");
        showToast(next === "dark" ? "已切换至深空暗色外观" : "已切换至日光浅色外观");
    };

    /* 5. Real-Time WebGL GLSL 3D Liquid Silk & Chromatic Caustic Refraction Shader */
    function initInteractiveSpatialCanvas() {
        // Homepage uses dedicated WebGL2 Cinematic Energy Fibres engine
        if (document.body.dataset.page === "home" || document.getElementById("cinemaCanvas")) return;
        // Skip heavy per-pixel Simplex Noise shader on mobile/touch for silky article scrolling
        if (reducedMotion || !finePointer || window.innerWidth <= 820) return;
        const container = document.querySelector(".spatial-canvas");
        if (!container) return;

        const canvas = document.createElement("canvas");
        canvas.className = "interactive-stage-canvas";
        canvas.setAttribute("aria-hidden", "true");

        const gl = canvas.getContext("webgl", {
            alpha: false,
            antialias: false,
            depth: false,
            stencil: false,
            powerPreference: "high-performance",
            preserveDrawingBuffer: false
        }) || canvas.getContext("experimental-webgl");

        if (!gl) return;

        const vertSrc = `
            attribute vec2 a_pos;
            void main() {
                gl_Position = vec4(a_pos, 0.0, 1.0);
            }
        `;

        const highp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
        const precisionDecl = (highp && highp.precision > 0) ? "precision highp float;" : "precision mediump float;";

        const fragSrc = `
            ${precisionDecl}
            uniform vec2 u_res;
            uniform float u_time;
            uniform float u_dark;
            uniform vec3 u_pointer;
            uniform vec3 u_trail[8];
            uniform vec2 u_vel[8];
            uniform vec4 u_wave;

            vec3 mod289v3(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
            vec2 mod289v2(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
            vec3 permute(vec3 x) { return mod289v3(((x * 34.0) + 1.0) * x); }

            float snoise(vec2 v) {
                const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
                vec2 i = floor(v + dot(v, C.yy));
                vec2 x0 = v - i + dot(i, C.xx);
                vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
                vec4 x12 = x0.xyxy + C.xxzz;
                x12.xy -= i1;
                i = mod289v2(i);
                vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
                vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
                m = m * m;
                m = m * m;
                vec3 x = 2.0 * fract(p * C.www) - 1.0;
                vec3 h = abs(x) - 0.5;
                vec3 ox = floor(x + 0.5);
                vec3 a0 = x - ox;
                m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
                vec3 g;
                g.x = a0.x * x0.x + h.x * x0.y;
                g.yz = a0.yz * x12.xz + h.yz * x12.yw;
                return 130.0 * dot(m, g);
            }

            vec2 warpSpace(vec2 p) {
                vec2 wp = p;
                for (int i = 0; i < 8; i++) {
                    float energy = u_trail[i].z;
                    if (energy > 0.002) {
                        vec2 d = p - u_trail[i].xy;
                        float falloff = exp(-dot(d, d) * 13.5) * energy;
                        wp -= u_vel[i] * falloff * 0.92;
                    }
                }
                if (u_wave.w > 0.002) {
                    vec2 dw = p - u_wave.xy;
                    float dist = length(dw);
                    float packet = exp(-pow((dist - u_wave.z) * 10.5, 2.0)) * sin((dist - u_wave.z) * 26.0);
                    wp -= (dw / (dist + 0.001)) * packet * u_wave.w * 0.045;
                }
                return wp;
            }

            vec3 evalSilk(vec2 p, float t) {
                vec2 q = vec2(
                    snoise(p * 0.68 + vec2(t * 0.11, -t * 0.08)),
                    snoise(p * 0.68 + vec2(-t * 0.09, t * 0.12) + 4.7)
                );
                vec2 r = vec2(
                    snoise(p * 1.12 + 1.38 * q + vec2(1.7, t * 0.15)),
                    snoise(p * 1.12 + 1.38 * q + vec2(8.3, -t * 0.13))
                );
                float base = snoise(p * 0.92 + 1.28 * r);
                float satin = sin(base * 3.35 + q.x * 2.1 - t * 0.32);
                float h = satin * 0.52 + base * 0.48;
                return vec3(h, q.x, r.y);
            }

            void main() {
                float minDim = min(u_res.x, u_res.y);
                vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / minDim;
                vec2 wp = warpSpace(p);
                float t = u_time;

                float eps = 0.011;
                vec3 s0 = evalSilk(wp, t);
                vec3 sx = evalSilk(wp + vec2(eps, 0.0), t);
                vec3 sy = evalSilk(wp + vec2(0.0, eps), t);

                float h = s0.x;
                float gx = (sx.x - h) / eps;
                float gy = (sy.x - h) / eps;

                vec3 N = normalize(vec3(-gx * 0.52, -gy * 0.52, 1.0));
                vec3 V = vec3(0.0, 0.0, 1.0);
                vec3 L1 = normalize(vec3(-0.48, 0.62, 0.78));
                vec3 L2 = normalize(vec3(u_pointer.x - p.x, u_pointer.y - p.y, 0.58));

                float diff1 = clamp(dot(N, L1) * 0.5 + 0.5, 0.0, 1.0);
                float spec1 = pow(max(dot(N, normalize(L1 + V)), 0.0), 26.0);

                float ptrDist = length(u_pointer.xy - p);
                float ptrGlow = exp(-ptrDist * ptrDist * 3.4) * u_pointer.z;
                float spec2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 18.0) * ptrGlow;

                float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.3);
                float slope = clamp(length(vec2(gx, gy)) * 0.34, 0.0, 1.0);
                float caustic = pow(1.0 - min(abs(s0.x * 1.45), 1.0), 6.0) * (0.45 + 0.55 * slope);

                // Thin-film chromatic dispersion spectrum
                vec3 prism = 0.5 + 0.5 * cos(6.28318 * (vec3(0.02, 0.35, 0.68) + h * 0.42 + s0.y * 0.28 + fresnel * 0.65));

                // Daylight Warm Xuan-Paper & Burnished Gold Silk
                vec3 lightBase = vec3(0.965, 0.949, 0.922);
                vec3 lightSapphire = vec3(0.935, 0.878, 0.780);
                vec3 lightCyan = vec3(0.895, 0.898, 0.920);
                vec3 lightIris = vec3(0.925, 0.855, 0.735);

                vec3 colLight = mix(lightBase, lightSapphire, smoothstep(-0.65, 0.75, h) * 0.62);
                colLight = mix(colLight, lightCyan, smoothstep(-0.4, 0.85, s0.y) * 0.34);
                colLight = mix(colLight, lightIris, smoothstep(-0.3, 0.9, s0.z) * 0.36);
                colLight *= (0.95 + 0.08 * diff1);
                colLight += vec3(1.0, 0.96, 0.88) * (spec1 * 0.28 + caustic * 0.14);
                colLight += mix(vec3(0.86, 0.68, 0.34), prism, 0.35) * (spec2 * 0.28 + fresnel * 0.12 + ptrGlow * 0.07);

                // Midnight Warm Obsidian & Champagne-Gold Caustics
                vec3 darkBase = vec3(0.043, 0.031, 0.020);
                vec3 darkCobalt = vec3(0.165, 0.115, 0.045);
                vec3 darkTeal = vec3(0.055, 0.095, 0.145);
                vec3 darkViolet = vec3(0.125, 0.078, 0.038);

                vec3 colDark = mix(darkBase, darkCobalt, smoothstep(-0.65, 0.82, h) * 0.72);
                colDark = mix(colDark, darkTeal, smoothstep(-0.30, 0.88, s0.y) * 0.34);
                colDark = mix(colDark, darkViolet, smoothstep(-0.20, 0.94, s0.z) * 0.42);
                colDark *= (0.84 + 0.26 * diff1);
                colDark += mix(vec3(0.92, 0.74, 0.38), prism, 0.28) * (spec1 * 0.30 + caustic * 0.18 + fresnel * 0.16);
                colDark += mix(vec3(0.96, 0.85, 0.60), prism, 0.32) * (spec2 * 0.42 + ptrGlow * 0.10);

                vec3 col = mix(colLight, colDark, u_dark);

                // Soft optical vignette & anti-banding dither
                float vig = smoothstep(1.45, 0.25, length(p * vec2(0.78, 0.92)));
                col = mix(col * (u_dark > 0.5 ? 0.76 : 0.965), col, vig);
                float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
                col += (dither - 0.5) / 255.0;

                gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
            }
        `;

        function compileShader(type, source) {
            const sh = gl.createShader(type);
            if (!sh) return null;
            gl.shaderSource(sh, source);
            gl.compileShader(sh);
            if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
                gl.deleteShader(sh);
                return null;
            }
            return sh;
        }

        const vs = compileShader(gl.VERTEX_SHADER, vertSrc);
        const fs = compileShader(gl.FRAGMENT_SHADER, fragSrc);
        if (!vs || !fs) return;

        const prog = gl.createProgram();
        if (!prog) return;
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

        container.insertBefore(canvas, container.firstChild);
        document.documentElement.classList.add("webgl-active");

        gl.useProgram(prog);
        const quad = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

        const aPos = gl.getAttribLocation(prog, "a_pos");
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

        const uRes = gl.getUniformLocation(prog, "u_res");
        const uTime = gl.getUniformLocation(prog, "u_time");
        const uDark = gl.getUniformLocation(prog, "u_dark");
        const uPointer = gl.getUniformLocation(prog, "u_pointer");
        const uTrail = gl.getUniformLocation(prog, "u_trail[0]");
        const uVel = gl.getUniformLocation(prog, "u_vel[0]");
        const uWave = gl.getUniformLocation(prog, "u_wave");

        let cssW = 1;
        let cssH = 1;
        let renderScale = 0.85;

        function resize() {
            cssW = Math.max(1, window.innerWidth);
            cssH = Math.max(1, window.innerHeight);
            // Adaptive internal resolution: silky smooth 60fps even on 4K displays
            const rawDpr = window.devicePixelRatio || 1;
            renderScale = cssW > 1600 ? Math.min(rawDpr, 1.0) : Math.min(rawDpr, 1.25);
            canvas.width = Math.floor(cssW * renderScale);
            canvas.height = Math.floor(cssH * renderScale);
            gl.viewport(0, 0, canvas.width, canvas.height);
        }

        resize();
        window.addEventListener("resize", resize, { passive: true });

        function toShaderSpace(clientX, clientY) {
            const minDim = Math.min(cssW, cssH);
            return [
                (clientX - 0.5 * cssW) / minDim,
                (0.5 * cssH - clientY) / minDim
            ];
        }

        const TRAIL_LEN = 8;
        const trailData = new Float32Array(TRAIL_LEN * 3);
        const velData = new Float32Array(TRAIL_LEN * 2);
        let trailHead = 0;

        const ptr = { x: 0, y: 0, tx: 0, ty: 0, lx: 0, ly: 0, energy: 0, hasMoved: false };
        const wave = { x: 0, y: 0, r: 0, amp: 0 };

        triggerShaderDroplet = function (clientX, clientY, strength) {
            const [sx, sy] = toShaderSpace(clientX, clientY);
            wave.x = sx;
            wave.y = sy;
            wave.r = 0.01;
            wave.amp = strength || 1.0;
        };

        window.addEventListener("pointermove", (e) => {
            const [sx, sy] = toShaderSpace(e.clientX, e.clientY);
            ptr.tx = sx;
            ptr.ty = sy;
            if (!ptr.hasMoved) {
                ptr.x = sx;
                ptr.y = sy;
                ptr.lx = sx;
                ptr.ly = sy;
                ptr.hasMoved = true;
            }
            ptr.energy = Math.min(1.0, ptr.energy + 0.25);
        }, { passive: true });

        window.addEventListener("pointerdown", (e) => {
            triggerShaderDroplet(e.clientX, e.clientY, 0.95);
        }, { passive: true });

        let darkMix = document.documentElement.dataset.theme === "dark" ? 1.0 : 0.0;
        const t0 = performance.now();
        let frameCount = 0;

        function render(now) {
            if (document.hidden) {
                window.requestAnimationFrame(render);
                return;
            }
            frameCount += 1;
            const elapsed = (now - t0) * 0.000434;

            const targetDark = document.documentElement.dataset.theme === "dark" ? 1.0 : 0.0;
            darkMix += (targetDark - darkMix) * 0.1;

            ptr.x += (ptr.tx - ptr.x) * 0.14;
            ptr.y += (ptr.ty - ptr.y) * 0.14;
            const vx = ptr.x - ptr.lx;
            const vy = ptr.y - ptr.ly;
            ptr.lx = ptr.x;
            ptr.ly = ptr.y;
            const speed = Math.hypot(vx, vy);

            if (speed > 0.0015 && frameCount % 2 === 0) {
                const b3 = trailHead * 3;
                const b2 = trailHead * 2;
                trailData[b3] = ptr.x;
                trailData[b3 + 1] = ptr.y;
                trailData[b3 + 2] = Math.min(1.0, speed * 26.0);
                velData[b2] = Math.max(-0.22, Math.min(0.22, vx * 3.8));
                velData[b2 + 1] = Math.max(-0.22, Math.min(0.22, vy * 3.8));
                trailHead = (trailHead + 1) % TRAIL_LEN;
            }

            for (let i = 0; i < TRAIL_LEN; i += 1) {
                trailData[i * 3 + 2] *= 0.968;
            }
            ptr.energy *= 0.986;

            if (wave.amp > 0.002) {
                wave.r += 0.0112;
                wave.amp *= 0.973;
            } else {
                wave.amp = 0;
            }

            gl.uniform2f(uRes, canvas.width, canvas.height);
            gl.uniform1f(uTime, elapsed);
            gl.uniform1f(uDark, darkMix);
            gl.uniform3f(uPointer, ptr.x, ptr.y, ptr.energy);
            gl.uniform3fv(uTrail, trailData);
            gl.uniform2fv(uVel, velData);
            gl.uniform4f(uWave, wave.x, wave.y, wave.r, wave.amp);

            gl.drawArrays(gl.TRIANGLES, 0, 6);
            window.requestAnimationFrame(render);
        }

        window.requestAnimationFrame(render);
    }

    /* 6. Global Proximity 1px Prismatic Rim + 3D Gyroscopic Perspective Tilt */
    function initSpatial3DCards() {
        if (!finePointer) return;
        const cards = Array.from(document.querySelectorAll(".spotlight-card"));
        if (!cards.length) return;

        let rafId = 0;
        let clientX = -9999;
        let clientY = -9999;

        document.addEventListener("pointermove", (e) => {
            clientX = e.clientX;
            clientY = e.clientY;
            if (rafId) return;
            rafId = window.requestAnimationFrame(() => {
                rafId = 0;
                for (let i = 0; i < cards.length; i += 1) {
                    const card = cards[i];
                    if (card.hidden) continue;
                    const rect = card.getBoundingClientRect();

                    // Check proximity (within 240px outside card bounds)
                    const nearX = clientX >= rect.left - 240 && clientX <= rect.right + 240;
                    const nearY = clientY >= rect.top - 240 && clientY <= rect.bottom + 240;
                    if (!nearX || !nearY) {
                        if (card.style.getPropertyValue("--prox-opacity") !== "0") {
                            card.style.setProperty("--prox-opacity", "0");
                        }
                        continue;
                    }

                    const localX = clientX - rect.left;
                    const localY = clientY - rect.top;
                    card.style.setProperty("--px", `${localX.toFixed(1)}px`);
                    card.style.setProperty("--py", `${localY.toFixed(1)}px`);
                    card.style.setProperty("--prox-opacity", "1");

                    const inside = clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
                    if (inside) {
                        card.style.setProperty("--mx", `${localX.toFixed(1)}px`);
                        card.style.setProperty("--my", `${localY.toFixed(1)}px`);
                        card.style.setProperty("--gx", `${(rect.width - localX).toFixed(1)}px`);
                        card.style.setProperty("--gy", `${(rect.height * 0.2 + localY * 0.35).toFixed(1)}px`);

                        if (!reducedMotion && card.hasAttribute("data-tilt")) {
                            const maxDeg = Number(card.dataset.tiltMax || 3.4);
                            const nx = (localX / rect.width - 0.5) * 2;
                            const ny = (localY / rect.height - 0.5) * 2;
                            const rotY = (nx * maxDeg).toFixed(2);
                            const rotX = (-ny * maxDeg).toFixed(2);
                            card.classList.add("is-tilting");
                            card.style.transform = `perspective(1150px) rotateX(${rotX}deg) rotateY(${rotY}deg) translate3d(0, -3px, 0)`;
                        }
                    }
                }
            });
        }, { passive: true });

        cards.forEach((card) => {
            if (!card.hasAttribute("data-tilt")) return;
            card.addEventListener("pointerleave", () => {
                card.classList.remove("is-tilting");
                card.style.transform = "";
            });
        });
    }

    /* 7. Magnetic Physical Pull on CTA Buttons & Controls */
    function initMagneticControls() {
        if (!finePointer || reducedMotion) return;
        const targets = document.querySelectorAll(".btn-spatial, .cmdk-trigger, .theme-toggle, .random-post-btn");
        targets.forEach((el) => {
            el.classList.add("magnetic");
            el.addEventListener("pointermove", (e) => {
                const rect = el.getBoundingClientRect();
                const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.22;
                const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.28;
                el.classList.add("is-magnetized");
                el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
            });
            el.addEventListener("pointerleave", () => {
                el.classList.remove("is-magnetized");
                el.style.transform = "";
            });
        });
    }

    /* 8. Liquid Sliding Pill Glider on Navbar */
    function initNavGlider() {
        const nav = document.querySelector(".nav");
        if (!nav) return;
        const links = Array.from(nav.querySelectorAll("a"));
        if (!links.length) return;

        const glider = document.createElement("span");
        glider.className = "nav-glider";
        glider.setAttribute("aria-hidden", "true");
        nav.insertBefore(glider, nav.firstChild);
        nav.classList.add("has-glider");

        const activeLink = nav.querySelector("a.is-active");

        function moveTo(target, instant) {
            if (!target || window.innerWidth <= 680) {
                glider.style.opacity = "0";
                return;
            }
            if (instant) glider.style.transition = "none";
            glider.style.width = `${target.offsetWidth}px`;
            glider.style.transform = `translate3d(${target.offsetLeft}px, ${target.offsetTop}px, 0)`;
            glider.style.opacity = "1";
            if (instant) {
                void glider.offsetWidth;
                glider.style.transition = "";
            }
        }

        links.forEach((link) => {
            link.addEventListener("pointerenter", () => moveTo(link, false));
        });
        nav.addEventListener("pointerleave", () => moveTo(activeLink, false));
        window.addEventListener("resize", () => moveTo(activeLink, true), { passive: true });
        moveTo(activeLink, true);
    }

    /* 9. Staggered Scroll-Reveal Entrance */
    function initScrollReveal() {
        const items = Array.from(document.querySelectorAll("[data-reveal]"));
        if (!items.length) return;

        if (reducedMotion || !("IntersectionObserver" in window)) {
            items.forEach((el) => el.classList.add("is-revealed"));
            return;
        }

        document.documentElement.classList.add("js-reveal");

        const io = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("is-revealed");
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });

        items.forEach((el, idx) => {
            if (!el.style.getPropertyValue("--reveal-delay")) {
                el.style.setProperty("--reveal-delay", `${Math.min(idx * 65, 320)}ms`);
            }
            io.observe(el);
        });
    }

    /* 10. Homepage Living Instruments: Clock, Focus Rotor, Count-Up, Spectrum, Random Post */
    function initHomepageInstruments() {
        // Live Local IP Clock & Weather Telemetry
        const clockEl = document.getElementById("liveTelemetryClock");
        const locEl = document.getElementById("liveTelemetryLoc");
        const chipEl = document.getElementById("liveTelemetryChip");
        const weatherEl = document.getElementById("liveTelemetryWeather");
        const weatherIconEl = document.getElementById("liveTelemetryWeatherIcon");
        const weatherTextEl = document.getElementById("liveTelemetryWeatherText");
        const popPlaceEl = document.getElementById("telemetryPopPlace");
        const popDateEl = document.getElementById("telemetryPopDate");
        const popWeatherRowEl = document.getElementById("telemetryPopWeatherRow");
        const popWeatherEl = document.getElementById("telemetryPopWeather");

        if (clockEl) {
            const CACHE_KEY = "site-ip-telemetry-v1";
            const CACHE_TTL_MS = 15 * 60 * 1000;
            const CITY_ZH_MAP = {
                "Beijing": "北京", "Shanghai": "上海", "Guangzhou": "广州", "Shenzhen": "深圳",
                "Hangzhou": "杭州", "Nanjing": "南京", "Chengdu": "成都", "Wuhan": "武汉",
                "Xi'an": "西安", "Xian": "西安", "Chongqing": "重庆", "Tianjin": "天津",
                "Suzhou": "苏州", "Changsha": "长沙", "Hefei": "合肥", "Harbin": "哈尔滨",
                "Shenyang": "沈阳", "Dalian": "大连", "Qingdao": "青岛", "Xiamen": "厦门",
                "Fuzhou": "福州", "Zhengzhou": "郑州", "Jinan": "济南", "Kunming": "昆明",
                "Ningbo": "宁波", "Wuxi": "无锡", "Zhuhai": "珠海", "Dongguan": "东莞",
                "Foshan": "佛山", "Changchun": "长春", "Nanchang": "南昌", "Guiyang": "贵阳",
                "Nanning": "南宁", "Taiyuan": "太原", "Shijiazhuang": "石家庄", "Lanzhou": "兰州",
                "Urumqi": "乌鲁木齐", "Haikou": "海口", "Sanya": "三亚", "Hong Kong": "香港",
                "Macao": "澳门", "Macau": "澳门", "Taipei": "台北", "Kaohsiung": "高雄",
                "Los Angeles": "洛杉矶", "San Jose": "圣何塞", "San Francisco": "旧金山",
                "Seattle": "西雅图", "New York": "纽约", "Chicago": "芝加哥", "Tokyo": "东京",
                "Osaka": "大阪", "Seoul": "首尔", "Singapore": "新加坡", "London": "伦敦",
                "Frankfurt": "法兰克福", "Paris": "巴黎", "Sydney": "悉尼",
                "Toronto": "多伦多", "Vancouver": "温哥华"
            };

            const formatUtcOffset = (offsetMinutes) => {
                const sign = offsetMinutes >= 0 ? "+" : "-";
                const absMin = Math.abs(Math.round(offsetMinutes));
                const h = Math.floor(absMin / 60);
                const m = absMin % 60;
                return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${String(m).padStart(2, "0")}`;
            };

            const getBrowserOffsetLabel = () => formatUtcOffset(-new Date().getTimezoneOffset());

            const getTimezoneOffsetLabel = (timeZone, utcOffsetSeconds) => {
                if (typeof utcOffsetSeconds === "number" && Number.isFinite(utcOffsetSeconds)) {
                    return formatUtcOffset(utcOffsetSeconds / 60);
                }
                if (timeZone) {
                    try {
                        const parts = new Intl.DateTimeFormat("en-US", {
                            timeZone,
                            timeZoneName: "shortOffset"
                        }).formatToParts(new Date());
                        const tzPart = parts.find((p) => p.type === "timeZoneName");
                        if (tzPart && tzPart.value) {
                            return tzPart.value.replace(/^GMT/, "UTC");
                        }
                    } catch (_) { /* ignore */ }
                }
                return getBrowserOffsetLabel();
            };

            const localizeCity = (rawCity, rawRegion, rawCountry) => {
                const base = (rawCity || rawRegion || rawCountry || "").trim();
                if (!base) return "";
                return CITY_ZH_MAP[base] || base;
            };

            const decodeWeather = (code, isDay) => {
                const day = isDay !== 0;
                const map = {
                    0: { label: "晴朗", icon: day ? "☀️" : "🌙" },
                    1: { label: "大部晴朗", icon: day ? "🌤️" : "🌙" },
                    2: { label: "局部多云", icon: day ? "⛅" : "☁️" },
                    3: { label: "阴天", icon: "☁️" },
                    45: { label: "有雾", icon: "🌫️" },
                    48: { label: "冻雾", icon: "🌫️" },
                    51: { label: "小毛毛雨", icon: "🌦️" },
                    53: { label: "毛毛雨", icon: "🌦️" },
                    55: { label: "密毛毛雨", icon: "🌧️" },
                    56: { label: "冻毛毛雨", icon: "🌧️" },
                    57: { label: "强冻毛毛雨", icon: "🌧️" },
                    61: { label: "小雨", icon: "🌦️" },
                    63: { label: "中雨", icon: "🌧️" },
                    65: { label: "大雨", icon: "🌧️" },
                    66: { label: "小冻雨", icon: "🌧️" },
                    67: { label: "强冻雨", icon: "🌧️" },
                    71: { label: "小雪", icon: "🌨️" },
                    73: { label: "中雪", icon: "❄️" },
                    75: { label: "大雪", icon: "❄️" },
                    77: { label: "雪粒", icon: "🌨️" },
                    80: { label: "小阵雨", icon: "🌦️" },
                    81: { label: "阵雨", icon: "🌧️" },
                    82: { label: "强阵雨", icon: "🌧️" },
                    85: { label: "小阵雪", icon: "🌨️" },
                    86: { label: "强阵雪", icon: "❄️" },
                    95: { label: "雷阵雨", icon: "⛈️" },
                    96: { label: "雷暴冰雹", icon: "⛈️" },
                    99: { label: "强雷暴冰雹", icon: "⛈️" }
                };
                return map[code] || { label: "多云", icon: day ? "⛅" : "☁️" };
            };

            const fetchJsonWithTimeout = async (url, timeoutMs = 4500) => {
                const controller = typeof AbortController === "function" ? new AbortController() : null;
                const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
                try {
                    const res = await fetch(url, {
                        signal: controller ? controller.signal : undefined,
                        cache: "no-store"
                    });
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    return await res.json();
                } finally {
                    if (timer) window.clearTimeout(timer);
                }
            };

            const fetchIpGeo = async () => {
                const providers = [
                    async () => {
                        const d = await fetchJsonWithTimeout("https://get.geojs.io/v1/ip/geo.json");
                        return {
                            city: d.city || "",
                            region: d.region || "",
                            country: d.country || "",
                            lat: Number(d.latitude),
                            lon: Number(d.longitude),
                            timezone: d.timezone || ""
                        };
                    },
                    async () => {
                        const d = await fetchJsonWithTimeout("https://ipwho.is/");
                        if (d.success === false) throw new Error("ipwho failed");
                        return {
                            city: d.city || "",
                            region: d.region || "",
                            country: d.country || "",
                            lat: Number(d.latitude),
                            lon: Number(d.longitude),
                            timezone: d.timezone && d.timezone.id ? d.timezone.id : ""
                        };
                    },
                    async () => {
                        const d = await fetchJsonWithTimeout("https://ipapi.co/json/");
                        if (d.error) throw new Error("ipapi failed");
                        return {
                            city: d.city || "",
                            region: d.region || "",
                            country: d.country_name || d.country || "",
                            lat: Number(d.latitude),
                            lon: Number(d.longitude),
                            timezone: d.timezone || ""
                        };
                    }
                ];

                for (const run of providers) {
                    try {
                        const geo = await run();
                        if (Number.isFinite(geo.lat) && Number.isFinite(geo.lon)) {
                            return geo;
                        }
                    } catch (_) { /* try next provider */ }
                }
                return null;
            };

            const fetchWeather = async (lat, lon) => {
                const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m,relative_humidity_2m&timezone=auto`;
                const d = await fetchJsonWithTimeout(url, 5000);
                if (!d || !d.current) return null;
                return {
                    temp: Math.round(Number(d.current.temperature_2m)),
                    apparent: Math.round(Number(d.current.apparent_temperature)),
                    code: Number(d.current.weather_code),
                    isDay: Number(d.current.is_day),
                    wind: Math.round(Number(d.current.wind_speed_10m)),
                    humidity: Math.round(Number(d.current.relative_humidity_2m)),
                    timezone: d.timezone || "",
                    utcOffsetSeconds: typeof d.utc_offset_seconds === "number" ? d.utc_offset_seconds : null
                };
            };

            const state = {
                timeZone: "",
                utcLabel: getBrowserOffsetLabel(),
                cityLabel: "",
                placeDetail: "",
                weather: null,
                lastDateMinute: -1
            };

            const formatTimeForZone = (now, timeZone) => {
                if (timeZone) {
                    try {
                        const raw = new Intl.DateTimeFormat("zh-CN", {
                            timeZone,
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                            hour12: false
                        }).format(now);
                        return raw.replace(/^24:/, "00:");
                    } catch (_) { /* fallback below */ }
                }
                const hh = String(now.getHours()).padStart(2, "0");
                const mm = String(now.getMinutes()).padStart(2, "0");
                const ss = String(now.getSeconds()).padStart(2, "0");
                return `${hh}:${mm}:${ss}`;
            };

            const formatDateForZone = (now, timeZone) => {
                try {
                    const opts = {
                        year: "numeric",
                        month: "2-digit",
                        day: "2-digit",
                        weekday: "short"
                    };
                    if (timeZone) opts.timeZone = timeZone;
                    return new Intl.DateTimeFormat("zh-CN", opts).format(now).replace(/\//g, "-");
                } catch (_) {
                    return now.toISOString().slice(0, 10);
                }
            };

            const renderTelemetryClock = (forceDate = false) => {
                const now = new Date();
                clockEl.textContent = formatTimeForZone(now, state.timeZone);
                if (locEl) {
                    locEl.textContent = state.cityLabel || state.utcLabel;
                }
                const currentMinute = Math.floor(now.getTime() / 60000);
                if (popDateEl && (forceDate || currentMinute !== state.lastDateMinute)) {
                    state.lastDateMinute = currentMinute;
                    popDateEl.textContent = `${formatDateForZone(now, state.timeZone)} · ${state.utcLabel}`;
                }
            };

            const applyTelemetryData = (data) => {
                if (!data) {
                    if (popPlaceEl) popPlaceEl.textContent = `浏览器本地时区（${state.utcLabel}）`;
                    renderTelemetryClock(true);
                    return;
                }

                state.timeZone = (data.weather && data.weather.timezone) || (data.geo && data.geo.timezone) || "";
                state.utcLabel = getTimezoneOffsetLabel(
                    state.timeZone,
                    data.weather ? data.weather.utcOffsetSeconds : null
                );

                const geo = data.geo || {};
                state.cityLabel = localizeCity(geo.city, geo.region, geo.country);
                const placeParts = [];
                if (state.cityLabel) placeParts.push(state.cityLabel);
                if (geo.region && geo.region !== geo.city && localizeCity(geo.region) !== state.cityLabel) {
                    placeParts.push(geo.region);
                }
                if (geo.country) placeParts.push(geo.country);
                state.placeDetail = placeParts.join(" · ") || state.utcLabel;

                if (popPlaceEl) {
                    popPlaceEl.textContent = state.placeDetail;
                }

                if (data.weather && Number.isFinite(data.weather.temp)) {
                    state.weather = data.weather;
                    const desc = decodeWeather(data.weather.code, data.weather.isDay);
                    if (weatherIconEl) weatherIconEl.textContent = desc.icon;
                    if (weatherTextEl) weatherTextEl.textContent = `${desc.label} ${data.weather.temp}°C`;
                    if (weatherEl) weatherEl.hidden = false;
                    if (popWeatherRowEl) popWeatherRowEl.hidden = false;
                    if (popWeatherEl) {
                        const details = [`${desc.icon} ${desc.label} ${data.weather.temp}°C`];
                        if (Number.isFinite(data.weather.apparent)) details.push(`体感 ${data.weather.apparent}°C`);
                        if (Number.isFinite(data.weather.humidity)) details.push(`湿度 ${data.weather.humidity}%`);
                        if (Number.isFinite(data.weather.wind)) details.push(`风速 ${data.weather.wind} km/h`);
                        popWeatherEl.textContent = details.join(" · ");
                    }
                    if (chipEl) {
                        chipEl.setAttribute(
                            "aria-label",
                            `${state.cityLabel || state.utcLabel}当地时间与天气：${desc.label} ${data.weather.temp}°C，点击刷新`
                        );
                    }
                } else {
                    if (weatherEl) weatherEl.hidden = true;
                    if (popWeatherRowEl) popWeatherRowEl.hidden = true;
                }

                renderTelemetryClock(true);
            };

            const loadTelemetry = async (forceRefresh = false) => {
                if (!forceRefresh) {
                    try {
                        const raw = sessionStorage.getItem(CACHE_KEY);
                        if (raw) {
                            const cached = JSON.parse(raw);
                            if (cached && cached.ts && Date.now() - cached.ts < CACHE_TTL_MS) {
                                applyTelemetryData(cached);
                                return;
                            }
                        }
                    } catch (_) { /* ignore storage errors */ }
                }

                if (chipEl) chipEl.classList.add("is-loading");
                if (forceRefresh && popPlaceEl) popPlaceEl.textContent = "正在刷新当地位置与天气…";
                try {
                    const geo = await fetchIpGeo();
                    if (!geo) {
                        applyTelemetryData(null);
                        return;
                    }
                    let weather = null;
                    try {
                        weather = await fetchWeather(geo.lat, geo.lon);
                    } catch (_) { /* keep geo + timezone even if weather fails */ }
                    const payload = { ts: Date.now(), geo, weather };
                    try {
                        sessionStorage.setItem(CACHE_KEY, JSON.stringify(payload));
                    } catch (_) { /* ignore */ }
                    applyTelemetryData(payload);
                } finally {
                    if (chipEl) chipEl.classList.remove("is-loading");
                }
            };

            renderTelemetryClock(true);
            window.setInterval(() => renderTelemetryClock(false), 1000);
            loadTelemetry(false);

            if (chipEl) {
                chipEl.addEventListener("click", (e) => {
                    spawnParticleBurst(e.clientX, e.clientY, "accent");
                    loadTelemetry(true);
                });
            }
        }

        // Kinetic Focus Rotor
        const rotorBar = document.querySelector("[data-focus-rotor]");
        const rotorText = rotorBar ? rotorBar.querySelector(".rotor-text") : null;
        if (rotorBar && rotorText) {
            const phrases = [
                "人工智能工具链演进与生产力边界",
                "学术科研方法与系统化工程实践",
                "保研夏令营与英语口语面试复盘",
                "长期主义作息节律与认知秩序重建"
            ];
            let idx = 0;
            const cycle = () => {
                rotorText.classList.add("is-switching");
                window.setTimeout(() => {
                    idx = (idx + 1) % phrases.length;
                    rotorText.textContent = phrases[idx];
                    rotorText.classList.remove("is-switching");
                }, 220);
            };
            let timer = reducedMotion ? null : window.setInterval(cycle, 3600);
            rotorBar.addEventListener("click", (e) => {
                if (timer) {
                    window.clearInterval(timer);
                    timer = window.setInterval(cycle, 3600);
                }
                spawnParticleBurst(e.clientX, e.clientY, "accent");
                cycle();
            });
        }

        // Rolling Odometer Count-Up on Stats
        const counters = document.querySelectorAll("[data-count-target]");
        if (counters.length && !reducedMotion) {
            counters.forEach((el) => {
                const rawTarget = Number(el.dataset.countTarget || 0);
                const suffix = el.dataset.countSuffix || "";
                const decimals = Number(el.dataset.countDecimals || 0);
                if (!rawTarget) return;
                const duration = 1100;
                const start = performance.now();
                function step(now) {
                    const p = Math.min(1, (now - start) / duration);
                    const eased = 1 - Math.pow(1 - p, 4);
                    const val = rawTarget * eased;
                    el.textContent = (decimals > 0 ? val.toFixed(decimals) : String(Math.round(val))) + suffix;
                    if (p < 1) window.requestAnimationFrame(step);
                }
                window.requestAnimationFrame(step);
            });
        }

        // Interactive Topic Spectrum Bar -> scrolls & activates tag filter
        const segs = document.querySelectorAll("[data-spectrum-tag]");
        const specLabel = document.getElementById("spectrumActiveLabel");
        if (segs.length) {
            const defaultLabel = specLabel ? specLabel.textContent : "";
            segs.forEach((seg) => {
                const tag = seg.dataset.spectrumTag || "";
                const cnt = seg.dataset.spectrumCount || "1";
                seg.addEventListener("pointerenter", () => {
                    if (specLabel) specLabel.textContent = `#${tag} · ${cnt} 篇（点击筛选）`;
                });
                seg.addEventListener("pointerleave", () => {
                    if (specLabel) specLabel.textContent = defaultLabel;
                });
                seg.addEventListener("click", (e) => {
                    spawnParticleBurst(e.clientX, e.clientY, "accent");
                    const targetPill = document.querySelector(`[data-home-filter="${CSS.escape(tag)}"]`);
                    const postsSec = document.getElementById("posts");
                    if (targetPill) targetPill.click();
                    if (postsSec) postsSec.scrollIntoView({ behavior: "smooth" });
                });
            });
        }

        // Random Post Roaming Button
        const randomBtn = document.querySelector("[data-random-post]");
        if (randomBtn) {
            randomBtn.addEventListener("click", (e) => {
                const posts = (window.__SITE_SEARCH_DATA__ && window.__SITE_SEARCH_DATA__.posts) || [];
                if (!posts.length) return;
                const chosen = posts[Math.floor(Math.random() * posts.length)];
                spawnParticleBurst(e.clientX, e.clientY, "accent");
                showToast(`正在前往：${chosen.title}`);
                window.setTimeout(() => {
                    window.location.href = `${rootPrefix}${chosen.url}`;
                }, 260);
            });
        }
    }

    /* 11. Platform Shortcut Hint & Year */
    function initPlatformHints() {
        const yearEl = document.getElementById("copyrightYear");
        if (yearEl) yearEl.textContent = String(new Date().getFullYear());

        const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || "");
        document.querySelectorAll(".cmdk-kbd").forEach((kbd) => {
            kbd.textContent = isMac ? "⌘K" : "Ctrl K";
        });
    }

    /* 12. Copy Actions with Particle Burst Feedback */
    function initCopyButtons() {
        document.querySelectorAll("[data-copy-text]").forEach((btn) => {
            btn.addEventListener("click", async (e) => {
                e.preventDefault();
                e.stopPropagation();
                const text = btn.dataset.copyText || "";
                const label = btn.dataset.copyToast || "已复制到剪贴板";
                const prevText = btn.textContent;
                try {
                    await copyToClipboard(text);
                    spawnParticleBurst(e.clientX, e.clientY, "accent");
                    if (btn.dataset.feedbackInline === "true") {
                        btn.textContent = "已复制";
                        window.setTimeout(() => { btn.textContent = prevText; }, 1600);
                    }
                    showToast(label);
                } catch (_) {
                    showToast("复制失败，请手动选择复制");
                }
            });
        });

        document.querySelectorAll("[data-share-url]").forEach((btn) => {
            btn.addEventListener("click", async (e) => {
                const canonical = btn.dataset.shareUrl || window.location.href;
                try {
                    await copyToClipboard(canonical);
                    spawnParticleBurst(e.clientX, e.clientY, "accent");
                    showToast("文章链接已复制，可直接分享");
                } catch (_) {
                    showToast("请手动复制地址栏链接");
                }
            });
        });

        document.querySelectorAll(".code-copy-btn").forEach((btn) => {
            btn.addEventListener("click", async (e) => {
                const win = btn.closest(".code-window");
                const code = win ? win.querySelector("code") : null;
                if (!code) return;
                const prev = btn.textContent;
                try {
                    await copyToClipboard(code.textContent || "");
                    spawnParticleBurst(e.clientX, e.clientY, "accent");
                    btn.textContent = "已复制";
                    showToast("代码已复制到剪贴板");
                    window.setTimeout(() => { btn.textContent = prev; }, 1600);
                } catch (_) {
                    btn.textContent = "失败";
                    window.setTimeout(() => { btn.textContent = prev; }, 1600);
                }
            });
        });
    }

    /* 13. Local Like System (Homepage Quick-Like + Article Like + Particle Burst) */
    function syncLikedCards() {
        document.querySelectorAll("[data-like-card]").forEach((card) => {
            const slug = card.dataset.likeCard;
            let liked = false;
            try {
                liked = localStorage.getItem(`blog-like-${slug}`) === "1";
            } catch (_) {}
            card.classList.toggle("is-liked", liked);
            const quickBtn = card.querySelector("[data-card-quick-like]");
            if (quickBtn) {
                quickBtn.setAttribute("aria-pressed", liked ? "true" : "false");
                quickBtn.textContent = liked ? "♥ 已点亮" : "♡ 点亮";
            }
        });
    }

    function initHomepageQuickLikes() {
        document.querySelectorAll("[data-card-quick-like]").forEach((btn) => {
            btn.addEventListener("click", (e) => {
                e.preventDefault();
                e.stopPropagation();
                const slug = btn.dataset.cardQuickLike;
                if (!slug) return;
                const key = `blog-like-${slug}`;
                let current = false;
                try {
                    current = localStorage.getItem(key) === "1";
                } catch (_) {}
                const next = !current;
                try {
                    if (next) localStorage.setItem(key, "1");
                    else localStorage.removeItem(key);
                } catch (_) {}
                if (next) spawnParticleBurst(e.clientX, e.clientY, "like");
                syncLikedCards();
                showToast(next ? "已点亮这篇文章 ✨" : "已取消点亮");
            });
        });
    }

    function initLikeButtons() {
        const buttons = Array.from(document.querySelectorAll("[data-like-slug]"));
        if (!buttons.length) return;

        const slug = buttons[0].dataset.likeSlug;
        const storageKey = `blog-like-${slug}`;

        function renderAll(active) {
            buttons.forEach((btn) => {
                btn.classList.toggle("is-liked", active);
                btn.setAttribute("aria-pressed", active ? "true" : "false");
                const labelEl = btn.querySelector(".like-label");
                if (labelEl) {
                    labelEl.textContent = active ? "已点亮" : "点亮这篇";
                } else {
                    btn.textContent = active ? "♥ 已点亮" : "♡ 点亮这篇";
                }
            });
        }

        let initialLiked = false;
        try {
            initialLiked = localStorage.getItem(storageKey) === "1";
        } catch (_) {}
        renderAll(initialLiked);

        buttons.forEach((btn) => {
            btn.addEventListener("click", (e) => {
                let current = false;
                try {
                    current = localStorage.getItem(storageKey) === "1";
                } catch (_) {}
                const next = !current;
                try {
                    if (next) localStorage.setItem(storageKey, "1");
                    else localStorage.removeItem(storageKey);
                } catch (_) {}
                renderAll(next);
                if (next) spawnParticleBurst(e.clientX, e.clientY, "like");
                btn.classList.remove("is-pulsing");
                void btn.offsetWidth;
                btn.classList.add("is-pulsing");
                showToast(next ? "已点亮这篇文章 ✨" : "已取消点亮");
            });
        });
    }

    /* 14. Homepage & Tag Page Animated Tag Filtering */
    function initTagFiltering() {
        const homePills = Array.from(document.querySelectorAll("[data-home-filter]"));
        const homeCards = Array.from(document.querySelectorAll("[data-post-tags]"));
        const homeCountEl = document.querySelector("[data-posts-count]");

        if (homePills.length && homeCards.length) {
            homePills.forEach((pill) => {
                pill.addEventListener("click", () => {
                    const selected = pill.dataset.homeFilter || "all";
                    homePills.forEach((p) => p.classList.toggle("is-active", p === pill));
                    let visible = 0;
                    homeCards.forEach((card) => {
                        const tags = (card.dataset.postTags || "").split("|").filter(Boolean);
                        const match = selected === "all" || tags.includes(selected);
                        card.hidden = !match;
                        card.classList.remove("is-filtering-in");
                        if (match) {
                            if (!reducedMotion) {
                                void card.offsetWidth;
                                card.style.animationDelay = `${visible * 55}ms`;
                                card.classList.add("is-filtering-in");
                            }
                            visible += 1;
                        }
                    });
                    if (homeCountEl) {
                        homeCountEl.textContent = selected === "all"
                            ? `共 ${visible} 篇`
                            : `#${selected} · ${visible} 篇`;
                    }
                });
            });
        }

        const tagPills = Array.from(document.querySelectorAll("[data-tag-filter]"));
        const tagGroups = Array.from(document.querySelectorAll("[data-tag-group]"));

        function applyTagGroupFilter(selected) {
            if (!tagPills.length || !tagGroups.length) return;
            const exists = selected === "all" || tagGroups.some((g) => g.dataset.tagGroup === selected);
            const target = exists ? selected : "all";
            tagPills.forEach((p) => p.classList.toggle("is-active", p.dataset.tagFilter === target));
            tagGroups.forEach((g) => {
                g.hidden = target !== "all" && g.dataset.tagGroup !== target;
            });
        }

        if (tagPills.length && tagGroups.length) {
            tagPills.forEach((pill) => {
                pill.addEventListener("click", () => {
                    const selected = pill.dataset.tagFilter || "all";
                    applyTagGroupFilter(selected);
                    if (selected === "all") {
                        history.replaceState(null, "", window.location.pathname);
                    } else {
                        history.replaceState(null, "", `#${encodeURIComponent(selected)}`);
                    }
                });
            });

            const readHash = () => {
                const raw = decodeURIComponent(window.location.hash.replace(/^#/, "")).trim();
                if (raw) applyTagGroupFilter(raw);
            };
            readHash();
            window.addEventListener("hashchange", readHash);
        }
    }

    /* 15. Scroll State, Reading Progress & Sticky TOC Scroll-Spy */
    function initScrollAndReading() {
        const topbarWrap = document.querySelector(".topbar-wrap");
        const backToTop = document.getElementById("backToTop");
        const progressBar = document.getElementById("readingProgressBar");
        const tocPct = document.getElementById("tocProgressText");
        const articleEl = document.querySelector(".article-sheet");

        const tocCard = document.querySelector(".toc-card");
        const tocLinks = Array.from(document.querySelectorAll(".toc-link"));
        const headings = tocLinks
            .map((link) => {
                const id = (link.getAttribute("href") || "").replace(/^#/, "");
                return id ? document.getElementById(id) : null;
            })
            .filter(Boolean);
        let lastActiveIndex = -1;

        if (backToTop) {
            backToTop.addEventListener("click", () => {
                window.scrollTo({ top: 0, behavior: "smooth" });
            });
        }

        let ticking = false;
        let lastScrolled = null;
        let lastBackTop = null;
        const isHomeCinema = document.body.dataset.page === "home";

        function onScroll() {
            if (ticking) return;
            ticking = true;
            window.requestAnimationFrame(() => {
                ticking = false;
                const y = window.scrollY || window.pageYOffset;

                if (topbarWrap && !isHomeCinema) {
                    const scrolled = y > 16;
                    if (scrolled !== lastScrolled) {
                        lastScrolled = scrolled;
                        topbarWrap.classList.toggle("is-scrolled", scrolled);
                    }
                }
                if (backToTop) {
                    const showTop = y > 420;
                    if (showTop !== lastBackTop) {
                        lastBackTop = showTop;
                        backToTop.classList.toggle("is-visible", showTop);
                    }
                }

                if (articleEl && (progressBar || tocPct)) {
                    const rect = articleEl.getBoundingClientRect();
                    const articleTop = rect.top + y;
                    const total = Math.max(1, articleEl.offsetHeight - window.innerHeight * 0.65);
                    const ratio = Math.min(1, Math.max(0, (y - articleTop + 120) / total));
                    if (progressBar) progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
                    if (tocPct) tocPct.textContent = `${Math.round(ratio * 100)}%`;
                }

                if (headings.length) {
                    const spyOffset = Math.min(220, Math.max(150, window.innerHeight * 0.24));
                    let activeIndex = 0;
                    for (let i = 0; i < headings.length; i += 1) {
                        if (headings[i].getBoundingClientRect().top <= spyOffset) {
                            activeIndex = i;
                        } else {
                            break;
                        }
                    }
                    if (activeIndex !== lastActiveIndex) {
                        lastActiveIndex = activeIndex;
                        tocLinks.forEach((link, idx) => {
                            link.classList.toggle("is-active", idx === activeIndex);
                        });
                        const activeLink = tocLinks[activeIndex];
                        if (tocCard && activeLink) {
                            const targetScroll = activeLink.offsetTop - tocCard.clientHeight * 0.42;
                            tocCard.scrollTo({ top: Math.max(0, targetScroll), behavior: "smooth" });
                        }
                    }
                }
            });
        }

        window.addEventListener("scroll", onScroll, { passive: true });
        onScroll();
    }

    /* 16. Spatial Image Lightbox */
    function initLightbox() {
        const frames = document.querySelectorAll(".figure-frame img, .prose img[data-zoomable]");
        if (!frames.length) return;

        const overlay = document.createElement("div");
        overlay.className = "lightbox-backdrop";
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-modal", "true");
        overlay.setAttribute("aria-label", "图片预览");
        overlay.innerHTML = '<img class="lightbox-img" alt=""><div class="lightbox-caption"></div>';
        overlay.inert = true;
        document.body.appendChild(overlay);

        const fullImg = overlay.querySelector(".lightbox-img");
        const caption = overlay.querySelector(".lightbox-caption");

        function closeLightbox() {
            overlay.classList.remove("is-open");
            overlay.inert = true;
        }

        frames.forEach((img) => {
            const trigger = img.closest(".figure-frame") || img;
            trigger.addEventListener("click", () => {
                fullImg.src = img.currentSrc || img.src;
                fullImg.alt = img.alt || "";
                caption.textContent = img.alt || "";
                overlay.inert = false;
                overlay.classList.add("is-open");
            });
        });

        overlay.addEventListener("click", closeLightbox);
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && overlay.classList.contains("is-open")) {
                closeLightbox();
            }
        });
    }

    /* 17. Apple Spotlight Command Palette (Cmd+K / Ctrl+K) */
    function initSpotlightSearch() {
        const data = window.__SITE_SEARCH_DATA__ || { posts: [], tags: [] };

        const backdrop = document.createElement("div");
        backdrop.className = "cmdk-backdrop";
        backdrop.id = "cmdkBackdrop";
        backdrop.setAttribute("role", "dialog");
        backdrop.setAttribute("aria-modal", "true");
        backdrop.setAttribute("aria-label", "站内快捷搜索");
        backdrop.innerHTML = `
            <div class="cmdk-dialog" onclick="event.stopPropagation()">
                <div class="cmdk-input-row">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>
                    <input class="cmdk-input" id="cmdkInput" type="search" placeholder="搜索文章标题、标签、关键词或快捷指令…" autocomplete="off" spellcheck="false">
                    <button class="cmdk-esc" type="button" id="cmdkCloseBtn">ESC</button>
                </div>
                <div class="cmdk-results" id="cmdkResults"></div>
                <div class="cmdk-footer">
                    <span>↑↓ 移动选择 · ↵ 回车跳转</span>
                    <span>布文的博客 · 快捷搜索</span>
                </div>
            </div>
        `;
        backdrop.inert = true;
        document.body.appendChild(backdrop);

        const input = document.getElementById("cmdkInput");
        const resultsEl = document.getElementById("cmdkResults");
        const closeBtn = document.getElementById("cmdkCloseBtn");
        let activeIdx = 0;
        let currentActions = [];

        const quickCommands = [
            {
                group: "快捷操作",
                title: "切换明暗外观主题",
                sub: "在日光浅色与深空暗色之间执行环形流体切换",
                badge: "外观",
                keywords: "theme dark light 主题 暗黑 深色 浅色 日间 夜间",
                run: () => { closeCmdk(); window.toggleTheme(); }
            },
            {
                group: "快捷操作",
                title: "随机漫步一篇文章",
                sub: "随机打开博客中的一篇精选笔记",
                badge: "漫步 ✦",
                keywords: "random 随机 漫步 随便看看",
                run: () => {
                    closeCmdk();
                    const posts = data.posts || [];
                    if (posts.length) {
                        const chosen = posts[Math.floor(Math.random() * posts.length)];
                        window.location.href = `${rootPrefix}${chosen.url}`;
                    }
                }
            },
            {
                group: "快捷操作",
                title: "复制合作联系邮箱",
                sub: "tangpan1@mails.neu.edu.cn",
                badge: "邮箱",
                keywords: "email mail contact 邮箱 联系 合作 neu",
                run: async () => {
                    closeCmdk();
                    try {
                        await copyToClipboard("tangpan1@mails.neu.edu.cn");
                        showToast("已复制邮箱：tangpan1@mails.neu.edu.cn");
                    } catch (_) {}
                }
            },
            {
                group: "快捷操作",
                title: "复制 RSS 订阅源地址",
                sub: "https://blog.buwen.homes/rss.xml",
                badge: "RSS",
                keywords: "rss feed xml 订阅 阅读器",
                run: async () => {
                    closeCmdk();
                    try {
                        await copyToClipboard("https://blog.buwen.homes/rss.xml");
                        showToast("已复制 RSS 订阅地址");
                    } catch (_) {}
                }
            },
            {
                group: "快捷操作",
                title: "打开归档与标签索引",
                sub: "按主题浏览全部文章",
                badge: "页面",
                keywords: "tags archive 标签 归档 分类",
                run: () => { window.location.href = `${rootPrefix}tag.html`; }
            },
            {
                group: "快捷操作",
                title: "前往布文的 GitHub 主页",
                sub: "github.com/buwenjiayou",
                badge: "外部 ↗",
                keywords: "github repo 代码 仓库",
                run: () => { window.open("https://github.com/buwenjiayou", "_blank", "noopener,noreferrer"); closeCmdk(); }
            }
        ];

        function escapeHtml(str) {
            return String(str).replace(/[&<>"']/g, (ch) => ({
                "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
            }[ch]));
        }

        function renderResults(query) {
            const q = query.trim().toLowerCase();
            const postItems = (data.posts || [])
                .filter((p) => {
                    if (!q) return true;
                    const hay = `${p.title} ${p.description} ${(p.tags || []).join(" ")} ${p.date}`.toLowerCase();
                    return hay.includes(q);
                })
                .map((p) => ({
                    group: "博客文章",
                    title: p.title,
                    sub: p.description || (p.tags || []).map((t) => `#${t}`).join(" "),
                    badge: `${p.date} · ${p.readingMinutes || 1} 分钟`,
                    run: () => { window.location.href = `${rootPrefix}${p.url}`; }
                }));

            const tagItems = q
                ? (data.tags || [])
                    .filter((t) => t.name.toLowerCase().includes(q))
                    .map((t) => ({
                        group: "专题标签",
                        title: `#${t.name}`,
                        sub: `查看该标签下的 ${t.count} 篇文章`,
                        badge: `${t.count} 篇`,
                        run: () => { window.location.href = `${rootPrefix}tag.html#${encodeURIComponent(t.name)}`; }
                    }))
                : [];

            const cmdItems = quickCommands.filter((c) => {
                if (!q) return true;
                return `${c.title} ${c.sub} ${c.keywords}`.toLowerCase().includes(q);
            });

            currentActions = [...postItems, ...tagItems, ...cmdItems];
            activeIdx = 0;

            if (!currentActions.length) {
                resultsEl.innerHTML = `<div class="cmdk-empty">未找到与 “${escapeHtml(query)}” 匹配的文章或操作</div>`;
                return;
            }

            let html = "";
            let lastGroup = "";
            currentActions.forEach((item, idx) => {
                if (item.group !== lastGroup) {
                    lastGroup = item.group;
                    html += `<div class="cmdk-group-label">${escapeHtml(lastGroup)}</div>`;
                }
                html += `
                    <button class="cmdk-item${idx === 0 ? " is-selected" : ""}" type="button" data-cmdk-idx="${idx}">
                        <span class="cmdk-item-main">
                            <span class="cmdk-item-title">${escapeHtml(item.title)}</span>
                            <span class="cmdk-item-sub">${escapeHtml(item.sub)}</span>
                        </span>
                        <span class="cmdk-item-badge">${escapeHtml(item.badge)}</span>
                    </button>
                `;
            });
            resultsEl.innerHTML = html;

            resultsEl.querySelectorAll(".cmdk-item").forEach((btn) => {
                btn.addEventListener("mouseenter", () => {
                    activeIdx = Number(btn.dataset.cmdkIdx || 0);
                    syncSelection(false);
                });
                btn.addEventListener("click", () => {
                    const idx = Number(btn.dataset.cmdkIdx || 0);
                    if (currentActions[idx]) currentActions[idx].run();
                });
            });
        }

        function syncSelection(scrollIntoView) {
            const buttons = resultsEl.querySelectorAll(".cmdk-item");
            buttons.forEach((btn, idx) => {
                const selected = idx === activeIdx;
                btn.classList.toggle("is-selected", selected);
                if (selected && scrollIntoView) {
                    btn.scrollIntoView({ block: "nearest" });
                }
            });
        }

        function openCmdk() {
            backdrop.inert = false;
            backdrop.classList.add("is-open");
            input.value = "";
            renderResults("");
            window.setTimeout(() => input.focus(), 20);
        }

        function closeCmdk() {
            input.blur();
            backdrop.classList.remove("is-open");
            backdrop.inert = true;
        }

        document.querySelectorAll("[data-cmdk-open]").forEach((btn) => {
            btn.addEventListener("click", openCmdk);
        });
        closeBtn.addEventListener("click", closeCmdk);
        backdrop.addEventListener("click", closeCmdk);
        input.addEventListener("input", () => renderResults(input.value));

        document.addEventListener("keydown", (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                if (backdrop.classList.contains("is-open")) closeCmdk();
                else openCmdk();
                return;
            }
            if (!backdrop.classList.contains("is-open")) return;

            if (e.key === "Escape") {
                e.preventDefault();
                closeCmdk();
            } else if (e.key === "ArrowDown") {
                e.preventDefault();
                if (currentActions.length) {
                    activeIdx = (activeIdx + 1) % currentActions.length;
                    syncSelection(true);
                }
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                if (currentActions.length) {
                    activeIdx = (activeIdx - 1 + currentActions.length) % currentActions.length;
                    syncSelection(true);
                }
            } else if (e.key === "Enter") {
                if (currentActions[activeIdx]) {
                    e.preventDefault();
                    currentActions[activeIdx].run();
                }
            }
        });
    }

    /* Boot */
    initPlatformHints();
    initInteractiveSpatialCanvas();
    initSpatial3DCards();
    initMagneticControls();
    initNavGlider();
    initScrollReveal();
    initHomepageInstruments();
    initCopyButtons();
    initHomepageQuickLikes();
    initLikeButtons();
    syncLikedCards();
    initTagFiltering();
    initScrollAndReading();
    initLightbox();
    initSpotlightSearch();
    window.addEventListener("pageshow", syncLikedCards);
})();
