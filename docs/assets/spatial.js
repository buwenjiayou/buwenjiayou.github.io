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

    /* 2. Micro-Particle Starlight Burst FX */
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
        const layer = ensureBurstLayer();
        const palettes = {
            like: ["#f43f5e", "#fb7185", "#f97316", "#fda4af", "#fbbf24"],
            accent: ["#3b82f6", "#06b6d4", "#8b5cf6", "#60a5fa", "#34d399"]
        };
        const colors = palettes[mode] || palettes.accent;
        const count = mode === "like" ? 14 : 11;

        for (let i = 0; i < count; i += 1) {
            const p = document.createElement("span");
            p.className = "fx-particle";
            const size = 4 + Math.random() * 4.5;
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
            const dist = 26 + Math.random() * 38;
            const dx = Math.cos(angle) * dist;
            const dy = Math.sin(angle) * dist - 6;
            const color = colors[i % colors.length];

            p.style.width = `${size.toFixed(1)}px`;
            p.style.height = `${size.toFixed(1)}px`;
            p.style.left = `${clientX - size / 2}px`;
            p.style.top = `${clientY - size / 2}px`;
            p.style.background = color;
            p.style.boxShadow = `0 0 10px ${color}`;
            layer.appendChild(p);

            const anim = p.animate(
                [
                    { transform: "translate3d(0, 0, 0) scale(0.5)", opacity: 1 },
                    { transform: `translate3d(${(dx * 0.7).toFixed(1)}px, ${(dy * 0.7).toFixed(1)}px, 0) scale(1.15)`, opacity: 0.92, offset: 0.45 },
                    { transform: `translate3d(${dx.toFixed(1)}px, ${(dy + 10).toFixed(1)}px, 0) scale(0)`, opacity: 0 }
                ],
                { duration: 520 + Math.random() * 180, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
            );
            anim.onfinish = () => p.remove();
        }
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

    /* 5. Interactive Silk Aurora & Starlight Constellation Canvas */
    function initInteractiveSpatialCanvas() {
        if (reducedMotion) return;
        const container = document.querySelector(".spatial-canvas");
        if (!container) return;

        const canvas = document.createElement("canvas");
        canvas.className = "interactive-stage-canvas";
        canvas.setAttribute("aria-hidden", "true");
        container.insertBefore(canvas, container.firstChild);

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let width = 0;
        let height = 0;
        let dpr = 1;
        let time = 0;

        const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };
        const ripples = [];
        const nodes = [];

        function resize() {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            const targetCount = width < 680 ? 22 : 40;
            while (nodes.length < targetCount) {
                nodes.push({
                    x: Math.random() * width,
                    y: Math.random() * height,
                    vx: (Math.random() - 0.5) * 0.36,
                    vy: (Math.random() - 0.5) * 0.36,
                    r: 1.3 + Math.random() * 1.9,
                    phase: Math.random() * Math.PI * 2
                });
            }
            if (nodes.length > targetCount) nodes.length = targetCount;
        }

        resize();
        window.addEventListener("resize", resize, { passive: true });

        window.addEventListener("pointermove", (e) => {
            pointer.tx = e.clientX;
            pointer.ty = e.clientY;
            if (!pointer.active) {
                pointer.x = e.clientX;
                pointer.y = e.clientY;
                pointer.active = true;
            }
        }, { passive: true });

        window.addEventListener("pointerdown", (e) => {
            if (ripples.length < 4) {
                ripples.push({ x: e.clientX, y: e.clientY, r: 4, alpha: 0.42 });
            }
        }, { passive: true });

        function drawSilkRibbon(isDark, yRatio, amp, freq, speed, colorStops) {
            ctx.save();
            ctx.beginPath();
            const baseY = height * yRatio;
            const steps = 28;
            for (let s = 0; s <= steps; s += 1) {
                const x = (width * s) / steps;
                const distToMouse = pointer.active ? Math.abs(x - pointer.x) : 9999;
                const mousePull = pointer.active && distToMouse < 340
                    ? ((1 - distToMouse / 340) * (pointer.y - baseY) * 0.16)
                    : 0;
                const y = baseY
                    + Math.sin(s * freq + time * speed) * amp
                    + Math.cos(s * (freq * 0.6) - time * (speed * 0.8)) * (amp * 0.55)
                    + mousePull;
                if (s === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            const grad = ctx.createLinearGradient(0, 0, width, 0);
            grad.addColorStop(0, colorStops[0]);
            grad.addColorStop(0.5, colorStops[1]);
            grad.addColorStop(1, colorStops[2]);
            ctx.strokeStyle = grad;
            ctx.lineWidth = isDark ? 1.6 : 1.4;
            ctx.stroke();
            ctx.restore();
        }

        function tick() {
            if (document.hidden) {
                window.requestAnimationFrame(tick);
                return;
            }
            time += 0.014;
            ctx.clearRect(0, 0, width, height);

            const isDark = document.documentElement.dataset.theme === "dark";

            if (pointer.active) {
                pointer.x += (pointer.tx - pointer.x) * 0.11;
                pointer.y += (pointer.ty - pointer.y) * 0.11;

                // Soft interactive cursor aurora halo
                const aura = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 260);
                if (isDark) {
                    aura.addColorStop(0, "rgba(96, 165, 250, 0.12)");
                    aura.addColorStop(0.5, "rgba(139, 92, 246, 0.05)");
                    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
                } else {
                    aura.addColorStop(0, "rgba(59, 130, 246, 0.10)");
                    aura.addColorStop(0.5, "rgba(14, 165, 233, 0.045)");
                    aura.addColorStop(1, "rgba(255, 255, 255, 0)");
                }
                ctx.fillStyle = aura;
                ctx.fillRect(0, 0, width, height);
            }

            // Flowing optical silk wave lines
            if (isDark) {
                drawSilkRibbon(true, 0.24, 34, 0.28, 0.9, ["rgba(59,130,246,0)", "rgba(96,165,250,0.20)", "rgba(34,211,238,0)"]);
                drawSilkRibbon(true, 0.56, 42, 0.22, 0.68, ["rgba(139,92,246,0)", "rgba(167,139,250,0.15)", "rgba(59,130,246,0)"]);
            } else {
                drawSilkRibbon(false, 0.24, 34, 0.28, 0.9, ["rgba(37,99,235,0)", "rgba(37,99,235,0.14)", "rgba(14,165,233,0)"]);
                drawSilkRibbon(false, 0.56, 42, 0.22, 0.68, ["rgba(124,58,237,0)", "rgba(99,102,241,0.11)", "rgba(14,165,233,0)"]);
            }

            // Update & draw constellation micro-nodes
            const linkDist = width < 680 ? 115 : 150;
            for (let i = 0; i < nodes.length; i += 1) {
                const n = nodes[i];
                n.x += n.vx;
                n.y += n.vy;

                if (pointer.active) {
                    const dx = pointer.x - n.x;
                    const dy = pointer.y - n.y;
                    const d = Math.hypot(dx, dy);
                    if (d < 200 && d > 1) {
                        const pull = (1 - d / 200) * 0.016;
                        n.x += dx * pull;
                        n.y += dy * pull;
                    }
                }

                if (n.x < -20) n.x = width + 20;
                if (n.x > width + 20) n.x = -20;
                if (n.y < -20) n.y = height + 20;
                if (n.y > height + 20) n.y = -20;

                const twinkle = 0.5 + 0.5 * Math.sin(time * 2.2 + n.phase);
                ctx.beginPath();
                ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
                ctx.fillStyle = isDark
                    ? `rgba(147, 197, 253, ${(0.22 + twinkle * 0.36).toFixed(3)})`
                    : `rgba(37, 99, 235, ${(0.16 + twinkle * 0.26).toFixed(3)})`;
                ctx.fill();

                for (let j = i + 1; j < nodes.length; j += 1) {
                    const m = nodes[j];
                    const dist = Math.hypot(n.x - m.x, n.y - m.y);
                    if (dist < linkDist) {
                        const alpha = (1 - dist / linkDist) * (isDark ? 0.16 : 0.11);
                        ctx.beginPath();
                        ctx.moveTo(n.x, n.y);
                        ctx.lineTo(m.x, m.y);
                        ctx.strokeStyle = isDark
                            ? `rgba(125, 211, 252, ${alpha.toFixed(3)})`
                            : `rgba(59, 130, 246, ${alpha.toFixed(3)})`;
                        ctx.lineWidth = 0.85;
                        ctx.stroke();
                    }
                }

                if (pointer.active) {
                    const pDist = Math.hypot(n.x - pointer.x, n.y - pointer.y);
                    if (pDist < 175) {
                        const pAlpha = (1 - pDist / 175) * (isDark ? 0.28 : 0.20);
                        ctx.beginPath();
                        ctx.moveTo(n.x, n.y);
                        ctx.lineTo(pointer.x, pointer.y);
                        ctx.strokeStyle = isDark
                            ? `rgba(96, 165, 250, ${pAlpha.toFixed(3)})`
                            : `rgba(37, 99, 235, ${pAlpha.toFixed(3)})`;
                        ctx.lineWidth = 1;
                        ctx.stroke();
                    }
                }
            }

            // Click shockwave ripples
            for (let k = ripples.length - 1; k >= 0; k -= 1) {
                const rp = ripples[k];
                rp.r += 4.2;
                rp.alpha *= 0.94;
                if (rp.alpha < 0.015) {
                    ripples.splice(k, 1);
                    continue;
                }
                ctx.beginPath();
                ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
                ctx.strokeStyle = isDark
                    ? `rgba(125, 211, 252, ${rp.alpha.toFixed(3)})`
                    : `rgba(37, 99, 235, ${(rp.alpha * 0.8).toFixed(3)})`;
                ctx.lineWidth = 1.4;
                ctx.stroke();
            }

            window.requestAnimationFrame(tick);
        }

        window.requestAnimationFrame(tick);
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
        // Live UTC+8 Clock
        const clockEl = document.getElementById("liveTelemetryClock");
        if (clockEl) {
            const updateClock = () => {
                const now = new Date();
                const hh = String(now.getHours()).padStart(2, "0");
                const mm = String(now.getMinutes()).padStart(2, "0");
                const ss = String(now.getSeconds()).padStart(2, "0");
                clockEl.textContent = `UTC+8 · ${hh}:${mm}:${ss}`;
            };
            updateClock();
            window.setInterval(updateClock, 1000);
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
        function onScroll() {
            if (ticking) return;
            ticking = true;
            window.requestAnimationFrame(() => {
                ticking = false;
                const y = window.scrollY || window.pageYOffset;

                if (topbarWrap) topbarWrap.classList.toggle("is-scrolled", y > 16);
                if (backToTop) backToTop.classList.toggle("is-visible", y > 420);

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
