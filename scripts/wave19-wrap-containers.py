#!/usr/bin/env python3
"""Safely wrap admin page.tsx bodies with AdminPageContainer (+ editor AdminSurface)."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ADMIN = ROOT / "apps/web/app/admin"


def add_to_primitives_import(t: str, names: list[str], page: Path) -> str:
    need = [
        n
        for n in names
        if not re.search(rf"import\s*\{{[^}}]*\b{re.escape(n)}\b", t, re.S)
    ]
    if not need:
        return t
    m = re.search(
        r"import\s*\{([^}]*)\}\s*from\s*(['\"][^'\"]*control/primitives['\"])\s*;?",
        t,
    )
    if m:
        inner = m.group(1).rstrip()
        if inner and not inner.rstrip().endswith(","):
            inner = re.sub(r"(\w)(\s*)$", r"\1,\2", inner, count=1)
        extra = "".join(f"\n  {n}," for n in need)
        new_imp = f"import {{{inner}{extra}\n}} from {m.group(2)};"
        return t[: m.start()] + new_imp + t[m.end() :]
    nest = len(page.relative_to(ADMIN).parts) - 1
    ip = "../" * (nest + 2) + "components/admin/control/primitives"
    lines = "\n".join(f"  {n}," for n in need)
    imp = f'import {{\n{lines}\n}} from "{ip}";\n'
    if t.startswith('"use client"'):
        i = t.find("\n")
        return t[: i + 1] + "\n" + imp + t[i + 1 :]
    return imp + t


def wrap_section(t: str) -> str:
    if "<AdminPageContainer>" in t:
        return t
    patterns = [
        r'(return \(\n)([ \t]*)(<section className="admin-page[^"]*"[^>]*>)',
        r'(return \(\n)([ \t]*)(<section className="admin-course-[^"]*"[^>]*>)',
    ]
    for pat in patterns:
        m = re.search(pat, t)
        if not m:
            continue
        indent = m.group(2)
        t = (
            t[: m.start()]
            + m.group(1)
            + indent
            + "<AdminPageContainer>\n"
            + indent
            + "  "
            + m.group(3)
            + t[m.end() :]
        )
        idx = t.rfind("</section>")
        if idx != -1 and "</AdminPageContainer>" not in t:
            t = (
                t[:idx]
                + "</section>\n"
                + indent
                + "</AdminPageContainer>"
                + t[idx + len("</section>") :]
            )
        return t
    if re.search(r"return\s*<Content\s*/>\s*;?", t):
        return re.sub(
            r"return\s*<Content\s*/>\s*;?",
            "return (\n    <AdminPageContainer>\n      <Content />\n    </AdminPageContainer>\n  );",
            t,
            count=1,
        )
    return t


EDITOR_FORMS = [
    "CategoryEditorForm",
    "TopicEditorForm",
    "CouponEditorForm",
    "JournalArticleEditor",
    "PathEditorForm",
    "PathStepEditorForm",
]


def wrap_editor_form(t: str) -> tuple[str, bool]:
    if "<AdminSurface" in t:
        return t, False
    for name in EDITOR_FORMS:
        m = re.search(rf"(<{name}\b[\s\S]*?/>)", t)
        if not m:
            # multi-line with children?
            m = re.search(rf"(<{name}\b[\s\S]*?</{name}>)", t)
        if not m:
            continue
        form = m.group(1)
        wrapped = (
            f'<AdminSurface className="dxc-editor-shell">\n'
            f"        {form}\n"
            f"      </AdminSurface>"
        )
        return t[: m.start()] + wrapped + t[m.end() :], True
    return t, False


def main() -> None:
    changed: list[str] = []
    nowrap: list[str] = []
    for page in sorted(ADMIN.rglob("page.tsx")):
        orig = page.read_text()
        if "<AdminPageContainer>" in orig:
            continue
        t = wrap_section(orig)
        if t == orig:
            nowrap.append(str(page.relative_to(ADMIN)))
            continue
        t = add_to_primitives_import(t, ["AdminPageContainer"], page)
        t2, did = wrap_editor_form(t)
        if did:
            t = add_to_primitives_import(t2, ["AdminSurface"], page)
        page.write_text(t)
        changed.append(str(page.relative_to(ADMIN)))

    print(f"CHANGED {len(changed)}")
    for c in changed:
        print(f" + {c}")
    print(f"NOWRAP {len(nowrap)}")
    for n in nowrap:
        print(f" ! {n}")


if __name__ == "__main__":
    main()
