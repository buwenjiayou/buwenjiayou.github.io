/* ==========================================================================
   Buwen's Space — Apple Spatial Interactive Runtime
   Spotlight Search (Cmd/Ctrl+K) · Scroll-Spy TOC · Lightbox · Glass Physics
   ========================================================================== */

(function () {
    "use strict";

    const rootPrefix = document.body.dataset.rootPrefix || "./";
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

    /* 2. Clipboard Copy Utility (HTTPS + file:// compatible) */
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

    /* 3. Theme Switcher */
    window.toggleTheme = function toggleTheme() {
        const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
        const next = current === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        try {
            localStorage.setItem("site-theme", next);
        } catch (_) {}
        showToast(next === "dark" ? "已切换至深空暗色外观" : "已切换至日光浅色外观");
    };

    /* 4. Copyright Year & Platform Shortcut Hint */
    function initPlatformHints() {
        const yearEl = document.getElementById("copyrightYear");
        if (yearEl) yearEl.textContent = String(new Date().getFullYear());

        const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || "");
        document.querySelectorAll(".cmdk-kbd").forEach((kbd) => {
            kbd.textContent = isMac ? "⌘K" : "Ctrl K";
        });
    }

    /* 5. Pointer-Tracked Specular Spotlight on Glass Cards */
    function initSpotlightCards() {
        if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
        let rafId = 0;
        let pendingCard = null;
        let lastX = 0;
        let lastY = 0;

        document.addEventListener("pointermove", (e) => {
            const card = e.target.closest(".spotlight-card");
            if (!card) return;
            pendingCard = card;
            lastX = e.clientX;
            lastY = e.clientY;
            if (rafId) return;
            rafId = window.requestAnimationFrame(() => {
                rafId = 0;
                if (!pendingCard) return;
                const rect = pendingCard.getBoundingClientRect();
                pendingCard.style.setProperty("--mx", `${(lastX - rect.left).toFixed(1)}px`);
                pendingCard.style.setProperty("--my", `${(lastY - rect.top).toFixed(1)}px`);
            });
        }, { passive: true });
    }

    /* 6. Copy Actions (Email, RSS URL, Article Share, Code Blocks) */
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
            btn.addEventListener("click", async () => {
                const canonical = btn.dataset.shareUrl || window.location.href;
                try {
                    await copyToClipboard(canonical);
                    showToast("文章链接已复制，可直接分享");
                } catch (_) {
                    showToast("请手动复制地址栏链接");
                }
            });
        });

        document.querySelectorAll(".code-copy-btn").forEach((btn) => {
            btn.addEventListener("click", async () => {
                const win = btn.closest(".code-window");
                const code = win ? win.querySelector("code") : null;
                if (!code) return;
                const prev = btn.textContent;
                try {
                    await copyToClipboard(code.textContent || "");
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

    /* 7. Local Like System (Backward Compatible with blog-like-<slug>) */
    function syncLikedCards() {
        document.querySelectorAll("[data-like-card]").forEach((card) => {
            const slug = card.dataset.likeCard;
            let liked = false;
            try {
                liked = localStorage.getItem(`blog-like-${slug}`) === "1";
            } catch (_) {}
            card.classList.toggle("is-liked", liked);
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
            btn.addEventListener("click", () => {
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
                btn.classList.remove("is-pulsing");
                void btn.offsetWidth;
                btn.classList.add("is-pulsing");
                showToast(next ? "已点亮这篇文章（保存在当前浏览器）" : "已取消点亮");
            });
        });
    }

    /* 8. Homepage & Tag Page Interactive Filtering */
    function initTagFiltering() {
        // Homepage live tag filter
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
                        if (match) visible += 1;
                    });
                    if (homeCountEl) {
                        homeCountEl.textContent = selected === "all"
                            ? `共 ${visible} 篇`
                            : `#${selected} · ${visible} 篇`;
                    }
                });
            });
        }

        // Tag page filter + hash deep-linking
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

    /* 9. Scroll state, Reading Progress & Sticky TOC Scroll-Spy */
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

    /* 10. Spatial Image Lightbox */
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

    /* 11. Apple Spotlight Command Palette (Cmd+K / Ctrl+K) */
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
                    <span>布文的博客 · Spotlight</span>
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
                sub: "在日光丝绸浅色与深空暗色之间即时切换",
                badge: "外观",
                keywords: "theme dark light 主题 暗黑 深色 浅色 日间 夜间",
                run: () => { closeCmdk(); window.toggleTheme(); }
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
                    badge: `${p.date} · ${p.readingMinutes || 1} min`,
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
    initSpotlightCards();
    initCopyButtons();
    initLikeButtons();
    syncLikedCards();
    initTagFiltering();
    initScrollAndReading();
    initLightbox();
    initSpotlightSearch();
    window.addEventListener("pageshow", syncLikedCards);
})();
