from __future__ import annotations

import datetime as dt
import hashlib
import html
import json
import re
from email.utils import format_datetime
from pathlib import Path
from urllib.parse import quote
from xml.sax.saxutils import escape as xml_escape


ROOT = Path(__file__).resolve().parents[1]
POSTS_DIR = ROOT / "posts"
DOCS_DIR = ROOT / "docs"
POST_DIR = DOCS_DIR / "post"
ASSETS_DIR = DOCS_DIR / "assets"

SITE_TITLE = "布文的博客"
SITE_URL = "https://blog.buwen.homes"
SITE_DESCRIPTION = "记录人工智能探索、科研实践、保研经验与生活系统复盘。"
GITHUB_URL = "https://github.com/buwenjiayou"


THEME_INIT_SCRIPT = """    <script>
        (function () {
            try {
                const saved = localStorage.getItem("site-theme");
                document.documentElement.dataset.theme = saved || "dark";
            } catch (_) {
                document.documentElement.dataset.theme = "dark";
            }
        })();
    </script>"""


def file_short_hash(path: Path) -> str:
    if not path.exists():
        return "1"
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    return digest[:8]


def parse_front_matter(text: str) -> tuple[dict[str, str], str]:
    normalized = text.replace("\r\n", "\n")
    if not normalized.startswith("---\n"):
        return {}, normalized
    end = normalized.find("\n---", 4)
    if end == -1:
        return {}, normalized
    raw = normalized[4:end].strip()
    body = normalized[end + 4 :].lstrip("\n")
    meta: dict[str, str] = {}
    for line in raw.splitlines():
        if ":" not in line:
            continue
        key, value = line.split(":", 1)
        meta[key.strip()] = value.strip().strip('"').strip("'")
    return meta, body


def parse_tags(raw: str) -> list[str]:
    raw = raw.strip()
    if not raw:
        return []
    if raw.startswith("[") and raw.endswith("]"):
        raw = raw[1:-1]
    tags = [item.strip().strip('"').strip("'") for item in raw.split(",")]
    return [tag for tag in tags if tag]


def slugify(value: str, fallback: str) -> str:
    value = value.lower().strip()
    value = re.sub(r"\s+", "-", value)
    value = re.sub(r"[^a-z0-9_-]+", "", value)
    value = re.sub(r"-{2,}", "-", value).strip("-")
    return value or fallback


def strip_heading_prefix(title: str) -> str:
    cleaned = re.sub(r"^[一二三四五六七八九十百千万0-9]+[、.\s]+", "", title.strip())
    return cleaned.strip()


def count_words(markdown: str) -> int:
    cleaned = re.sub(r"```.*?```", " ", markdown, flags=re.S)
    cleaned = re.sub(r"!\[[^\]]*\]\([^)]+\)", " ", cleaned)
    cleaned = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", cleaned)
    cleaned = re.sub(r"[#>*`_\-\[\]()]+" , " ", cleaned)
    cjk_chars = len(re.findall(r"[\u4e00-\u9fff]", cleaned))
    latin_words = len(re.findall(r"[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*", cleaned))
    return max(1, cjk_chars + latin_words)


def format_word_count(total: int) -> str:
    if total >= 10000:
        return f"{total / 10000:.1f}w"
    return f"{total:,}"


def inline_markdown(text: str) -> str:
    escaped = html.escape(text)
    escaped = re.sub(r"`([^`]+)`", r"<code>\1</code>", escaped)
    escaped = re.sub(r"!\[([^\]]*)\]\(([^)]+)\)", r'<img src="\2" alt="\1" loading="lazy" data-zoomable="true">', escaped)

    def replace_link(match: re.Match[str]) -> str:
        label, href = match.group(1), match.group(2)
        if href.startswith(("http://", "https://")):
            return f'<a href="{href}" target="_blank" rel="noopener noreferrer">{label}</a>'
        return f'<a href="{href}">{label}</a>'

    escaped = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", replace_link, escaped)
    escaped = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", escaped)
    escaped = re.sub(r"\*([^*]+)\*", r"<em>\1</em>", escaped)
    return escaped


def collect_headings(lines: list[str]) -> list[dict[str, object]]:
    headings: list[dict[str, object]] = []
    in_code = False
    sec_counter = 0
    for idx, raw_line in enumerate(lines):
        stripped = raw_line.strip()
        if stripped.startswith("```"):
            in_code = not in_code
            continue
        if in_code:
            continue
        match = re.match(r"^(#{1,4})\s+(.+)$", stripped)
        if match:
            level = len(match.group(1))
            raw_title = match.group(2).strip()
            sec_counter += 1
            sec_id = "sec-toc" if raw_title == "目录" else f"sec-{sec_counter}"
            headings.append(
                {
                    "line": idx,
                    "level": level,
                    "raw": raw_title,
                    "clean": strip_heading_prefix(raw_title),
                    "id": sec_id,
                }
            )
    return headings


