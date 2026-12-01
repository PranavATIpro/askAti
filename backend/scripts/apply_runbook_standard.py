"""
Applies the standardized runbook content in scripts/runbook_content/*.py to the database.

    docker exec runbook_backend python scripts/apply_runbook_standard.py --dry-run
    docker exec runbook_backend python scripts/apply_runbook_standard.py

mode "improve": the runbook must already exist (exact title). Its overview, standard sections and steps are rewritten; its title,
    metadata, content_hash (the source-tracking hash Notion sync compares) and card mapping are left alone.
mode "new": created only when no runbook with that title exists AND its primary command does not already appear in an existing
    runbook (duplicate prevention). Re-running updates runbooks this script created earlier instead of failing.

Every runbook touched here is left NOT verified: a reviewer has to approve the new text.
"""
import glob
import os
import re
import runpy
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.database import SessionLocal  # noqa: E402
from app.models.runbook import Runbook, RunbookStep  # noqa: E402
from app.services.ingestion_service import compute_runbook_hash  # noqa: E402
from scripts.runbook_format import build_steps, flags_of  # noqa: E402

MARKER = "Runbook standardization (automated)"
CONTENT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "runbook_content")

# Patterns that must never reach the knowledge base: key material, passwords and public IPv4 endpoints (the source PDF contains such values).
FORBIDDEN = [
    re.compile(r"PrivateKey\s*=\s*[A-Za-z0-9+/]{30,}={0,2}"),
    re.compile(r"PublicKey\s*=\s*[A-Za-z0-9+/]{30,}={0,2}"),
    re.compile(r"(?i)\b(password|passwd|pass)\b\s*[:=]\s*(?!<)\S+"),
    re.compile(r"Endpoint\s*=\s*(?!<)\d{1,3}(\.\d{1,3}){3}:\d+"),
]

LIST_FIELDS = {"prerequisites": "prerequisites", "verification": "verification_steps", "safety": "safety_notes",
               "notes": "optional_notes", "related": "related_runbooks"}


def norm(cmd: str) -> str:
    return re.sub(r"\s+", " ", (cmd or "").strip()).lower()


def lines(value) -> str | None:
    if not value:
        return None
    if isinstance(value, str):
        return value.strip() or None
    return "\n".join(str(v).strip() for v in value if str(v).strip()) or None


def load_entries():
    entries = []
    for path in sorted(glob.glob(os.path.join(CONTENT_DIR, "*.py"))):
        if os.path.basename(path).startswith("_"):
            continue
        for e in runpy.run_path(path)["RUNBOOKS"]:
            e["_file"] = os.path.basename(path)
            entries.append(e)
    return entries


def check_secrets(entries):
    bad = []
    for e in entries:
        blob = repr(e)
        for f in FORBIDDEN:
            if f.search(blob):
                bad.append((e["title"], f.pattern))
    if bad:
        for t, f in bad:
            print(f"SECRET FOUND in '{t}': {f}")
        sys.exit("Refusing to apply: remove secrets from the content first.")


TRIVIAL = ("ssh ", "cd ", "docker ps", "vi ", "sudo vi ", "sudo su", "exit")


def key_commands(entry):
    """The command lines that identify what a runbook does: everything except generic navigation/login lines."""
    out = []
    for s in entry.get("steps", []):
        for ln in (s.get("c") or "").splitlines():
            n = norm(ln)
            if n and not n.startswith(TRIVIAL):
                out.append(n)
    return out


# Original card text kept for the one runbook that had it before the standardization.
ORIGINAL_DESCRIPTIONS = {
    "fm(fleet manager) down & up": "sometimes the fm keeps loading or doesn't open in that case please follow up the steps",
}


def apply_fields(rb: Runbook, e: dict):
    """The lean layout: no overview/objective/prerequisites/rollback/source/safety/verification/related text. `optional_notes` holds
    only the open 'Needs confirmation' items, which the UI shows as one amber box."""
    rb.description = ORIGINAL_DESCRIPTIONS.get(rb.title.strip().lower())
    for col in ("objective", "prerequisites", "verification_steps", "safety_notes", "rollback", "related_runbooks", "source_reference"):
        setattr(rb, col, None)
    rb.optional_notes = flags_of(e) or None
    rb.last_updated_by = MARKER  # internal marker (lets re-runs find the runbooks this script created); never shown
    rb.is_verified = False
    rb.verified_by = None
    rb.verified_at = None


