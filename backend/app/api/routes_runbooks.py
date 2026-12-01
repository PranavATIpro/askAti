from typing import Optional, List
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Header
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.runbook import Runbook, RunbookStep
from app.schemas.runbook import (
    RunbookResponse, RunbookDetailResponse, RunbookListResponse,
    RunbookCreate, RunbookUpdate, RunbookStepResponse, VerificationUpdate
)
from app.config import settings
from app.services.search_service import SearchService
from app.services.ingestion_service import compute_runbook_hash, IngestionService

router = APIRouter(tags=["Runbooks"])


def _summary(rb: Runbook) -> RunbookResponse:
    resp = RunbookResponse.model_validate(rb)
    resp.steps_count = len(rb.steps)
    return resp


def _detail(rb: Runbook) -> RunbookDetailResponse:
    resp = RunbookDetailResponse.model_validate(rb)
    resp.steps_count = len(rb.steps)
    return resp


def require_reviewer_key(x_admin_key: Optional[str] = Header(None)):
    """
    Changing a runbook's verification status needs the reviewer key (ADMIN_API_KEY). Unlike the ingestion routes, which let a request
    with no key through, this one refuses it: AskAti has no user accounts or roles, so a shared secret is the only authorization it can
    enforce. Anyone without the key can read the status but not change it.
    """
    if not settings.ADMIN_API_KEY or x_admin_key != settings.ADMIN_API_KEY:
        raise HTTPException(status_code=403, detail="A valid reviewer key is required to change verification status")
    return True


@router.get("/reviewer/check")
def check_reviewer_key(_authorized: bool = Depends(require_reviewer_key)):
    """Lets the UI confirm a reviewer key at sign-in, before anyone tries to change a status with it."""
    return {"ok": True}