def match_toc_anchor(item_text: str, headings: list[dict[str, object]]) -> str | None:
    target = strip_heading_prefix(item_text)
    if not target:
        return None
    for h in headings:
        if h["raw"] == "目录" or int(h["level"]) != 2:
            continue
        raw = str(h["raw"])
        clean = str(h["clean"])
        if target == clean or target == raw or target in raw or clean in target:
            return str(h["id"])
    return None


def markdown_to_html(markdown: str) -> tuple[str, list[dict[str, object]]]:
    lines = markdown.splitlines()
    headings = collect_headings(lines)
    heading_by_line = {int(h["line"]): h for h in headings}
    toc_entries = [
        {"id": str(h["id"]), "level": int(h["level"]), "text": str(h["raw"])}
        for h in headings
        if int(h["level"]) in (2, 3) and str(h["raw"]) != "目录"
    ]

    blocks: list[str] = []
    i = 0
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()
        if not stripped:
            i += 1
            continue

        # Fenced code block -> macOS Spatial Code Window
        if stripped.startswith("```"):
            language = stripped[3:].strip()
            code_lines: list[str] = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith("```"):
                code_lines.append(lines[i])
                i += 1
            i += 1
            class_name = f' class="language-{html.escape(language)}"' if language else ""
            lang_badge = html.escape(language.upper() if language else "CODE")
            code_body = html.escape("\n".join(code_lines))
            blocks.append(
                f"""<div class="code-window">
    <div class="code-window-bar">
        <span class="code-dots" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="code-lang">{lang_badge}</span>
        <button class="code-copy-btn" type="button">复制代码</button>
    </div>
    <pre><code{class_name}>{code_body}</code></pre>
</div>"""
            )
            continue

        # Horizontal rule
        if re.match(r"^(---+|\*\*\*+)$", stripped):
            blocks.append("<hr>")
            i += 1
            continue

        # Headings (including automatic inline TOC card enhancement)
        if i in heading_by_line:
            h_info = heading_by_line[i]
            level = int(h_info["level"])
            raw_title = str(h_info["raw"])
            sec_id = str(h_info["id"])
            i += 1

            if raw_title == "目录":
                while i < len(lines) and not lines[i].strip():
                    i += 1
                if i < len(lines) and re.match(r"^[-*]\s+", lines[i].strip()):
                    toc_items: list[str] = []
                    while i < len(lines) and re.match(r"^[-*]\s+", lines[i].strip()):
                        item_raw = re.sub(r"^[-*]\s+", "", lines[i].strip())
                        anchor = match_toc_anchor(item_raw, headings)
                        if anchor:
                            toc_items.append(f'<li><a href="#{html.escape(anchor)}">{inline_markdown(item_raw)}</a></li>')
                        else:
                            toc_items.append(f"<li>{inline_markdown(item_raw)}</li>")
                        i += 1
                    blocks.append(
                        f'<div class="inline-toc-card"><h2 class="inline-toc-title" id="{html.escape(sec_id)}">目录导览</h2><ul>{"".join(toc_items)}</ul></div>'
                    )
                    continue

            blocks.append(f'<h{level} id="{html.escape(sec_id)}">{inline_markdown(raw_title)}</h{level}>')
            continue

        # Standalone image -> Spatial Figure with Lightbox support
        img_match = re.match(r"^!\[([^\]]*)\]\(([^)]+)\)$", stripped)
        if img_match:
            alt_text = html.escape(img_match.group(1).strip())
            src_url = html.escape(img_match.group(2).strip())
            caption_html = f"<figcaption>{alt_text}</figcaption>" if alt_text else ""
            blocks.append(
                f'<figure class="spatial-figure"><div class="figure-frame"><img src="{src_url}" alt="{alt_text}" loading="lazy" data-zoomable="true"></div>{caption_html}</figure>'
            )
            i += 1
            continue

        # Unordered list
        if re.match(r"^[-*]\s+", stripped):
            items: list[str] = []
            while i < len(lines) and re.match(r"^[-*]\s+", lines[i].strip()):
                item = re.sub(r"^[-*]\s+", "", lines[i].strip())
                items.append(f"<li>{inline_markdown(item)}</li>")
                i += 1
            blocks.append("<ul>" + "".join(items) + "</ul>")
            continue

        # Ordered list
        if re.match(r"^\d+\.\s+", stripped):
            items = []
            while i < len(lines) and re.match(r"^\d+\.\s+", lines[i].strip()):
                item = re.sub(r"^\d+\.\s+", "", lines[i].strip())
                items.append(f"<li>{inline_markdown(item)}</li>")
                i += 1
            blocks.append("<ol>" + "".join(items) + "</ol>")
            continue

        # Blockquote (preserving multi-paragraph separation)
        if stripped.startswith(">"):
            quote_paras: list[list[str]] = [[]]
            while i < len(lines) and lines[i].strip().startswith(">"):
                q_line = lines[i].strip()[1:].strip()
                if not q_line:
                    if quote_paras[-1]:
                        quote_paras.append([])
                else:
                    quote_paras[-1].append(q_line)
                i += 1
            rendered_paras = "".join(
                f"<p>{inline_markdown(' '.join(p))}</p>" for p in quote_paras if p
            )
            blocks.append(f"<blockquote>{rendered_paras}</blockquote>")
            continue

        # Standard paragraph
        paragraph = [stripped]
        i += 1
        while (
            i < len(lines)
            and lines[i].strip()
            and not re.match(
                r"^(#{1,4})\s+|^[-*]\s+|^\d+\.\s+|^>|^```|^(---+|\*\*\*+)$|^!\[([^\]]*)\]\(([^)]+)\)$",
                lines[i].strip(),
            )
        ):
            paragraph.append(lines[i].strip())
            i += 1
        blocks.append(f"<p>{inline_markdown(' '.join(paragraph))}</p>")

    return "\n".join(blocks), toc_entries