def make_steps(rb_id: str, e: dict):
    out = []
    for idx, s in enumerate(build_steps(e), start=1):
        out.append(RunbookStep(
            runbook_id=rb_id, step_number=idx, step_title=s.get("t") or None, instruction=s.get("i") or None, command=s.get("c") or None,
            expected_output=s.get("e") or None, if_unexpected=None, warning=s.get("w") or None, notes=s.get("n") or None,
        ))
    return out


def main(dry: bool):
    entries = load_entries()
    check_secrets(entries)

    titles = [e["title"].strip().lower() for e in entries]
    dupes = {t for t in titles if titles.count(t) > 1}
    if dupes:
        sys.exit(f"Duplicate titles inside the content files: {sorted(dupes)}")

    db = SessionLocal()
    try:
        existing = {r.title.strip().lower(): r for r in db.query(Runbook).all()}
        existing_cmds = {}
        for st in db.query(RunbookStep).all():
            for ln in (st.command or "").splitlines():
                if norm(ln):
                    existing_cmds.setdefault(norm(ln), st.runbook_id)

        improved = created = updated_new = 0
        skipped = []
        seen_new_cmds = {}
        for e in entries:
            key = e["title"].strip().lower()
            rb = existing.get(key)
            if e["mode"] == "improve":
                if not rb:
                    sys.exit(f"improve: no existing runbook titled '{e['title']}' ({e['_file']})")
                apply_fields(rb, e)
                db.query(RunbookStep).filter(RunbookStep.runbook_id == rb.id).delete()
                for st in make_steps(rb.id, e):
                    db.add(st)
                improved += 1
                continue

            # mode == "new"
            if rb and rb.last_updated_by == MARKER and rb.source_type == "manual_entry":
                apply_fields(rb, e)
                db.query(RunbookStep).filter(RunbookStep.runbook_id == rb.id).delete()
                for st in make_steps(rb.id, e):
                    db.add(st)
                updated_new += 1
                continue
            if rb:
                skipped.append((e["title"], "a runbook with this title already exists"))
                continue
            # Duplicate only when EVERY identifying command line already exists elsewhere (an existing runbook or an earlier new one).
            keys = key_commands(e)
            if keys and all(k in existing_cmds for k in keys):
                owner = db.get(Runbook, existing_cmds[keys[0]])
                skipped.append((e["title"], f"all of its key commands already exist (e.g. in '{owner.title}')"))
                continue
            if keys and all(k in seen_new_cmds for k in keys):
                skipped.append((e["title"], f"all of its key commands are already in new runbook '{seen_new_cmds[keys[0]]}'"))
                continue
            for k in keys:
                seen_new_cmds.setdefault(k, e["title"])

            steps = [{"step_number": i, "step_title": s.get("t"), "command": s.get("c"), "instruction": s.get("i"),
                      "warning": s.get("w"), "notes": s.get("n")} for i, s in enumerate(build_steps(e), start=1)]
            meta = {k: e.get(k) for k in ("ticket_type", "category", "product_area", "components")}
            meta.update({"form_type": None, "source_url": None})
            rb = Runbook(
                title=e["title"].strip(), ticket_type=e.get("ticket_type"), category=e.get("category"),
                product_area=e.get("product_area"), components=e.get("components"), source_type="manual_entry",
                content_hash=compute_runbook_hash(e["title"].strip(), meta, steps),
            )
            db.add(rb)
            db.flush()
            apply_fields(rb, e)
            for st in make_steps(rb.id, e):
                db.add(st)
            created += 1

        print(f"improved existing: {improved} | created new: {created} | re-applied earlier new: {updated_new} | skipped: {len(skipped)}")
        for t, why in skipped:
            print(f"  SKIPPED '{t}': {why}")
        if dry:
            db.rollback()
            print("dry run: nothing written")
        else:
            db.commit()
            print("committed")
    finally:
        db.close()


if __name__ == "__main__":
    main("--dry-run" in sys.argv)