@router.get("/runbooks", response_model=RunbookListResponse)
def list_runbooks(
    q: Optional[str] = Query(None, description="Search keyword in title, steps, or commands"),
    ticket_type: Optional[str] = Query(None, description="Filter by ticket type"),
    category: Optional[str] = Query(None, description="Filter by category"),
    product_area: Optional[str] = Query(None, description="Filter by product area"),
    component: Optional[str] = Query(None, description="Filter by component"),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """Retrieve runbooks with faceted filters and search."""
    items, total, facets = SearchService.search_runbooks(
        db=db,
        query=q,
        ticket_type=ticket_type,
        category=category,
        product_area=product_area,
        component=component,
        skip=skip,
        limit=limit
    )

    response_items = []
    for rb in items:
        resp = _summary(rb)
        response_items.append(resp)

    return RunbookListResponse(
        total=total,
        items=response_items,
        categories=facets["categories"],
        product_areas=facets["product_areas"],
        ticket_types=facets["ticket_types"]
    )


@router.get("/runbooks/{runbook_id}", response_model=RunbookDetailResponse)
def get_runbook_detail(runbook_id: str, db: Session = Depends(get_db)):
    """Retrieve individual runbook by ID with all ordered troubleshooting steps."""
    rb = db.query(Runbook).filter(Runbook.id == runbook_id).first()
    if not rb:
        raise HTTPException(status_code=404, detail="Runbook not found")

    return _detail(rb)


@router.get("/search", response_model=RunbookListResponse)
def quick_search(
    q: str = Query(..., min_length=1, description="Search query string"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=50),
    db: Session = Depends(get_db)
):
    """Direct search endpoint for quick auto-complete or lookup."""
    items, total, facets = SearchService.search_runbooks(
        db=db,
        query=q,
        skip=skip,
        limit=limit
    )

    response_items = []
    for rb in items:
        response_items.append(_summary(rb))

    return RunbookListResponse(
        total=total,
        items=response_items,
        categories=facets["categories"],
        product_areas=facets["product_areas"],
        ticket_types=facets["ticket_types"]
    )


@router.post("/runbooks", response_model=RunbookDetailResponse)
def create_runbook(payload: RunbookCreate, db: Session = Depends(get_db)):
    """Manually creates a new operational runbook with ordered steps."""
    if not payload.title.strip():
        raise HTTPException(status_code=400, detail="Runbook title is required")

    steps_data = [s.model_dump() for s in payload.steps]
    meta = {
        "form_type": payload.form_type,
        "ticket_type": payload.ticket_type,
        "category": payload.category,
        "product_area": payload.product_area,
        "components": payload.components,
        "source_url": payload.source_url
    }
    content_hash = compute_runbook_hash(payload.title, meta, steps_data)

    new_rb = Runbook(
        title=payload.title.strip(),
        description=payload.description,
        form_type=payload.form_type,
        ticket_type=payload.ticket_type,
        category=payload.category,
        product_area=payload.product_area,
        components=payload.components,
        source_type="manual_entry",
        source_url=payload.source_url,
        content_hash=content_hash,
        objective=payload.objective,
        prerequisites=payload.prerequisites,
        verification_steps=payload.verification_steps,
        safety_notes=payload.safety_notes,
        rollback=payload.rollback,
        optional_notes=payload.optional_notes,
        related_runbooks=payload.related_runbooks,
        source_reference=payload.source_reference
    )
    db.add(new_rb)
    db.flush()

    for idx, s in enumerate(payload.steps, start=1):
        step = RunbookStep(
            runbook_id=new_rb.id,
            step_number=s.step_number or idx,
            step_title=s.step_title,
            command=s.command,
            instruction=s.instruction,
            warning=s.warning,
            notes=s.notes,
            expected_output=s.expected_output,
            if_unexpected=s.if_unexpected
        )
        db.add(step)

    db.commit()
    db.refresh(new_rb)

    return _detail(new_rb)


@router.put("/runbooks/{runbook_id}", response_model=RunbookDetailResponse)
def update_runbook(
    runbook_id: str,
    payload: RunbookUpdate,
    db: Session = Depends(get_db)
):
    """
    Updates an existing runbook and replaces/updates its steps cleanly.
    Recalculates deterministic SHA256 content hash.
    """
    rb = db.query(Runbook).filter(Runbook.id == runbook_id).first()
    if not rb:
        raise HTTPException(status_code=404, detail="Runbook not found")

    if payload.title is not None:
        rb.title = payload.title.strip()
    if payload.description is not None:
        rb.description = payload.description
    if payload.form_type is not None:
        rb.form_type = payload.form_type
    if payload.ticket_type is not None:
        rb.ticket_type = payload.ticket_type
    if payload.category is not None:
        rb.category = payload.category
    if payload.product_area is not None:
        rb.product_area = payload.product_area
    if payload.components is not None:
        rb.components = payload.components
    if payload.source_url is not None:
        rb.source_url = payload.source_url
    if payload.objective is not None:
        rb.objective = payload.objective
    if payload.prerequisites is not None:
        rb.prerequisites = payload.prerequisites
    if payload.verification_steps is not None:
        rb.verification_steps = payload.verification_steps
    if payload.safety_notes is not None:
        rb.safety_notes = payload.safety_notes
    if payload.rollback is not None:
        rb.rollback = payload.rollback
    if payload.optional_notes is not None:
        rb.optional_notes = payload.optional_notes
    if payload.related_runbooks is not None:
        rb.related_runbooks = payload.related_runbooks
    if payload.source_reference is not None:
        rb.source_reference = payload.source_reference

    # Any edit means the reviewed text is no longer what was reviewed, so the approval is withdrawn until someone verifies it again.
    if rb.is_verified:
        rb.is_verified = False
        rb.verified_by = None
        rb.verified_at = None

    # If steps are provided, replace them with updated sequence
    if payload.steps is not None:
        db.query(RunbookStep).filter(RunbookStep.runbook_id == rb.id).delete()
        for idx, s in enumerate(payload.steps, start=1):
            step = RunbookStep(
                runbook_id=rb.id,
                step_number=s.step_number or idx,
                step_title=s.step_title,
                command=s.command,
                instruction=s.instruction,
                warning=s.warning,
                notes=s.notes,
                expected_output=s.expected_output,
                if_unexpected=s.if_unexpected
            )
            db.add(step)

    db.flush()

    # Recalculate content hash
    all_steps_data = [
        {
            "step_number": s.step_number,
            "step_title": s.step_title,
            "command": s.command,
            "instruction": s.instruction,
            "warning": s.warning,
            "notes": s.notes
        }
        for s in rb.steps
    ]
    meta = {
        "form_type": rb.form_type,
        "ticket_type": rb.ticket_type,
        "category": rb.category,
        "product_area": rb.product_area,
        "components": rb.components,
        "source_url": rb.source_url
    }
    rb.content_hash = compute_runbook_hash(rb.title, meta, all_steps_data)
    rb.updated_at = datetime.utcnow()

    db.commit()
    db.refresh(rb)

    return _detail(rb)


@router.patch("/runbooks/{runbook_id}/verification", response_model=RunbookDetailResponse)
def set_verification(
    runbook_id: str,
    payload: VerificationUpdate,
    db: Session = Depends(get_db),
    _authorized: bool = Depends(require_reviewer_key),
):
    """Marks a runbook verified or not verified, recording who did it and when. Needs the reviewer key (X-Admin-Key header)."""
    reviewer = payload.reviewer.strip()
    if not reviewer:
        raise HTTPException(status_code=400, detail="Reviewer name is required")
    rb = db.query(Runbook).filter(Runbook.id == runbook_id).first()
    if not rb:
        raise HTTPException(status_code=404, detail="Runbook not found")

    rb.is_verified = payload.verified
    rb.verified_by = reviewer if payload.verified else None
    rb.verified_at = datetime.now(timezone.utc) if payload.verified else None
    rb.last_updated_by = reviewer
    db.commit()
    db.refresh(rb)
    return _detail(rb)


@router.delete("/runbooks/{runbook_id}")
def delete_runbook(runbook_id: str, db: Session = Depends(get_db)):
    """Deletes an operational runbook and all associated steps."""
    rb = db.query(Runbook).filter(Runbook.id == runbook_id).first()
    if not rb:
        raise HTTPException(status_code=404, detail="Runbook not found")

    db.query(RunbookStep).filter(RunbookStep.runbook_id == rb.id).delete()
    db.delete(rb)
    db.commit()
    return {"success": True, "message": f"Runbook '{rb.title}' deleted successfully"}


@router.post("/runbooks/sync-notion")
async def sync_notion_file(
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    """
    Directly imports/syncs an updated Notion CSV export into the knowledge base.
    Idempotent: updates existing runbooks, adds new ones, skips unmodified ones.
    """
    content_bytes = await file.read()
    content = content_bytes.decode("utf-8-sig", errors="replace")

    res = IngestionService.commit_import(
        db=db,
        content=content,
        file_type="csv",
        filename=file.filename or "Notion_Export.csv"
    )

    total_count = db.query(Runbook).count()
    return {
        "success": True,
        "message": f"Notion sync complete: {res.records_created} created, {res.records_updated} updated, {res.records_skipped} unchanged.",
        "records_created": res.records_created,
        "records_updated": res.records_updated,
        "records_skipped": res.records_skipped,
        "total_runbooks": total_count
    }
