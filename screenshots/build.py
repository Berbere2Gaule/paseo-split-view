"""Builds the store illustrations assets/screenshot-en.png and assets/screenshot-fr.png.

Fills screenshots/template.html with each language's strings and renders it with headless Chrome.
Usage: python screenshots/build.py [path/to/chrome]
"""

import html
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEMPLATE = ROOT / "screenshots" / "template.html"
OUT = ROOT / "screenshots" / "out"

STRINGS = {
    "en": {
        "lang": "en",
        "splitView": "Split view",
        "workspaces": "Workspaces",
        "devicesOnline": "2 devices online",
        "ws1": "Fix OAuth token refresh race",
        "ws2": "Migrate checkout form to Zod v4",
        "ws3": "Add keyboard navigation to table",
        "ws4": "Investigate p99 latency spike",
        "ws5": "Tune PostgreSQL connection pool",
        "ws6": "Rate limiter sliding window tests",
        "t2m": "2m", "t1h": "1h", "t4h": "4h", "tnow": "now", "t3h": "3h", "t1d": "1d",
        "running": "Running",
        "readOnly": "Read-only",
        "high": "High",
        "composerPlaceholder": "Message agent, @files, /commands",
        "leftPrompt": "Parallel API calls after idle are triggering duplicate refresh requests and "
        "logging the user out. Can you deduplicate the in-flight refresh promise and add a "
        "regression test?",
        "leftTool": "Edited src/auth/session.ts and tests/session.test.ts",
        "leftAnswer": "Found the race in <code>ensureFreshToken()</code>: concurrent 401 retries each "
        "rotated the single-use refresh token, so the second request revoked the session.",
        "leftBullet1": "Shared the active refresh promise across concurrent callers.",
        "leftBullet2": "Added a 10-way parallel 401 test asserting exactly <strong>1</strong> refresh call.",
        "leftBullet3": "All 42 unit tests pass (<code>vitest run</code>).",
        "leftStatus": "Running integration suite…",
        "rightPrompt": "Check the nginx upstream logs on prod-vps — p99 jumped from 85 ms to 640 ms "
        "right after the deploy.",
        "rightTool": "Checked /var/log/nginx/upstream.log and pg_stat_activity",
        "rootCause": "Root cause",
        "rightAnswer": "The new <code>/api/v2/events</code> query runs a sequential scan on "
        "<code>audit_logs</code> (4.2M rows): the composite index only covers "
        "<code>(org_id, created_at)</code>, without <code>kind</code>.",
        "colEndpoint": "Endpoint", "colBefore": "Before", "colAfter": "After deploy", "colCause": "Cause",
        "healthy": "Healthy",
        "fixTitle": "Fix",
        "rightStatus": "Building the index on prod-vps…",
    },
    "fr": {
        "lang": "fr",
        "splitView": "Vue scindée",
        "workspaces": "Espaces de travail",
        "devicesOnline": "2 appareils en ligne",
        "ws1": "Corriger le refresh du jeton OAuth",
        "ws2": "Migrer le paiement vers Zod v4",
        "ws3": "Navigation clavier dans le tableau",
        "ws4": "Analyser le pic de latence p99",
        "ws5": "Régler le pool PostgreSQL",
        "ws6": "Tests du limiteur à fenêtre glissante",
        "t2m": "2 min", "t1h": "1 h", "t4h": "4 h", "tnow": "maintenant", "t3h": "3 h", "t1d": "1 j",
        "running": "En cours",
        "readOnly": "Lecture seule",
        "high": "Élevé",
        "composerPlaceholder": "Message à l'agent, @fichiers, /commandes",
        "leftPrompt": "Après une période d'inactivité, des appels API parallèles déclenchent plusieurs "
        "rafraîchissements du jeton et déconnectent l'utilisateur. Tu peux dédupliquer la promesse "
        "en cours et ajouter un test de non-régression ?",
        "leftTool": "Modifié src/auth/session.ts et tests/session.test.ts",
        "leftAnswer": "La course est dans <code>ensureFreshToken()</code> : chaque nouvelle tentative "
        "après un 401 faisait tourner le jeton à usage unique, et la seconde requête révoquait la session.",
        "leftBullet1": "La promesse de rafraîchissement en cours est partagée entre les appelants.",
        "leftBullet2": "Ajout d'un test de 10 appels 401 parallèles qui vérifie un <strong>seul</strong> rafraîchissement.",
        "leftBullet3": "Les 42 tests unitaires passent (<code>vitest run</code>).",
        "leftStatus": "Tests d'intégration en cours…",
        "rightPrompt": "Regarde les logs upstream de nginx sur prod-vps : le p99 est passé de 85 ms à "
        "640 ms juste après le déploiement.",
        "rightTool": "Consulté /var/log/nginx/upstream.log et pg_stat_activity",
        "rootCause": "Cause",
        "rightAnswer": "La nouvelle requête <code>/api/v2/events</code> fait un parcours séquentiel de "
        "<code>audit_logs</code> (4,2 millions de lignes) : l'index composite ne couvre que "
        "<code>(org_id, created_at)</code>, sans <code>kind</code>.",
        "colEndpoint": "Route", "colBefore": "Avant", "colAfter": "Après déploiement", "colCause": "Cause",
        "healthy": "Normal",
        "fixTitle": "Correctif",
        "rightStatus": "Création de l'index sur prod-vps…",
    },
}

CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "google-chrome",
    "chromium",
]


NBSP = "\u00a0"


def typeset(text: str, lang: str) -> str:
    """Keeps numbers with their unit and, in French, puts a no-break space before : ? !"""
    text = re.sub(r"(\d) (ms|M|min|h|j|millions)\b", rf"\1{NBSP}\2", text)
    if lang == "fr":
        text = re.sub(r" ([:?!])", rf"{NBSP}\1", text)
    return text


def fill(template: str, strings: dict) -> str:
    def value(match: re.Match) -> str:
        key = match.group(1)
        if key not in strings:
            raise KeyError(f"missing string {key!r}")
        text = typeset(strings[key], strings["lang"])
        # Strings may use <code> and <strong>; everything else is escaped.
        text = html.escape(text, quote=False)
        text = re.sub(r"&lt;(/?)(code|strong)&gt;", r"<\1\2>", text)
        return text.replace("<code>", '<span class="code-inline">').replace("</code>", "</span>")

    return re.sub(r"\{\{(\w+)\}\}", value, template)


def chrome_path() -> str:
    if len(sys.argv) > 1:
        return sys.argv[1]
    for candidate in CHROME_CANDIDATES:
        if os.path.isabs(candidate) and os.path.exists(candidate):
            return candidate
    return CHROME_CANDIDATES[-2]


def main() -> None:
    template = TEMPLATE.read_text(encoding="utf-8")
    OUT.mkdir(exist_ok=True)
    chrome = chrome_path()
    for lang, strings in STRINGS.items():
        page = OUT / f"screenshot-{lang}.html"
        page.write_text(fill(template, strings), encoding="utf-8")
        png = ROOT / "assets" / f"screenshot-{lang}.png"
        subprocess.run(
            [
                chrome,
                "--headless=new",
                "--disable-gpu",
                "--hide-scrollbars",
                "--force-device-scale-factor=1",
                "--window-size=1440,900",
                f"--screenshot={png}",
                page.as_uri(),
            ],
            check=True,
            capture_output=True,
            timeout=60,
        )
        print(f"{png.relative_to(ROOT)}: {png.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
