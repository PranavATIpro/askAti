# ATI Robotics - Robotics Runbook Assistant

## Runbook verification (review status)

Every runbook shows **Verified** or **Not verified** on its Knowledge Base card and inside the runbook. The status is stored in the
database (`runbooks.is_verified`, `verified_by`, `verified_at`, `last_updated_by`) and each runbook has its own.

- **Who can change it:** AskAti has no user accounts or roles, so the only authorization it can enforce is a shared reviewer key.
  A reviewer opens a runbook, chooses *Reviewer sign-in*, and enters their name and the key (`ADMIN_API_KEY`, sent as the
  `X-Admin-Key` header; the sign-in lasts for the browser tab). Everyone else can read the status but not change it. Set a strong
  `ADMIN_API_KEY` in production: the built-in default is for development only.
- **API:** `PATCH /api/runbooks/{id}/verification` with `{"verified": true, "reviewer": "Name"}`.
- **Approval is withdrawn on change:** editing a runbook, or a Notion sync that changes its content, resets it to Not verified.
- **Standard documentation structure and the troubleshooting-commands mapping:** see `backend/scripts/runbook_content/`.
  `python scripts/apply_runbook_standard.py [--dry-run]` (run inside the backend container) applies it and is safe to re-run.