def read_posts() -> list[dict[str, object]]:
    posts: list[dict[str, object]] = []
    POSTS_DIR.mkdir(exist_ok=True)
    for path in sorted(POSTS_DIR.glob("*.md")):
        if path.name.startswith("_"):
            continue
        meta, body = parse_front_matter(path.read_text(encoding="utf-8"))
        title = meta.get("title") or path.stem
        date = meta.get("date") or dt.date.today().isoformat()
        description = meta.get("description") or ""
        pdf = meta.get("pdf") or ""
        tags = parse_tags(meta.get("tags", ""))
        slug = slugify(meta.get("slug") or path.stem, f"post-{len(posts) + 1}")
        words = count_words(body)
        reading_minutes = max(1, round(words / 380))
        rendered_html, toc = markdown_to_html(body)
        posts.append(
            {
                "source": path,
                "title": title,
                "date": date,
                "description": description,
                "tags": tags,
                "slug": slug,
                "url": f"post/{slug}.html",
                "pdf": pdf,
                "words": words,
                "reading_minutes": reading_minutes,
                "toc": toc,
                "html": rendered_html,
            }
        )
    posts.sort(key=lambda item: str(item["date"]), reverse=True)
    return posts


def write_search_data(posts: list[dict[str, object]]) -> None:
    tag_counts: dict[str, int] = {}
    for post in posts:
        for tag in post["tags"]:
            tag_counts[str(tag)] = tag_counts.get(str(tag), 0) + 1

    payload = {
        "posts": [
            {
                "title": post["title"],
                "date": post["date"],
                "description": post["description"],
                "tags": post["tags"],
                "slug": post["slug"],
                "url": post["url"],
                "words": post["words"],
                "readingMinutes": post["reading_minutes"],
            }
            for post in posts
        ],
        "tags": [
            {"name": tag, "count": count}
            for tag, count in sorted(tag_counts.items(), key=lambda kv: (-kv[1], kv[0]))
        ],
    }
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    js_content = f"window.__SITE_SEARCH_DATA__ = {json.dumps(payload, ensure_ascii=False)};\n"
    (ASSETS_DIR / "search-data.js").write_text(js_content, encoding="utf-8", newline="\n")


def render_ambient_canvas() -> str:
    return """    <div class="spatial-canvas" aria-hidden="true">
        <div class="spatial-orb orb-1"></div>
        <div class="spatial-orb orb-2"></div>
        <div class="spatial-orb orb-3"></div>
        <div class="spatial-orb orb-4"></div>
        <div class="spatial-grid"></div>
        <div class="spatial-grain"></div>
    </div>"""


def render_topbar(root_prefix: str, active: str) -> str:
    def cls(key: str) -> str:
        return ' class="is-active"' if active == key else ""

    return f"""        <div class="topbar-wrap">
            <header class="topbar">
                <a class="brand" href="{root_prefix}" aria-label="返回首页">
                    <img class="brand-avatar" src="{root_prefix}assets/avatar.jpg" alt="布文头像">
                    <span class="brand-title">{SITE_TITLE}</span>
                </a>
                <div class="nav-cluster">
                    <nav class="nav" aria-label="站点导航">
                        <a href="{root_prefix}"{cls("home")}>主页</a>
                        <a href="{root_prefix}tag.html"{cls("tag")}>标签</a>
                        <a href="{root_prefix}rss.html"{cls("rss")}>RSS</a>
                        <a href="{GITHUB_URL}" target="_blank" rel="noopener noreferrer">GitHub<svg class="nav-ext-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7"></path><path d="M7 7h10v10"></path></svg></a>
                    </nav>
                    <span class="nav-divider" aria-hidden="true"></span>
                    <button class="cmdk-trigger" type="button" data-cmdk-open aria-label="打开站内搜索 (Ctrl+K)">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>
                        <span>搜索</span>
                        <kbd class="cmdk-kbd">⌘K</kbd>
                    </button>
                    <button class="theme-toggle" type="button" aria-label="切换明暗主题" onclick="toggleTheme(event)">
                        <svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>
                        <svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>
                    </button>
                </div>
            </header>
        </div>"""


