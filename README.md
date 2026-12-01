# ATI Robotics - Robotics Runbook Assistant

## Runbook verification

Every runbook shows **Verified** (green dot) or **Not Verified** (red dot) on its Knowledge Base card and inside the runbook. It is a
plain checkbox: click to verify, click again to undo. No key or login is involved. The status is stored in the database
(`runbooks.is_verified`) and each runbook has its own.

- **API:** `PATCH /api/runbooks/{id}/verification` with `{"verified": true}`.
- **Approval is withdrawn on change:** editing a runbook, or a Notion sync that changes its content, resets it to Not Verified.
- **Runbook content:** see `backend/scripts/runbook_content/` (`python scripts/apply_runbook_standard.py [--dry-run]`, run inside the
  backend container, applies it and is safe to re-run).
