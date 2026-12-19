"""Turn lychee's full report into a short issue body: dead links only, one line each, with the pages that use them.

Timeouts and certificate errors are left out: they say the checker could not get an answer, not that the link is dead.
GitHub caps an issue body at 65,536 characters, so the list stops before that and points to the full run report.
With a recheck file from scripts/link_recheck.cjs (December 19, 2026), a link counts as dead only when a real browser
also got 404, 410 or a server error for it; links that opened in the browser are dropped, and links the browser could
not check (bot check, timeout) are listed apart, so the list is work to do rather than sites that turn away checkers.
Usage: python3 scripts/link_report.py report.md issue.md RUN_URL [recheck.json]
"""
import json, re, sys
from collections import OrderedDict

DEAD = re.compile(r"^\* \[(404|410|5\d\d)\] <([^>]+)>")
LIMIT = 60000


def main(src, dst, run_url, recheck=None):
    page, dead = None, OrderedDict()
    for line in open(src, encoding="utf-8", errors="replace"):
        m = re.match(r"^### (?:Errors|Timeouts|Redirects) in (.+)$", line.strip())
        if m:
            page = m.group(1)
            continue
        m = DEAD.match(line.strip())
        if m and page:
            code, url = m.groups()
            dead.setdefault(url, [code, []])
            if page not in dead[url][1]:
                dead[url][1].append(page)
    unsure, opened = OrderedDict(), 0
    if recheck:
        seen = json.load(open(recheck, encoding="utf-8"))
        for u in list(dead):
            v = (seen.get(u) or {}).get("verdict")
            if v == "alive":
                opened += 1
                del dead[u]
            elif v != "dead":
                unsure[u] = dead.pop(u)
    head = (f"The monthly check found {len(dead)} dead links (404, 410 or server errors"
            f"{', confirmed in a browser' if recheck else ''}). Timeouts and certificate errors are left out."
            f"{f' {opened} more answered the checker with an error but opened in a browser, so they are not listed.' if recheck else ''}"
            f" Full report: {run_url}\n\n")
    fmt = lambda u, c, p: f"- [{c}] {u} on {', '.join(p[:3])}{' and more' if len(p) > 3 else ''}\n"
    lines = [fmt(u, c, p) for u, (c, p) in dead.items()]
    if unsure:
        lines.append(f"\nCould not be checked in a browser (a bot check, a timeout or a refusal), so open these by hand ({len(unsure)}):\n\n")
        lines += [fmt(u, c, p) for u, (c, p) in unsure.items()]
    body, cut = head, 0
    for i, l in enumerate(lines):
        if len(body) + len(l) > LIMIT:
            cut = len(lines) - i
            break
        body += l
    if cut:
        body += f"\n…and {cut} more in the full report.\n"
    open(dst, "w", encoding="utf-8").write(body)
    print(len(dead))


if __name__ == "__main__":
    main(*sys.argv[1:5])