def render_footer(root_prefix: str) -> str:
    return f"""        <footer class="site-footer">
            <span>Copyright © <span id="copyrightYear"></span> {SITE_TITLE}</span>
            <div class="footer-links">
                <a href="{root_prefix}tag.html">标签归档</a>
                <a href="{root_prefix}rss.html">RSS 订阅</a>
                <a href="{GITHUB_URL}" target="_blank" rel="noopener noreferrer">GitHub</a>
            </div>
        </footer>"""


def render_page_document(
    *,
    page_title: str,
    description: str,
    root_prefix: str,
    active_nav: str,
    shell_class: str,
    main_html: str,
    hashes: dict[str, str],
    top_overlay_html: str = "",
    extra_head_html: str = "",
) -> str:
    return f"""<!DOCTYPE html>
<html lang="zh-CN" data-theme="dark">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="{html.escape(description)}">
    <link rel="icon" href="{root_prefix}assets/avatar.jpg">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Space+Grotesk:wght@400;500;600;700&display=swap">
{extra_head_html}    <title>{html.escape(page_title)} - {SITE_TITLE}</title>
{THEME_INIT_SCRIPT}
    <link rel="stylesheet" href="{root_prefix}assets/spatial.css?v={hashes['css']}">
</head>
<body data-root-prefix="{root_prefix}">
{top_overlay_html}
{render_ambient_canvas()}
    <div class="site-shell {shell_class}">
{render_topbar(root_prefix, active_nav)}
        {main_html}
{render_footer(root_prefix)}
    </div>
    <button class="back-to-top" id="backToTop" type="button" aria-label="返回顶部">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"></path></svg>
    </button>
    <script src="{root_prefix}assets/search-data.js?v={hashes['search']}"></script>
    <script src="{root_prefix}assets/spatial.js?v={hashes['js']}"></script>
</body>
</html>
"""


def render_post(
    post: dict[str, object],
    newer_post: dict[str, object] | None,
    older_post: dict[str, object] | None,
    hashes: dict[str, str],
) -> str:
    slug = html.escape(str(post["slug"]))
    canonical_url = f"{SITE_URL}/{post['url']}"
    tags_html = "".join(
        f'<a class="tag-pill" href="../tag.html#{quote(str(tag))}">#{html.escape(str(tag))}</a>'
        for tag in post["tags"]
    )

    toolbar_buttons: list[str] = []
    if post.get("pdf"):
        toolbar_buttons.append(
            f"""<a class="action-chip primary-download" href="{html.escape(str(post['pdf']))}" download>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" x2="12" y1="15" y2="3"></line></svg>
                        <span>下载 PDF 原文</span>
                    </a>"""
        )

    like_btn = f"""<button class="action-chip like-button" type="button" data-like-slug="{slug}" aria-pressed="false" title="保存在当前浏览器">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"></path></svg>
                        <span class="like-label">点亮这篇</span>
                    </button>"""
    toolbar_buttons.append(like_btn)
    toolbar_buttons.append(
        f"""<button class="action-chip" type="button" data-share-url="{html.escape(canonical_url)}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
                        <span>分享链接</span>
                    </button>"""
    )

    neighbors: list[str] = []
    if newer_post:
        neighbors.append(
            f"""<a class="neighbor-card spotlight-card" href="{html.escape(str(newer_post['slug']))}.html">
                        <span class="neighbor-label">← 更新一篇 · {html.escape(str(newer_post['date']))}</span>
                        <span class="neighbor-title">{html.escape(str(newer_post['title']))}</span>
                    </a>"""
        )
    if older_post:
        neighbors.append(
            f"""<a class="neighbor-card spotlight-card is-next" href="{html.escape(str(older_post['slug']))}.html">
                        <span class="neighbor-label">更早一篇 · {html.escape(str(older_post['date']))} →</span>
                        <span class="neighbor-title">{html.escape(str(older_post['title']))}</span>
                    </a>"""
        )
    neighbors_html = f'<nav class="post-neighbors" aria-label="相邻文章">{"".join(neighbors)}</nav>' if neighbors else ""

    toc_list: list[dict[str, object]] = list(post["toc"])  # type: ignore[arg-type]
    has_toc = len(toc_list) >= 2
    toc_aside_html = ""
    if has_toc:
        toc_links = "".join(
            f'<a class="toc-link level-{int(item["level"])}" href="#{html.escape(str(item["id"]))}">{html.escape(str(item["text"]))}</a>'
            for item in toc_list
        )
        toc_aside_html = f"""            <aside class="toc-aside" aria-label="文章目录">
                <div class="toc-card glass-surface">
                    <div class="toc-head">
                        <span>本页目录</span>
                        <span class="toc-progress-text" id="tocProgressText">0%</span>
                    </div>
                    <nav class="toc-nav">
                        {toc_links}
                    </nav>
                </div>
            </aside>"""

    layout_cls = "reading-layout" if has_toc else "reading-layout no-toc"
    words_fmt = f"{int(post['words']):,}"
    mins = int(post["reading_minutes"])

    main_html = f"""<main class="{layout_cls}">
            <div>
                <article class="article-sheet glass-surface">
                    <header class="article-header">
                        <a class="article-back" href="../">← 返回主页</a>
                        <h1>{html.escape(str(post["title"]))}</h1>
                        <div class="article-meta-bar">
                            <time datetime="{html.escape(str(post['date']))}">{html.escape(str(post["date"]))}</time>
                            <span class="meta-sep">·</span>
                            <span>约 {mins} 分钟阅读</span>
                            <span class="meta-sep">·</span>
                            <span>{words_fmt} 字</span>
                            <div class="tag-row">{tags_html}</div>
                        </div>
                        <div class="article-toolbar">
                            {"".join(toolbar_buttons)}
                        </div>
                    </header>
                    <div class="prose">
{post["html"]}
                    </div>
                    <div class="article-end-divider">
                        <span class="end-note">如果这篇文章对你有启发，欢迎点亮留念或来信交流。</span>
                        {like_btn}
                    </div>
                </article>
                {neighbors_html}
            </div>
{toc_aside_html}
        </main>"""

    progress_overlay = '    <div class="reading-progress" aria-hidden="true"><div class="reading-progress-bar" id="readingProgressBar"></div></div>'
    extra_head = f'    <link rel="alternate" type="application/rss+xml" title="{SITE_TITLE}" href="../rss.xml">\n'

    return render_page_document(
        page_title=str(post["title"]),
        description=str(post["description"] or SITE_DESCRIPTION),
        root_prefix="../",
        active_nav="",
        shell_class="reading-shell",
        main_html=main_html,
        hashes=hashes,
        top_overlay_html=progress_overlay,
        extra_head_html=extra_head,
    )


