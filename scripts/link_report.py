"""Turn lychee's full report into a short issue body: dead links only, one line each, with the pages that use them.

Timeouts and certificate errors are left out: they say the checker could not get an answer, not that the link is dead.
GitHub caps an issue body at 65,536 characters, so the list stops before that and points to the full run report.
Usage: python3 scripts/link_report.py report.md issue.md RUN_URL
"""
import re, sys
from collections import OrderedDict

DEAD = re.compile(r"^\* \[(404|410|5\d\d)\] <([^>]+)>")
LIMIT = 60000


def main(src, dst, run_url):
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
    head = (f"The monthly check found {len(dead)} dead links (404, 410 or server errors). "
            f"Timeouts and certificate errors are left out. Full report: {run_url}\n\n")
    lines = [f"- [{c}] {u} on {', '.join(p[:3])}{' and more' if len(p) > 3 else ''}\n" for u, (c, p) in dead.items()]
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
    main(*sys.argv[1:4])
