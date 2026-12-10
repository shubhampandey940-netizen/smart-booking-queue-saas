"""Core queue, slot capacity, token numbering, wait-time, and analytics logic."""

from datetime import date, datetime, timedelta
from typing import Dict, List, Optional, Tuple
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from .models import Booking, BusinessSettings, Service
from .schemas import (
    AnalyticsResponse,
    BookingOut,
    ChannelSplitItem,
    DailyAnalyticsPoint,
    SlotInfo,
)

EXCLUDED_CAPACITY_STATUSES = {"No-Show"}


def today_str() -> str:
    return date.today().isoformat()


def get_settings(db: Session) -> BusinessSettings:
    settings = db.query(BusinessSettings).first()
    if not settings:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Business settings not initialized",
        )
    return settings


def generate_time_slots(
    open_time: str, close_time: str, interval_minutes: int
) -> List[str]:
    """Generate formatted 12-hour time slot strings between open and close times."""
    try:
        start_dt = datetime.strptime(open_time, "%H:%M")
        end_dt = datetime.strptime(close_time, "%H:%M")
    except ValueError:
        start_dt = datetime.strptime("09:00", "%H:%M")
        end_dt = datetime.strptime("20:00", "%H:%M")

    if interval_minutes < 10:
        interval_minutes = 20

    slots: List[str] = []
    cur = start_dt
    while cur < end_dt:
        slots.append(cur.strftime("%I:%M %p"))
        cur += timedelta(minutes=interval_minutes)
    return slots


def get_slots_availability(
    db: Session, booking_date: str, service_id: Optional[int] = None
) -> List[SlotInfo]:
    """Return available slots with capacity counts for a date and optional service."""
    settings = get_settings(db)
    interval = settings.default_slot_duration
    if service_id is not None:
        service = db.query(Service).filter(Service.id == service_id).first()
        if not service:
            raise HTTPException(status_code=404, detail="Service not found")
        interval = service.duration_minutes or settings.default_slot_duration

    raw_slots = generate_time_slots(settings.open_time, settings.close_time, interval)

    query = db.query(Booking.time_slot, func.count(Booking.id)).filter(
        Booking.booking_date == booking_date,
        Booking.status.notin_(EXCLUDED_CAPACITY_STATUSES),
    )
    if service_id is not None:
        query = query.filter(Booking.service_id == service_id)

    counts = {row[0]: row[1] for row in query.group_by(Booking.time_slot).all()}
    cap = max(1, settings.slot_capacity)

    result: List[SlotInfo] = []
    for slot in raw_slots:
        booked = counts.get(slot, 0)
        result.append(
            SlotInfo(
                time_slot=slot,
                booked_count=booked,
                capacity=cap,
                available=booked < cap,
            )
        )
    return result


