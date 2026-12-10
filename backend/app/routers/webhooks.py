"""External integration webhook router for WhatsApp Bots, n8n, and AI Voice Call Agents."""

import hmac
from typing import Optional
from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..queue_logic import create_booking_record, get_settings, serialize_booking
from ..schemas import WebhookBookingRequest, WebhookBookingResponse

router = APIRouter(prefix="/api/webhooks", tags=["Webhooks"])


def _extract_api_token(
    x_api_key: Optional[str], authorization: Optional[str]
) -> Optional[str]:
    if x_api_key:
        return x_api_key.strip()
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


@router.post(
    "/external-booking",
    response_model=WebhookBookingResponse,
    status_code=status.HTTP_201_CREATED,
)
def webhook_external_booking(
    payload: WebhookBookingRequest,
    x_api_key: Optional[str] = Header(None, alias="X-API-Key"),
    authorization: Optional[str] = Header(None, alias="Authorization"),
    db: Session = Depends(get_db),
):
    """
    Create a booking from an external WhatsApp Bot, n8n workflow, or AI Voice Agent.

    Authenticate using either `X-API-Key: <token>` or `Authorization: Bearer <token>`.
    """
    settings = get_settings(db)
    provided_token = _extract_api_token(x_api_key, authorization)
    if not provided_token or not hmac.compare_digest(
        provided_token, settings.webhook_api_token
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing webhook API token",
        )

    booking = create_booking_record(
        db,
        customer_name=payload.name,
        phone=payload.phone,
        service_id=payload.service_id,
        booking_date=payload.date,
        time_slot=payload.time_slot,
        source=payload.source,
        notes=payload.notes or f"Booked via external {payload.source} webhook",
    )
    serialized = serialize_booking(db, booking)
    return WebhookBookingResponse(
        success=True,
        message=f"Booking confirmed via {payload.source}. Token {serialized.token_number} issued.",
        booking_ref=serialized.booking_ref,
        token_number=serialized.token_number,
        estimated_wait_minutes=serialized.estimated_wait_minutes,
        queue_position=serialized.queue_position,
        status=serialized.status,
        booking=serialized,
    )
