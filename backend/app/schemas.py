"""Pydantic v2 request and response schemas."""

from datetime import datetime
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


def normalize_phone(value: str) -> str:
    digits = "".join(ch for ch in value if ch.isdigit())
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if len(digits) < 10:
        raise ValueError("Please enter a valid 10-digit phone number")
    return digits[-10:]


class ServiceOut(BaseModel):
    id: int
    business_type: str
    name: str
    specialist_name: str
    room_name: str
    fee: int
    duration_minutes: int
    description: str
    is_active: bool

    model_config = {"from_attributes": True}


class ServiceCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    specialist_name: str = Field(..., min_length=2, max_length=120)
    room_name: str = Field(..., min_length=1, max_length=60)
    fee: int = Field(..., ge=0, le=100000)
    duration_minutes: int = Field(..., ge=5, le=240)
    description: str = ""
    is_active: bool = True


class ServiceUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    specialist_name: Optional[str] = Field(None, min_length=2, max_length=120)
    room_name: Optional[str] = Field(None, min_length=1, max_length=60)
    fee: Optional[int] = Field(None, ge=0, le=100000)
    duration_minutes: Optional[int] = Field(None, ge=5, le=240)
    description: Optional[str] = None
    is_active: Optional[bool] = None


class BusinessSettingsOut(BaseModel):
    id: int
    business_type: str
    business_type_label: str
    business_name: str
    tagline: str
    address: str
    phone: str
    open_time: str
    close_time: str
    timings_display: str
    specialist_label: str
    fee_label: str
    duration_label: str
    customer_label: str
    room_label: str
    default_slot_duration: int
    slot_capacity: int
    primary_color: str = "#4f46e5"
    webhook_api_token: Optional[str] = None

    model_config = {"from_attributes": True}


class BusinessSettingsUpdate(BaseModel):
    business_name: Optional[str] = Field(None, min_length=2, max_length=150)
    business_type_label: Optional[str] = Field(None, min_length=2, max_length=120)
    tagline: Optional[str] = None
    address: Optional[str] = Field(None, min_length=4, max_length=250)
    phone: Optional[str] = None
    open_time: Optional[str] = None
    close_time: Optional[str] = None
    timings_display: Optional[str] = None
    specialist_label: Optional[str] = Field(None, min_length=1, max_length=60)
    fee_label: Optional[str] = Field(None, min_length=1, max_length=60)
    duration_label: Optional[str] = None
    customer_label: Optional[str] = None
    room_label: Optional[str] = None
    default_slot_duration: Optional[int] = Field(None, ge=5, le=180)
    slot_capacity: Optional[int] = Field(None, ge=1, le=50)
    primary_color: Optional[str] = Field(None, pattern=r"^#[0-9A-Fa-f]{6}$")
    webhook_api_token: Optional[str] = Field(None, min_length=8, max_length=128)


class PresetSwitchRequest(BaseModel):
    business_type: Literal["clinic", "coaching", "salon", "custom"]


class SlotInfo(BaseModel):
    time_slot: str
    booked_count: int
    capacity: int
    available: bool


class BookingCreate(BaseModel):
    customer_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=10, max_length=20)
    service_id: int
    booking_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    time_slot: str = Field(..., min_length=2, max_length=40)
    source: Literal["Website", "Phone Call", "WhatsApp", "Walk-in", "AI_Call"] = "Website"
    notes: str = ""

    @field_validator("phone")
    @classmethod
    def check_phone(cls, v: str) -> str:
        return normalize_phone(v)


class QuickBookingCreate(BaseModel):
    customer_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=10, max_length=20)
    service_id: int
    booking_date: Optional[str] = None
    time_slot: str = "Walk-in Immediate"
    source: Literal["Phone Call", "Walk-in", "WhatsApp", "Website"] = "Walk-in"
    notes: str = ""

    @field_validator("phone")
    @classmethod
    def check_phone(cls, v: str) -> str:
        return normalize_phone(v)


class WebhookBookingRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=10, max_length=20)
    service_id: int
    date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    time_slot: str = Field(..., min_length=2, max_length=40)
    source: Literal["WhatsApp", "AI_Call"] = "WhatsApp"
    notes: str = ""

    @field_validator("phone")
    @classmethod
    def check_phone(cls, v: str) -> str:
        return normalize_phone(v)


class BookingOut(BaseModel):
    id: int
    booking_ref: str
    token_number: str
    token_seq: int
    customer_name: str
    phone: str
    service_id: int
    service_name: str
    specialist_name: str
    room_name: str
    fee: int
    duration_minutes: int
    booking_date: str
    time_slot: str
    source: str
    status: str
    notes: str
    estimated_wait_minutes: int = 0
    queue_position: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class WebhookBookingResponse(BaseModel):
    success: bool = True
    message: str
    booking_ref: str
    token_number: str
    estimated_wait_minutes: int
    queue_position: int
    status: str
    booking: BookingOut


class BookingStatusUpdate(BaseModel):
    status: Literal["Waiting", "In-Progress", "Completed", "No-Show"]


class QueueBoardResponse(BaseModel):
    business: BusinessSettingsOut
    date: str
    now_serving: Optional[BookingOut] = None
    up_next: List[BookingOut] = []
    waiting_count: int
    completed_count: int
    in_progress_count: int
    no_show_count: int
    estimated_avg_wait_minutes: int
    last_updated: str


class CallNextResponse(BaseModel):
    completed_token: Optional[BookingOut] = None
    now_serving: Optional[BookingOut] = None
    waiting_count: int
    message: str


class AdminLoginRequest(BaseModel):
    email: str
    password: str


class AdminLoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class DailyAnalyticsPoint(BaseModel):
    date: str
    label: str
    total_bookings: int
    completed_bookings: int
    no_show_bookings: int
    revenue: int


class ChannelSplitItem(BaseModel):
    source: str
    count: int
    percentage: float
    revenue: int


class AnalyticsResponse(BaseModel):
    today_date: str
    today_total_bookings: int
    today_completed: int
    today_waiting: int
    today_in_progress: int
    today_no_show: int
    today_revenue: int
    today_projected_revenue: int
    total_14_days_bookings: int
    total_14_days_revenue: int
    channel_split: List[ChannelSplitItem]
    daily_trend: List[DailyAnalyticsPoint]
    service_breakdown: List[Dict]