def render_index_posts(posts: list[dict[str, object]]) -> str:
    if not posts:
        return """<!-- POSTS_START -->
            <section class="posts-section" id="posts" aria-label="文章列表">
                <div class="glass-surface page-hero-card">
                    <h2>暂未发布文章</h2>
                    <p>在仓库的 posts 目录新增 Markdown 文件并运行构建脚本后，首页会自动展示最新文章。</p>
                </div>
            </section>
            <!-- POSTS_END -->"""

    tag_counts: dict[str, int] = {}
    for post in posts:
        for tag in post["tags"]:
            tag_counts[str(tag)] = tag_counts.get(str(tag), 0) + 1

    sorted_tags = sorted(tag_counts.items(), key=lambda kv: (-kv[1], kv[0]))
    filter_buttons = [
        f'<button class="filter-pill is-active" type="button" data-home-filter="all">全部 <span class="pill-num">{len(posts)}</span></button>'
    ]
    for tag, count in sorted_tags:
        filter_buttons.append(
            f'<button class="filter-pill" type="button" data-home-filter="{html.escape(tag)}">#{html.escape(tag)} <span class="pill-num">{count}</span></button>'
        )

    cards: list[str] = []
    for idx, post in enumerate(posts[:12], start=1):
        slug = html.escape(str(post["slug"]))
        tag_pipe = html.escape("|".join(str(t) for t in post["tags"]))
        tags_html = "".join(f'<span class="tag-pill">#{html.escape(str(tag))}</span>' for tag in post["tags"])
        description = html.escape(str(post["description"] or "点击阅读这篇文章。"))
        featured_cls = " is-featured" if idx == 1 else ""
        featured_badge = '                                <span class="badge-featured">最新刊发</span>\n' if idx == 1 else ""
        pdf_badge = '                                <span class="badge-pdf">附 PDF 资料</span>\n' if post.get("pdf") else ""
        words_fmt = f"{int(post['words']):,}"
        mins = int(post["reading_minutes"])

        cards.append(
            f"""                    <a class="post-card spotlight-card{featured_cls}" href="{html.escape(str(post['url']))}" data-like-card="{slug}" data-post-tags="{tag_pipe}" data-tilt data-tilt-max="2.2" data-reveal>
                        <div class="post-card-top">
                            <div class="post-card-head-line">
                                <span class="post-index" aria-hidden="true">{idx:02d}</span>
                                <div class="post-meta-row">
                                    <time datetime="{html.escape(str(post['date']))}">{html.escape(str(post["date"]))}</time>
                                    <span class="meta-sep">·</span>
                                    <span>约 {mins} 分钟阅读</span>
                                    <span class="meta-sep">·</span>
                                    <span>{words_fmt} 字</span>
                                </div>
                            </div>
                            <div class="post-badges">
{featured_badge}{pdf_badge}                                <button class="card-quick-like" type="button" data-card-quick-like="{slug}" aria-pressed="false" title="点亮收藏到当前浏览器">♡ 点亮</button>
                            </div>
                        </div>
                        <h3>{html.escape(str(post["title"]))}</h3>
                        <p>{description}</p>
                        <div class="post-card-footer">
                            <div class="tag-row">{tags_html}</div>
                            <span class="read-more-hint">阅读全文 →</span>
                        </div>
                        <span class="post-card-beam" aria-hidden="true"></span>
                    </a>"""
        )

    return f"""<!-- POSTS_START -->
            <section class="posts-section" id="posts" aria-label="文章列表">
                <div class="section-bar">
                    <div class="section-title-group">
                        <h2>精选与最新文章</h2>
                        <span class="section-count" data-posts-count>共 {len(posts)} 篇</span>
                    </div>
                    <div class="filter-pills" role="tablist" aria-label="按标签筛选文章">
                        {"".join(filter_buttons)}
                    </div>
                </div>
                <div class="posts-grid">
{chr(10).join(cards)}
                </div>
            </section>
            <!-- POSTS_END -->"""


