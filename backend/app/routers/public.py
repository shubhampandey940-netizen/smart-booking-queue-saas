"""Public endpoints for customer booking portal and live TV queue board."""

from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Booking, Service
from ..queue_logic import (
    create_booking_record,
    get_settings,
    get_slots_availability,
    serialize_booking,
    today_str,
)
from ..schemas import (
    BookingCreate,
    BookingOut,
    BusinessSettingsOut,
    QueueBoardResponse,
    ServiceOut,
    SlotInfo,
)

router = APIRouter(prefix="/api", tags=["Public"])


def _public_business_out(settings) -> BusinessSettingsOut:
    out = BusinessSettingsOut.model_validate(settings)
    out.webhook_api_token = None  # Never expose webhook secret publicly
    return out


@router.get("/public/business")
def get_public_business(db: Session = Depends(get_db)):
    """Return public business profile and currently active services."""
    settings = get_settings(db)
    services = (
        db.query(Service)
        .filter(
            Service.business_type == settings.business_type,
            Service.is_active.is_(True),
            Service.is_deleted.is_(False),
        )
        .order_by(Service.id.asc())
        .all()
    )
    return {
        "business": _public_business_out(settings),
        "services": [ServiceOut.model_validate(s) for s in services],
    }


@router.get("/public/services", response_model=List[ServiceOut])
def get_public_services(db: Session = Depends(get_db)):
    """Return active services for the current business preset."""
    settings = get_settings(db)
    return (
        db.query(Service)
        .filter(
            Service.business_type == settings.business_type,
            Service.is_active.is_(True),
            Service.is_deleted.is_(False),
        )
        .order_by(Service.id.asc())
        .all()
    )


@router.get("/public/slots", response_model=List[SlotInfo])
def get_public_slots(
    date: Optional[str] = Query(None, description="YYYY-MM-DD"),
    service_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    """Return time slots and availability for a given date and service."""
    target_date = date or today_str()
    return get_slots_availability(db, booking_date=target_date, service_id=service_id)


@router.post("/bookings", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def create_public_booking(payload: BookingCreate, db: Session = Depends(get_db)):
    """Create a customer booking and return the generated digital Token Card."""
    booking = create_booking_record(
        db,
        customer_name=payload.customer_name,
        phone=payload.phone,
        service_id=payload.service_id,
        booking_date=payload.booking_date,
        time_slot=payload.time_slot,
        source=payload.source,
        notes=payload.notes,
    )
    return serialize_booking(db, booking)


@router.get("/queue/live", response_model=QueueBoardResponse)
def get_live_queue_board(
    date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Live TV & Mobile queue display board data."""
    target_date = date or today_str()
    settings = get_settings(db)

    bookings = (
        db.query(Booking)
        .filter(Booking.booking_date == target_date)
        .order_by(Booking.token_seq.asc())
        .all()
    )

    in_prog = [b for b in bookings if b.status == "In-Progress"]
    waiting = [b for b in bookings if b.status == "Waiting"]
    completed = [b for b in bookings if b.status == "Completed"]
    no_show = [b for b in bookings if b.status == "No-Show"]

    now_serving_out = serialize_booking(db, in_prog[0]) if in_prog else None
    up_next_out = [serialize_booking(db, w) for w in waiting[:4]]

    if waiting:
        last_wait = serialize_booking(db, waiting[-1]).estimated_wait_minutes
        avg_wait = max(5, round(last_wait / max(1, len(waiting)) * (len(waiting) / 2 + 0.5)))
        # Keep average wait intuitive: next waiting person or midpoint
        avg_wait = serialize_booking(db, waiting[0]).estimated_wait_minutes
    else:
        avg_wait = 0

    return QueueBoardResponse(
        business=_public_business_out(settings),
        date=target_date,
        now_serving=now_serving_out,
        up_next=up_next_out,
        waiting_count=len(waiting),
        completed_count=len(completed),
        in_progress_count=len(in_prog),
        no_show_count=len(no_show),
        estimated_avg_wait_minutes=avg_wait,
        last_updated=datetime.now().strftime("%I:%M:%S %p"),
    )


@router.get("/queue/lookup", response_model=List[BookingOut])
def lookup_queue_position(
    query: str = Query(..., min_length=1, description="Token number or phone number"),
    date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Look up a customer's live token status and queue position by phone or token."""
    target_date = date or today_str()
    cleaned = query.strip().upper()
    digits = "".join(ch for ch in cleaned if ch.isdigit())

    rows = (
        db.query(Booking)
        .filter(Booking.booking_date == target_date)
        .order_by(Booking.token_seq.desc())
        .all()
    )

    matches: List[Booking] = []
    for row in rows:
        token_clean = row.token_number.upper()
        if cleaned == token_clean or cleaned == token_clean.replace("T-", ""):
            matches.append(row)
        elif cleaned == row.booking_ref.upper():
            matches.append(row)
        elif len(digits) >= 4 and digits in row.phone:
            matches.append(row)

    if not matches:
        raise HTTPException(
            status_code=404,
            detail=f"No booking found matching '{query}' for {target_date}.",
        )

    return [serialize_booking(db, m) for m in matches]
