"""Admin & Receptionist protected endpoints."""

import csv
import io
import re
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..auth import create_access_token, get_current_admin, verify_password
from ..database import get_db
from ..models import AdminUser, Booking, Service
from ..queue_logic import (
    build_analytics,
    call_next_token_in_queue,
    create_booking_record,
    get_settings,
    serialize_booking,
    today_str,
)
from ..schemas import (
    AdminLoginRequest,
    AdminLoginResponse,
    AnalyticsResponse,
    BookingOut,
    BookingStatusUpdate,
    BusinessSettingsOut,
    BusinessSettingsUpdate,
    CallNextResponse,
    PresetSwitchRequest,
    QuickBookingCreate,
    ServiceCreate,
    ServiceOut,
    ServiceUpdate,
)
from ..seed import BUSINESS_PRESETS, apply_business_preset

router = APIRouter(prefix="/api", tags=["Admin"])


@router.post("/auth/login", response_model=AdminLoginResponse)
def admin_login(payload: AdminLoginRequest, db: Session = Depends(get_db)):
    """Authenticate an owner or receptionist and return a signed bearer token."""
    user = (
        db.query(AdminUser)
        .filter(AdminUser.email == payload.email.strip().lower())
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    token = create_access_token(user.id, user.email, user.role)
    return AdminLoginResponse(
        access_token=token,
        user={
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
        },
    )


@router.get("/admin/me")
def get_admin_me(admin: AdminUser = Depends(get_current_admin)):
    return {
        "id": admin.id,
        "email": admin.email,
        "full_name": admin.full_name,
        "role": admin.role,
    }


@router.get("/admin/queue", response_model=List[BookingOut])
def get_admin_queue(
    date: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
):
    """Get today's (or specified date's) bookings sorted by token sequence."""
    target_date = date or today_str()
    query = db.query(Booking).filter(Booking.booking_date == target_date)
    if status_filter and status_filter != "All":
        query = query.filter(Booking.status == status_filter)
    rows = query.order_by(Booking.token_seq.asc()).all()

    if search:
        q = search.strip().lower()
        rows = [
            r
            for r in rows
            if q in r.customer_name.lower()
            or q in r.phone.lower()
            or q in r.token_number.lower()
            or q in r.booking_ref.lower()
            or q in r.service_name.lower()
        ]

    return [serialize_booking(db, r) for r in rows]


@router.post("/admin/queue/call-next", response_model=CallNextResponse)
def admin_call_next(
    date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
):
    """Complete the active In-Progress token and call the next Waiting token."""
    target_date = date or today_str()
    result = call_next_token_in_queue(db, target_date)
    return CallNextResponse(**result)


@router.patch("/admin/bookings/{booking_id}/status", response_model=BookingOut)
def update_booking_status(
    booking_id: int,
    payload: BookingStatusUpdate,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
):
    """Update a single booking's status (Waiting, In-Progress, Completed, No-Show)."""
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    booking.status = payload.status
    booking.updated_at = datetime.now()
    db.commit()
    db.refresh(booking)
    return serialize_booking(db, booking)


@router.post(
    "/admin/quick-booking",
    response_model=BookingOut,
    status_code=status.HTTP_201_CREATED,
)
def admin_quick_booking(
    payload: QuickBookingCreate,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
):
    """Quick 5-second Phone Call or Walk-in booking from reception."""
    target_date = payload.booking_date or today_str()
    skip_cap = payload.time_slot == "Walk-in Immediate"
    booking = create_booking_record(
        db,
        customer_name=payload.customer_name,
        phone=payload.phone,
        service_id=payload.service_id,
        booking_date=target_date,
        time_slot=payload.time_slot,
        source=payload.source,
        notes=payload.notes,
        skip_capacity_check=skip_cap,
    )
    return serialize_booking(db, booking)


@router.get("/admin/analytics", response_model=AnalyticsResponse)
def get_admin_analytics(
    date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
):
    """Return KPI metrics, channel split, and 14-day trend."""
    return build_analytics(db, target_date=date)


@router.get("/admin/analytics/export")
def export_daily_report_csv(
    date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
):
    """Export daily bookings and revenue ledger as an Excel-friendly CSV."""
    target_date = date or today_str()
    rows = (
        db.query(Booking)
        .filter(Booking.booking_date == target_date)
        .order_by(Booking.token_seq.asc())
        .all()
    )

    output = io.StringIO()
    output.write("\ufeff")  # UTF-8 BOM for clean Excel rendering of INR symbol
    writer = csv.writer(output)
    writer.writerow(
        [
            "Token",
            "Booking Ref",
            "Date",
            "Time Slot",
            "Customer Name",
            "Phone",
            "Service",
            "Specialist",
            "Room / Desk",
            "Fee (INR)",
            "Source",
            "Status",
            "Created At",
        ]
    )
    total_completed_rev = 0
    for r in rows:
        if r.status == "Completed":
            total_completed_rev += r.fee
        writer.writerow(
            [
                r.token_number,
                r.booking_ref,
                r.booking_date,
                r.time_slot,
                r.customer_name,
                r.phone,
                r.service_name,
                r.specialist_name,
                r.room_name,
                r.fee,
                r.source,
                r.status,
                r.created_at.strftime("%Y-%m-%d %H:%M"),
            ]
        )

    writer.writerow([])
    writer.writerow(["Summary", f"Total Bookings: {len(rows)}", "", "", "", "", "", "", "Realized Revenue (INR):", total_completed_rev])

    output.seek(0)
    filename = f"smartqueue-daily-report-{target_date}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _try_parse_timings_range(timings_display: str):
    """Best-effort parse of '09:00 AM - 08:00 PM' into ('09:00', '20:00')."""
    parts = re.split(r"\s*[-–—to]+\s*", timings_display.strip(), maxsplit=1)
    if len(parts) != 2:
        return None
    parsed = []
    for part in parts:
        dt = None
        for fmt in ("%I:%M %p", "%I %p", "%H:%M"):
            try:
                dt = datetime.strptime(part.strip().upper(), fmt)
                break
            except ValueError:
                continue
        if dt is None:
            return None
        parsed.append(dt.strftime("%H:%M"))
    return parsed[0], parsed[1]


@router.get("/admin/settings")
def get_admin_settings(
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
):
    """Return full business settings, non-deleted services, and available presets."""
    settings = get_settings(db)
    services = (
        db.query(Service)
        .filter(
            Service.business_type == settings.business_type,
            Service.is_deleted.is_(False),
        )
        .order_by(Service.id.asc())
        .all()
    )
    presets_meta = [
        {
            "key": k,
            "label": v["business_type_label"],
            "specialist_label": v["specialist_label"],
            "fee_label": v["fee_label"],
            "duration_label": v["duration_label"],
            "default_slot_duration": v["default_slot_duration"],
            "sample_business_name": v["business_name"],
            "primary_color": v["primary_color"],
        }
        for k, v in BUSINESS_PRESETS.items()
    ]
    return {
        "settings": BusinessSettingsOut.model_validate(settings),
        "services": [ServiceOut.model_validate(s) for s in services],
        "presets": presets_meta,
    }


@router.put("/admin/settings", response_model=BusinessSettingsOut)
def update_admin_settings(
    payload: BusinessSettingsUpdate,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
):
    """Update business configuration, branding, labels, or webhook API token."""
    settings = get_settings(db)
    update_data = payload.model_dump(exclude_unset=True)

    if (
        "timings_display" in update_data
        and "open_time" not in update_data
        and "close_time" not in update_data
    ):
        parsed = _try_parse_timings_range(update_data["timings_display"])
        if parsed:
            settings.open_time, settings.close_time = parsed

    for k, v in update_data.items():
        setattr(settings, k, v)
    settings.updated_at = datetime.now()
    db.commit()
    db.refresh(settings)
    return BusinessSettingsOut.model_validate(settings)


@router.post("/admin/settings/preset")
def switch_business_preset(
    payload: PresetSwitchRequest,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
):
    """Switch active business preset between Clinic, Coaching, Salon, and Custom."""
    settings = apply_business_preset(db, payload.business_type)
    services = (
        db.query(Service)
        .filter(
            Service.business_type == settings.business_type,
            Service.is_deleted.is_(False),
        )
        .order_by(Service.id.asc())
        .all()
    )
    return {
        "message": f"Switched business preset to {settings.business_type_label}",
        "settings": BusinessSettingsOut.model_validate(settings),
        "services": [ServiceOut.model_validate(s) for s in services],
    }


@router.post(
    "/admin/services",
    response_model=ServiceOut,
    status_code=status.HTTP_201_CREATED,
)
def create_service(
    payload: ServiceCreate,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
):
    """Add a new service under the active business preset."""
    settings = get_settings(db)
    svc = Service(
        business_type=settings.business_type,
        name=payload.name,
        specialist_name=payload.specialist_name,
        room_name=payload.room_name,
        fee=payload.fee,
        duration_minutes=payload.duration_minutes,
        description=payload.description,
        is_active=payload.is_active,
        is_deleted=False,
    )
    db.add(svc)
    db.commit()
    db.refresh(svc)
    return ServiceOut.model_validate(svc)


@router.put("/admin/services/{service_id}", response_model=ServiceOut)
def update_service(
    service_id: int,
    payload: ServiceUpdate,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
):
    """Update a service's details or pause/resume availability."""
    svc = (
        db.query(Service)
        .filter(Service.id == service_id, Service.is_deleted.is_(False))
        .first()
    )
    if not svc:
        raise HTTPException(status_code=404, detail="Service not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(svc, k, v)
    db.commit()
    db.refresh(svc)
    return ServiceOut.model_validate(svc)


@router.delete("/admin/services/{service_id}")
def delete_service(
    service_id: int,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
):
    """Delete a service, preserving historical booking records in Analytics if referenced."""
    svc = (
        db.query(Service)
        .filter(Service.id == service_id, Service.is_deleted.is_(False))
        .first()
    )
    if not svc:
        raise HTTPException(status_code=404, detail="Service not found")

    has_bookings = (
        db.query(Booking).filter(Booking.service_id == service_id).first() is not None
    )
    if has_bookings:
        svc.is_deleted = True
        svc.is_active = False
    else:
        db.delete(svc)

    db.commit()
    return {"success": True, "id": service_id, "message": "Service deleted"}