def render_hero_latest(posts: list[dict[str, object]]) -> str:
    if not posts:
        return """<!-- HERO_LATEST_START -->
                        <!-- HERO_LATEST_END -->"""
    latest = posts[0]
    return f"""<!-- HERO_LATEST_START -->
                        <div class="hero-latest">
                            <a class="latest-pill-link" href="{html.escape(str(latest['url']))}">
                                <span class="latest-badge">最新 · {html.escape(str(latest['date']))}</span>
                                <span class="latest-title">{html.escape(str(latest['title']))}</span>
                                <span class="latest-arrow" aria-hidden="true">→</span>
                            </a>
                            <button class="random-post-btn" type="button" data-random-post title="随机跳转到一篇文章">✦ 随机漫步</button>
                        </div>
                        <!-- HERO_LATEST_END -->"""


def render_stats_block(posts: list[dict[str, object]]) -> str:
    tag_count = len({str(tag) for post in posts for tag in post["tags"]})
    total_words = sum(int(post["words"]) for post in posts)
    if total_words >= 10000:
        word_attrs = f'data-count-target="{total_words / 10000:.1f}" data-count-decimals="1" data-count-suffix="w"'
    else:
        word_attrs = f'data-count-target="{total_words}" data-count-decimals="0" data-count-suffix=""'
    return f"""<!-- STATS_START -->
                        <div class="stats-grid" aria-label="博客统计">
                            <div class="stat-tile">
                                <strong data-count-target="{len(posts)}">{len(posts)}</strong>
                                <span>文章</span>
                            </div>
                            <div class="stat-tile">
                                <strong data-count-target="{tag_count}">{tag_count}</strong>
                                <span>标签</span>
                            </div>
                            <div class="stat-tile">
                                <strong {word_attrs}>{format_word_count(total_words)}</strong>
                                <span>总字数</span>
                            </div>
                        </div>
                        <!-- STATS_END -->"""


def render_spectrum_block(posts: list[dict[str, object]]) -> str:
    tag_counts: dict[str, int] = {}
    for post in posts:
        for tag in post["tags"]:
            tag_counts[str(tag)] = tag_counts.get(str(tag), 0) + 1
    if not tag_counts:
        return """<!-- SPECTRUM_START -->
                        <!-- SPECTRUM_END -->"""
    sorted_tags = sorted(tag_counts.items(), key=lambda kv: (-kv[1], kv[0]))
    segs = "".join(
        f'<button class="spectrum-seg" type="button" style="flex: {count};" data-spectrum-tag="{html.escape(tag)}" data-spectrum-count="{count}" aria-label="按标签 #{html.escape(tag)} 筛选"></button>'
        for tag, count in sorted_tags
    )
    return f"""<!-- SPECTRUM_START -->
                        <div class="spectrum-block">
                            <div class="spectrum-head">
                                <span>创作主题光谱</span>
                                <span class="spectrum-active-label" id="spectrumActiveLabel">悬停预览 · 点击联动筛选</span>
                            </div>
                            <div class="spectrum-track" role="group" aria-label="主题分布光谱">
                                {segs}
                            </div>
                        </div>
                        <!-- SPECTRUM_END -->"""


def update_index(posts: list[dict[str, object]], hashes: dict[str, str]) -> None:
    path = DOCS_DIR / "index.html"
    text = path.read_text(encoding="utf-8")

    text = re.sub(r"<!-- POSTS_START -->.*?<!-- POSTS_END -->", render_index_posts(posts), text, flags=re.S)
    text = re.sub(r"<!-- HERO_LATEST_START -->.*?<!-- HERO_LATEST_END -->", render_hero_latest(posts), text, flags=re.S)
    text = re.sub(r"<!-- STATS_START -->.*?<!-- STATS_END -->", render_stats_block(posts), text, flags=re.S)
    text = re.sub(r"<!-- SPECTRUM_START -->.*?<!-- SPECTRUM_END -->", render_spectrum_block(posts), text, flags=re.S)

    text = re.sub(r'assets/spatial\.css(?:\?v=[a-zA-Z0-9]+)?', f"assets/spatial.css?v={hashes['css']}", text)
    text = re.sub(r'assets/search-data\.js(?:\?v=[a-zA-Z0-9]+)?', f"assets/search-data.js?v={hashes['search']}", text)
    text = re.sub(r'assets/cinematic-fibres\.js(?:\?v=[a-zA-Z0-9]+)?', f"assets/cinematic-fibres.js?v={hashes['fibres']}", text)
    text = re.sub(r'assets/spatial\.js(?:\?v=[a-zA-Z0-9]+)?', f"assets/spatial.js?v={hashes['js']}", text)

    path.write_text(text, encoding="utf-8", newline="\n")


