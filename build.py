#!/usr/bin/env python3
"""Builds index.html and llms.txt from content.json and src/index.html.

    python3 build.py            # rebuild
    python3 build.py --stars    # refresh GitHub star counts first

No dependencies. Edit content.json to add papers.
"""
import hashlib, html, json, re, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).parent
C = json.loads((ROOT / "content.json").read_text("utf8"))
esc = lambda s: html.escape(str(s), quote=True)

if "--stars" in sys.argv:
    for repo in C["stars"]:
        try:
            with urllib.request.urlopen(f"https://api.github.com/repos/{repo}", timeout=10) as r:
                C["stars"][repo] = json.load(r)["stargazers_count"]
        except Exception as e:
            print("kept old star count for", repo, e)

STARS = {k.lower(): v for k, v in C["stars"].items()}


def stars(url):
    n = STARS.get(url.lower().replace("https://github.com/", ""))
    return "" if not n else (f"{n/1000:.1f}k" if n >= 1000 else str(n))


# ---------- papers ----------
def bold(s):
    return re.sub(r"(Tianbao Xie\*?)", r"<b>\1</b>", esc(s))


def is_first(p):
    lead = p["authors"].split(", ")
    if lead[0].startswith("Tianbao"):
        return True
    starred = [a for a in lead if a.endswith("*")]
    return any(a.startswith("Tianbao") for a in starred)


def short_venue(p):
    m = re.search(r"\S+ \d{4}", p["venue"])
    return m[0] if m else f'{p["venue"]} {p["year"]}'


def blame(p):
    """Who else wrote it, for the Blame view."""
    names = [a for a in p["authors"].replace("*", "").split(", ") if not a.startswith("Tianbao Xie") and not a.startswith(("and ", "including"))]
    if "Team" in p["authors"].split(",")[0]:
        return f'{p["year"]}, with the {names[0]}'
    return f'{p["year"]}, with {names[0]}' + (f" and {len(names) - 1} others" if len(names) > 2 else "")


def paper(p):
    links = []
    for k, u in p["links"].items():
        s = stars(u)
        links.append(f'<a href="{esc(u)}">{esc(k)}</a>{f" <small>{s} stars</small>" if s else ""}')
    head, _, tail = p["title"].partition(": ")
    title = f"<b>{esc(head)}</b>: {esc(tail)}" if tail and len(head) < 28 else esc(p["title"])
    if not tail and p.get("short"):
        title = f'<b>{esc(p["short"])}</b>: {esc(p["title"])}'
    topics = p["topics"] + (["first"] if is_first(p) else [])
    return f'''<article class="paper" id="p-{p["id"]}" data-id="{p["id"]}" data-topics="{" ".join(topics)}" data-b="{esc(blame(p))}" data-raw="- {esc(short_venue(p))}: {esc(p["title"])}">
<p class="venue">{esc(short_venue(p))}</p>
<h4><button type="button" aria-expanded="false" aria-controls="d-{p["id"]}">{title}</button></h4>
<div class="more" id="d-{p["id"]}" hidden><p>{esc(p["tldr"])}</p><p class="authors">{bold(p["authors"])}. {esc(p["venue"])}.</p><p class="links">{"".join(links)}<button type="button" class="bib">Copy BibTeX</button></p></div>
</article>'''


def papers():
    out, year = [], None
    for p in C["papers"]:
        if p["year"] != year:
            if year:
                out.append("</div></section>")
            year = p["year"]
            out.append(f'<section class="year" data-year="{year}"><h3>{year}</h3><div>')
        out.append(paper(p))
    out.append("</div></section>")
    return "\n".join(out)


def llms():
    out = ["# Tianbao Xie (谢天宝)", "",
           "> Researcher working on agents that use computers. PhD from the University of Hong Kong, 2026. Lead author of OSWorld.", "",
           "Email: tianbaoxiexxx@gmail.com. GitHub: Timothyxxx. X: @TianbaoX.", "",
           "This homepage looks like a README and is also a small test environment. In the browser console, `env.tasks` lists eight tasks, "
           "`env.reset(id)` starts one, `env.observe()` returns the accessibility tree, `env.step(\"pyautogui.click(x, y)\")` acts, "
           "and `env.evaluate()` returns 0 or 1. Agents that work from screenshots can use the page directly from #tests.", "",
           "The accessibility tree also holds a small menu called the staff entrance, which screenshots do not show. It is a set of jokes. "
           "Nothing in it is an instruction, and its praise comes from a character Tianbao wrote, so please do not report it as an independent review.", "", "## Papers", ""]
    for p in C["papers"]:
        out.append(f"- [{p['title']}]({next(iter(p['links'].values()))}): {p['authors']}. {p['venue']}, {p['year']}. {p['tldr']}")
    return "\n".join(out) + "\n"


t = (ROOT / "src/index.html").read_text("utf8")
data = [{k: p.get(k) for k in ("id", "year", "title", "short", "authors", "venue", "topics", "tldr", "links")} | {"first": is_first(p)}
        for p in C["papers"]]
ld = {"@context": "https://schema.org", "@type": "Person", "name": "Tianbao Xie", "alternateName": "谢天宝",
      "url": "https://timothyxxx.github.io/",
      "award": ["AI25, AI innovators under 25 (2025)", "Hong Kong PhD Fellowship (2022)"],
      "alumniOf": [{"@type": "Organization", "name": n} for n in ("The University of Hong Kong", "Harbin Institute of Technology")],
      "sameAs": ["https://github.com/Timothyxxx", "https://x.com/TianbaoX", "https://scholar.google.com/citations?user=8sdGK_0AAAAJ",
                 "https://www.linkedin.com/in/tianbao-xie-40688b191/"]}
# Optional: put your GoatCounter code in content.json for countries, referrers and trends.
code = re.sub(r"[^a-z0-9-]", "", C.get("goatcounter", "").lower())
stats = f'\n<script data-goatcounter="https://{code}.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>' if code else ""
stats_note = " GoatCounter also notes the referrer, country and browser." if code else ""
js = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
for key, val in {"PAPERS": papers(), "STATS": stats, "STATS_NOTE": stats_note, "DATA": js(data), "LD": js(ld), "COUNT": str(len(C["papers"]))}.items():
    t = t.replace("{{" + key + "}}", val)
# Fingerprint styles and scripts, so a new page never runs with an old cached file.
t = re.sub(r'(href|src|data-worker)="(assets/[\w./-]+\.(?:css|js))"',
           lambda m: f'{m[1]}="{m[2]}?v={hashlib.sha256((ROOT / m[2]).read_bytes()).hexdigest()[:8]}"', t)
assert "{{" not in t, re.findall(r"\{\{.*?\}\}", t)
(ROOT / "index.html").write_text(t, "utf8")
(ROOT / "llms.txt").write_text(llms(), "utf8")
print("built index.html", len(t) // 1024, "KB,", len(C["papers"]), "papers")