def compute_wait_metrics(
    db: Session, booking: Booking
) -> Tuple[int, int]:
    """Compute (estimated_wait_minutes, queue_position) for a booking."""
    if booking.status == "In-Progress":
        return 0, 0
    if booking.status in ("Completed", "No-Show"):
        return 0, 0

    day_bookings = (
        db.query(Booking)
        .filter(
            Booking.booking_date == booking.booking_date,
            Booking.status.in_(["In-Progress", "Waiting"]),
        )
        .order_by(Booking.token_seq.asc())
        .all()
    )

    in_progress = [b for b in day_bookings if b.status == "In-Progress"]
    waiting_ahead = [
        b
        for b in day_bookings
        if b.status == "Waiting" and b.token_seq < booking.token_seq
    ]

    position = len(in_progress) + len(waiting_ahead) + 1
    in_prog_remaining = sum(max(5, b.duration_minutes // 2) for b in in_progress)
    ahead_wait = sum(b.duration_minutes for b in waiting_ahead)
    wait_minutes = max(5, in_prog_remaining + ahead_wait)
    return wait_minutes, position


def serialize_booking(db: Session, booking: Booking) -> BookingOut:
    """Attach dynamic wait time and position to BookingOut."""
    wait_mins, pos = compute_wait_metrics(db, booking)
    out = BookingOut.model_validate(booking)
    out.estimated_wait_minutes = wait_mins
    out.queue_position = pos
    return out


def create_booking_record(
    db: Session,
    *,
    customer_name: str,
    phone: str,
    service_id: int,
    booking_date: str,
    time_slot: str,
    source: str,
    notes: str = "",
    skip_capacity_check: bool = False,
) -> Booking:
    """Validate slot capacity, allocate sequential token, and save booking."""
    settings = get_settings(db)
    service = db.query(Service).filter(Service.id == service_id).first()
    if not service:
        raise HTTPException(status_code=404, detail="Selected service not found")

    if not skip_capacity_check and time_slot != "Walk-in Immediate":
        existing_count = (
            db.query(Booking)
            .filter(
                Booking.booking_date == booking_date,
                Booking.service_id == service_id,
                Booking.time_slot == time_slot,
                Booking.status.notin_(EXCLUDED_CAPACITY_STATUSES),
            )
            .count()
        )
        if existing_count >= max(1, settings.slot_capacity):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Time slot '{time_slot}' for {service.name} on {booking_date} is already full. Please select another slot.",
            )

    max_seq = (
        db.query(func.max(Booking.token_seq))
        .filter(Booking.booking_date == booking_date)
        .scalar()
    )
    next_seq = (max_seq + 1) if max_seq is not None else 101
    token_number = f"T-{next_seq}"
    date_compact = booking_date.replace("-", "")[-4:]
    booking_ref = f"SQ-{date_compact}-{next_seq}"

    # Guarantee uniqueness even if records were manually altered
    while db.query(Booking).filter(Booking.booking_ref == booking_ref).first():
        next_seq += 1
        token_number = f"T-{next_seq}"
        booking_ref = f"SQ-{date_compact}-{next_seq}"

    booking = Booking(
        booking_ref=booking_ref,
        token_number=token_number,
        token_seq=next_seq,
        customer_name=customer_name.strip(),
        phone=phone,
        service_id=service.id,
        service_name=service.name,
        specialist_name=service.specialist_name,
        room_name=service.room_name,
        fee=service.fee,
        duration_minutes=service.duration_minutes,
        booking_date=booking_date,
        time_slot=time_slot,
        source=source,
        status="Waiting",
        notes=notes.strip(),
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking


def call_next_token_in_queue(db: Session, target_date: str) -> dict:
    """Complete active In-Progress token (if any) and advance next Waiting token."""
    current_active = (
        db.query(Booking)
        .filter(
            Booking.booking_date == target_date,
            Booking.status == "In-Progress",
        )
        .order_by(Booking.token_seq.asc())
        .first()
    )
    completed_obj = None
    if current_active:
        current_active.status = "Completed"
        current_active.updated_at = datetime.now()
        completed_obj = current_active

    next_waiting = (
        db.query(Booking)
        .filter(
            Booking.booking_date == target_date,
            Booking.status == "Waiting",
        )
        .order_by(Booking.token_seq.asc())
        .first()
    )

    if next_waiting:
        next_waiting.status = "In-Progress"
        next_waiting.updated_at = datetime.now()

    db.commit()
    if completed_obj:
        db.refresh(completed_obj)
    if next_waiting:
        db.refresh(next_waiting)

    waiting_remaining = (
        db.query(Booking)
        .filter(
            Booking.booking_date == target_date,
            Booking.status == "Waiting",
        )
        .count()
    )

    if next_waiting:
        msg = f"Now serving {next_waiting.token_number} ({next_waiting.customer_name})"
    elif completed_obj:
        msg = f"Completed {completed_obj.token_number}. Queue is now clear!"
    else:
        msg = "No waiting tokens in queue."

    return {
        "completed_token": serialize_booking(db, completed_obj) if completed_obj else None,
        "now_serving": serialize_booking(db, next_waiting) if next_waiting else None,
        "waiting_count": waiting_remaining,
        "message": msg,
    }


def build_analytics(db: Session, target_date: Optional[str] = None) -> AnalyticsResponse:
    """Compute KPI cards, channel split, and 14-day revenue & bookings trend."""
    ref_date = (
        datetime.strptime(target_date, "%Y-%m-%d").date()
        if target_date
        else date.today()
    )
    ref_date_str = ref_date.isoformat()
    start_date = ref_date - timedelta(days=13)
    start_date_str = start_date.isoformat()

    today_rows = (
        db.query(Booking).filter(Booking.booking_date == ref_date_str).all()
    )
    today_completed = [b for b in today_rows if b.status == "Completed"]
    today_waiting = [b for b in today_rows if b.status == "Waiting"]
    today_in_progress = [b for b in today_rows if b.status == "In-Progress"]
    today_no_show = [b for b in today_rows if b.status == "No-Show"]

    today_revenue = sum(b.fee for b in today_completed)
    today_projected_revenue = sum(
        b.fee for b in today_rows if b.status != "No-Show"
    )

    window_rows = (
        db.query(Booking)
        .filter(
            Booking.booking_date >= start_date_str,
            Booking.booking_date <= ref_date_str,
        )
        .all()
    )

    by_day: Dict[str, List[Booking]] = {}
    for row in window_rows:
        by_day.setdefault(row.booking_date, []).append(row)

    daily_trend: List[DailyAnalyticsPoint] = []
    for i in range(14):
        d = start_date + timedelta(days=i)
        d_str = d.isoformat()
        rows = by_day.get(d_str, [])
        comp = [r for r in rows if r.status == "Completed"]
        nosh = [r for r in rows if r.status == "No-Show"]
        rev = sum(r.fee for r in comp)
        daily_trend.append(
            DailyAnalyticsPoint(
                date=d_str,
                label=d.strftime("%d %b"),
                total_bookings=len(rows),
                completed_bookings=len(comp),
                no_show_bookings=len(nosh),
                revenue=rev,
            )
        )

    # Channel split across today + 14d (let's show today's split or 14d split? Wait: KPI says "Today's Total Bookings, Completed vs Waiting, Today's Revenue, Booking Channel Split")
    # Using Today's bookings for channel split when today has rows (or 14d fallback)
    source_rows = today_rows if today_rows else window_rows
    total_src = len(source_rows) or 1
    channels_order = ["Website", "Phone Call", "WhatsApp", "Walk-in", "AI_Call"]
    source_map: Dict[str, List[Booking]] = {}
    for r in source_rows:
        source_map.setdefault(r.source, []).append(r)

    channel_split: List[ChannelSplitItem] = []
    for ch in channels_order:
        items = source_map.get(ch, [])
        if items or ch in ("Website", "Phone Call", "WhatsApp", "Walk-in"):
            channel_split.append(
                ChannelSplitItem(
                    source=ch,
                    count=len(items),
                    percentage=round((len(items) / total_src) * 100, 1) if source_rows else 0.0,
                    revenue=sum(x.fee for x in items if x.status != "No-Show"),
                )
            )

    svc_map: Dict[str, Dict] = {}
    for r in window_rows:
        if r.service_name not in svc_map:
            svc_map[r.service_name] = {
                "service_name": r.service_name,
                "bookings": 0,
                "revenue": 0,
            }
        svc_map[r.service_name]["bookings"] += 1
        if r.status == "Completed":
            svc_map[r.service_name]["revenue"] += r.fee

    service_breakdown = sorted(
        svc_map.values(), key=lambda x: x["revenue"], reverse=True
    )

    return AnalyticsResponse(
        today_date=ref_date_str,
        today_total_bookings=len(today_rows),
        today_completed=len(today_completed),
        today_waiting=len(today_waiting),
        today_in_progress=len(today_in_progress),
        today_no_show=len(today_no_show),
        today_revenue=today_revenue,
        today_projected_revenue=today_projected_revenue,
        total_14_days_bookings=len(window_rows),
        total_14_days_revenue=sum(p.revenue for p in daily_trend),
        channel_split=channel_split,
        daily_trend=daily_trend,
        service_breakdown=service_breakdown,
    )
