"""SQLAlchemy ORM models for Smart Booking & Live Queue SaaS."""

from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from .database import Base


class AdminUser(Base):
    __tablename__ = "admin_users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, nullable=False, index=True)
    password_hash = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    role = Column(String, default="Owner", nullable=False)
    created_at = Column(DateTime, default=datetime.now, nullable=False)


class BusinessSettings(Base):
    __tablename__ = "business_settings"

    id = Column(Integer, primary_key=True, index=True)
    business_type = Column(String, default="clinic", nullable=False)
    business_type_label = Column(String, default="Dental & Medical Clinic", nullable=False)
    business_name = Column(String, nullable=False)
    tagline = Column(String, default="", nullable=False)
    address = Column(String, nullable=False)
    phone = Column(String, default="+91 98450 11223", nullable=False)
    open_time = Column(String, default="09:00", nullable=False)
    close_time = Column(String, default="20:00", nullable=False)
    timings_display = Column(String, default="09:00 AM – 08:00 PM", nullable=False)
    specialist_label = Column(String, default="Doctor", nullable=False)
    fee_label = Column(String, default="Consultation Fee", nullable=False)
    duration_label = Column(String, default="Slot Duration", nullable=False)
    customer_label = Column(String, default="Patient", nullable=False)
    room_label = Column(String, default="Cabin / Room", nullable=False)
    default_slot_duration = Column(Integer, default=20, nullable=False)
    slot_capacity = Column(Integer, default=1, nullable=False)
    primary_color = Column(String, default="#4f46e5", nullable=False)
    webhook_api_token = Column(String, default="sq_live_webhook_2026_demo", nullable=False)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now, nullable=False)


class Service(Base):
    __tablename__ = "services"

    id = Column(Integer, primary_key=True, index=True)
    business_type = Column(String, nullable=False, index=True)
    name = Column(String, nullable=False)
    specialist_name = Column(String, nullable=False)
    room_name = Column(String, nullable=False)
    fee = Column(Integer, nullable=False)
    duration_minutes = Column(Integer, nullable=False)
    description = Column(String, default="", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    is_deleted = Column(Boolean, default=False, nullable=False)

    bookings = relationship("Booking", back_populates="service")


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)
    booking_ref = Column(String, unique=True, nullable=False, index=True)
    token_number = Column(String, nullable=False, index=True)
    token_seq = Column(Integer, nullable=False, index=True)
    customer_name = Column(String, nullable=False)
    phone = Column(String, nullable=False, index=True)
    service_id = Column(Integer, ForeignKey("services.id"), nullable=False)
    service_name = Column(String, nullable=False)
    specialist_name = Column(String, nullable=False)
    room_name = Column(String, nullable=False)
    fee = Column(Integer, nullable=False)
    duration_minutes = Column(Integer, nullable=False)
    booking_date = Column(String, nullable=False, index=True)
    time_slot = Column(String, nullable=False)
    source = Column(String, default="Website", nullable=False, index=True)
    status = Column(String, default="Waiting", nullable=False, index=True)
    notes = Column(String, default="", nullable=False)
    created_at = Column(DateTime, default=datetime.now, nullable=False)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now, nullable=False)

    service = relationship("Service", back_populates="bookings")