def render_tag_page(posts: list[dict[str, object]], hashes: dict[str, str]) -> str:
    labels: dict[str, list[dict[str, object]]] = {}
    for post in posts:
        for tag in post["tags"]:
            labels.setdefault(str(tag), []).append(post)

    sorted_tags = sorted(labels.keys(), key=lambda t: (-len(labels[t]), t))

    if not labels:
        main_html = """<main>
            <section class="page-hero-card glass-surface">
                <span class="status-eyebrow"><span class="status-dot"></span><span>专题与归档</span></span>
                <h1>专题标签</h1>
                <p>暂时还没有发布文章，待后续内容上线后，标签将自动归档所有学习笔记与研究总结。</p>
            </section>
        </main>"""
    else:
        pills = [
            f'<button class="filter-pill is-active" type="button" data-tag-filter="all">全部主题 <span class="pill-num">{len(labels)}</span></button>'
        ]
        groups: list[str] = []
        for tag in sorted_tags:
            tag_posts = labels[tag]
            pills.append(
                f'<button class="filter-pill" type="button" data-tag-filter="{html.escape(tag)}">#{html.escape(tag)} <span class="pill-num">{len(tag_posts)}</span></button>'
            )
            items_html = "".join(
                f"""<li>
                        <a class="tag-post-item" href="{html.escape(str(p['url']))}">
                            <span class="tag-post-title">{html.escape(str(p['title']))}</span>
                            <span class="tag-post-meta">{html.escape(str(p['date']))} · 约 {int(p['reading_minutes'])} 分钟</span>
                        </a>
                    </li>"""
                for p in tag_posts
            )
            groups.append(
                f"""                <section class="tag-group-card glass-surface spotlight-card" id="{html.escape(tag)}" data-tag-group="{html.escape(tag)}">
                    <div class="tag-group-head">
                        <h2><span class="hash-mark">#</span>{html.escape(tag)}</h2>
                        <span class="section-count">{len(tag_posts)} 篇文章</span>
                    </div>
                    <ul class="tag-post-list">
                        {items_html}
                    </ul>
                </section>"""
            )

        main_html = f"""<main>
            <section class="page-hero-card glass-surface">
                <span class="status-eyebrow"><span class="status-dot"></span><span>专题与归档</span></span>
                <h1>标签与专题索引</h1>
                <p>当前共整理 {len(labels)} 个主题标签、{len(posts)} 篇文章。点击下方胶囊可按主题聚焦筛选，也可按 <kbd class="cmdk-kbd">⌘K</kbd> 全站瞬时检索。</p>
                <div class="tag-cloud-bar" role="tablist" aria-label="标签筛选">
                    {"".join(pills)}
                </div>
            </section>
            <div class="tag-groups-stack">
{chr(10).join(groups)}
            </div>
        </main>"""

    return render_page_document(
        page_title="标签",
        description=f"{SITE_TITLE}标签与专题归档页",
        root_prefix="./",
        active_nav="tag",
        shell_class="narrow-shell",
        main_html=main_html,
        hashes=hashes,
    )


def render_rss_page(hashes: dict[str, str]) -> str:
    feed_url = f"{SITE_URL}/rss.xml"
    main_html = f"""<main>
            <section class="page-hero-card glass-surface">
                <span class="status-eyebrow"><span class="status-dot"></span><span>订阅中心</span></span>
                <h1>把新文章交给阅读器</h1>
                <p>无需反复刷新网页。复制下方标准 RSS 订阅地址，粘贴到你常用的阅读器中，每次博客更新都会安静地同步至你的收件箱。浏览器直接打开 XML 源文件看到代码属于正常现象。</p>
                <div class="rss-feed-capsule">
                    <code class="feed-url-code" id="feedUrl">{feed_url}</code>
                    <button class="btn-spatial primary" type="button" data-copy-text="{feed_url}" data-copy-toast="RSS 订阅地址已复制" data-feedback-inline="true">复制订阅地址</button>
                    <a class="btn-spatial" href="rss.xml">查看 XML 源文件</a>
                </div>
            </section>

            <section aria-label="推荐阅读器">
                <div class="section-bar">
                    <div class="section-title-group">
                        <h2>常用 RSS 阅读器</h2>
                        <span class="section-count">支持全平台同步阅读</span>
                    </div>
                </div>
                <div class="rss-bento-grid">
                    <a class="reader-card glass-surface spotlight-card" href="https://www.inoreader.com/" target="_blank" rel="noopener noreferrer">
                        <div class="reader-card-top">
                            <span>Inoreader</span>
                            <span aria-hidden="true">↗</span>
                        </div>
                        <p>功能完备的跨平台云端阅读器，适合重度资料整理、规则过滤与学术追踪。</p>
                    </a>
                    <a class="reader-card glass-surface spotlight-card" href="https://feedly.com/" target="_blank" rel="noopener noreferrer">
                        <div class="reader-card-top">
                            <span>Feedly</span>
                            <span aria-hidden="true">↗</span>
                        </div>
                        <p>界面清爽的经典在线阅读服务，Web 与移动端体验均衡，上手门槛极低。</p>
                    </a>
                    <a class="reader-card glass-surface spotlight-card" href="https://hyliu.me/fluent-reader/" target="_blank" rel="noopener noreferrer">
                        <div class="reader-card-top">
                            <span>Fluent Reader</span>
                            <span aria-hidden="true">↗</span>
                        </div>
                        <p>开源现代桌面与移动端本地 RSS 客户端，无账号依赖、干净克制。</p>
                    </a>
                    <a class="reader-card glass-surface spotlight-card" href="https://netnewswire.com/" target="_blank" rel="noopener noreferrer">
                        <div class="reader-card-top">
                            <span>NetNewsWire</span>
                            <span aria-hidden="true">↗</span>
                        </div>
                        <p>Apple 生态原生开源阅读器，支持 macOS 与 iOS iCloud 无缝同步。</p>
                    </a>
                </div>
            </section>
        </main>"""

    extra_head = f'    <link rel="alternate" type="application/rss+xml" title="{SITE_TITLE}" href="rss.xml">\n'
    return render_page_document(
        page_title="RSS 订阅",
        description=f"{SITE_TITLE} RSS 订阅说明",
        root_prefix="./",
        active_nav="rss",
        shell_class="narrow-shell",
        main_html=main_html,
        hashes=hashes,
        extra_head_html=extra_head,
    )


def write_post_list(posts: list[dict[str, object]]) -> None:
    label_colors = {
        "科研": "#0969da",
        "学习": "#1f883d",
        "项目": "#8250df",
        "生活": "#bc4c00",
    }
    data: dict[str, object] = {}
    for index, post in enumerate(posts, start=1):
        data[f"P{index}"] = {
            "labels": post["tags"],
            "postTitle": post["title"],
            "postUrl": post["url"],
            "createdDate": post["date"],
            "dateLabelColor": "#1f883d",
        }
        for tag in post["tags"]:
            label_colors.setdefault(str(tag), "#2563eb")
    data["labelColorDict"] = label_colors if posts else {}
    (DOCS_DIR / "postList.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8", newline="\n")


def write_rss(posts: list[dict[str, object]]) -> None:
    items = []
    for post in posts[:20]:
        date = dt.datetime.fromisoformat(str(post["date"])).replace(tzinfo=dt.timezone.utc)
        url = f"{SITE_URL}/{post['url']}"
        items.append(
            f"""    <item>
      <title>{xml_escape(str(post["title"]))}</title>
      <link>{xml_escape(url)}</link>
      <guid isPermaLink="true">{xml_escape(url)}</guid>
      <description>{xml_escape(str(post["description"]))}</description>
      <pubDate>{format_datetime(date)}</pubDate>
    </item>"""
        )
    rss = f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>{SITE_TITLE}</title>
    <link>{SITE_URL}/</link>
    <description>{SITE_DESCRIPTION}</description>
    <copyright>{SITE_TITLE}</copyright>
    <docs>http://www.rssboard.org/rss-specification</docs>
    <generator>scripts/build_posts.py</generator>
    <atom:link href="{SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
{chr(10).join(items)}
  </channel>
</rss>
"""
    (DOCS_DIR / "rss.xml").write_text(rss, encoding="utf-8", newline="\n")


def clean_generated_posts() -> None:
    POST_DIR.mkdir(exist_ok=True)
    for html_file in POST_DIR.glob("*.html"):
        html_file.unlink()


def main() -> None:
    posts = read_posts()
    write_search_data(posts)

    hashes = {
        "css": file_short_hash(ASSETS_DIR / "spatial.css"),
        "js": file_short_hash(ASSETS_DIR / "spatial.js"),
        "fibres": file_short_hash(ASSETS_DIR / "cinematic-fibres.js"),
        "search": file_short_hash(ASSETS_DIR / "search-data.js"),
    }

    clean_generated_posts()
    for idx, post in enumerate(posts):
        newer_post = posts[idx - 1] if idx > 0 else None
        older_post = posts[idx + 1] if idx + 1 < len(posts) else None
        (POST_DIR / f"{post['slug']}.html").write_text(
            render_post(post, newer_post, older_post, hashes),
            encoding="utf-8",
            newline="\n",
        )

    update_index(posts, hashes)
    (DOCS_DIR / "tag.html").write_text(render_tag_page(posts, hashes), encoding="utf-8", newline="\n")
    (DOCS_DIR / "rss.html").write_text(render_rss_page(hashes), encoding="utf-8", newline="\n")
    write_post_list(posts)
    write_rss(posts)
    print(f"Generated {len(posts)} post(s).")


if __name__ == "__main__":
    main()
