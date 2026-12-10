"""Business presets and realistic Indian demo data seeding."""

from datetime import date, datetime, timedelta
from typing import Dict, List
from sqlalchemy.orm import Session

from .auth import hash_password
from .models import AdminUser, Booking, BusinessSettings, Service

BUSINESS_PRESETS: Dict[str, dict] = {
    "clinic": {
        "business_type": "clinic",
        "business_type_label": "Dental & Medical Clinic",
        "business_name": "SmileCare Dental & Medical Clinic",
        "tagline": "Multi-Specialty Dental, Pediatric & Family Care",
        "address": "42, 100 Feet Road, Indiranagar, Bengaluru 560038",
        "phone": "+91 98450 11223",
        "open_time": "09:00",
        "close_time": "20:00",
        "timings_display": "09:00 AM – 08:00 PM",
        "specialist_label": "Doctor",
        "fee_label": "Consultation Fee",
        "duration_label": "Slot Duration",
        "customer_label": "Patient",
        "room_label": "Cabin / Room",
        "default_slot_duration": 20,
        "slot_capacity": 1,
        "primary_color": "#4f46e5",
        "services": [
            {
                "name": "Dental Checkup & Digital X-Ray",
                "specialist_name": "Dr. Ananya Sharma",
                "room_name": "Cabin 1",
                "fee": 500,
                "duration_minutes": 20,
                "description": "Comprehensive oral examination, digital scan, and care plan.",
            },
            {
                "name": "Root Canal & Crown Consultation",
                "specialist_name": "Dr. Vikram Mehta",
                "room_name": "Cabin 2",
                "fee": 800,
                "duration_minutes": 30,
                "description": "Painless endodontic evaluation and specialist treatment.",
            },
            {
                "name": "General & Pediatric OPD Consultation",
                "specialist_name": "Dr. Priya Nair",
                "room_name": "OPD Room 1",
                "fee": 600,
                "duration_minutes": 20,
                "description": "Primary family consultation, fever, and child wellness check.",
            },
            {
                "name": "Scaling, Polishing & Aligner Review",
                "specialist_name": "Dr. Rohan Kulkarni",
                "room_name": "Ortho Suite",
                "fee": 700,
                "duration_minutes": 30,
                "description": "Ultrasonic teeth cleaning and clear aligner tracking.",
            },
        ],
    },
    "coaching": {
        "business_type": "coaching",
        "business_type_label": "Coaching & Tuition Center",
        "business_name": "Apex Scholars Coaching & Tuition Center",
        "tagline": "1-on-1 Doubt Clearing, JEE/NEET Mentoring & Career Prep",
        "address": "3rd Floor, Vidya Arcade, FC Road, Pune 411004",
        "phone": "+91 98230 44556",
        "open_time": "08:00",
        "close_time": "20:00",
        "timings_display": "08:00 AM – 08:00 PM",
        "specialist_label": "Faculty",
        "fee_label": "Session Fee",
        "duration_label": "Class Duration",
        "customer_label": "Student",
        "room_label": "Room / Desk",
        "default_slot_duration": 30,
        "slot_capacity": 1,
        "primary_color": "#0284c7",
        "services": [
            {
                "name": "JEE / NEET Physics Doubt Desk",
                "specialist_name": "Prof. Arvind Verma",
                "room_name": "Room 101",
                "fee": 400,
                "duration_minutes": 30,
                "description": "Concept clarity and numerical problem-solving session.",
            },
            {
                "name": "Mathematics 1-on-1 Mentoring",
                "specialist_name": "Prof. Sneha Iyer",
                "room_name": "Room 102",
                "fee": 500,
                "duration_minutes": 45,
                "description": "Calculus, algebra, and competitive exam strategy review.",
            },
            {
                "name": "Academic & Admission Counseling",
                "specialist_name": "Prof. Rajesh Gupta",
                "room_name": "Counseling Desk",
                "fee": 300,
                "duration_minutes": 30,
                "description": "Stream selection, college roadmap, and parent-student review.",
            },
            {
                "name": "IELTS & Spoken English Evaluation",
                "specialist_name": "Ms. Kavita Menon",
                "room_name": "Studio A",
                "fee": 450,
                "duration_minutes": 30,
                "description": "Mock speaking test and personalized fluency feedback.",
            },
        ],
    },
    "salon": {
        "business_type": "salon",
        "business_type_label": "Salon & Wellness",
        "business_name": "Aura Luxe Salon & Wellness Studio",
        "tagline": "Precision Hair Styling, Spa Rituals & Skin Aesthetics",
        "address": "18, Linking Road, Bandra West, Mumbai 400050",
        "phone": "+91 98201 77889",
        "open_time": "10:00",
        "close_time": "21:00",
        "timings_display": "10:00 AM – 09:00 PM",
        "specialist_label": "Stylist",
        "fee_label": "Service Fee",
        "duration_label": "Session Duration",
        "customer_label": "Client",
        "room_label": "Chair / Suite",
        "default_slot_duration": 30,
        "slot_capacity": 1,
        "primary_color": "#e11d48",
        "services": [
            {
                "name": "Signature Haircut & Blowout",
                "specialist_name": "Stylist Aarav Kapoor",
                "room_name": "Chair 1",
                "fee": 600,
                "duration_minutes": 30,
                "description": "Consultation-led precision haircut, wash, and styling.",
            },
            {
                "name": "Keratin Hair Spa & Deep Repair",
                "specialist_name": "Stylist Meera Joshi",
                "room_name": "Spa Suite 2",
                "fee": 1500,
                "duration_minutes": 45,
                "description": "Nourishing keratin infusion, steam therapy, and scalp massage.",
            },
            {
                "name": "Hydra-Glow Bridal & Detox Facial",
                "specialist_name": "Stylist Divya Rao",
                "room_name": "Glow Room",
                "fee": 1800,
                "duration_minutes": 60,
                "description": "Clinical-grade radiance facial and lymphatic massage.",
            },
            {
                "name": "Beard Sculpt & Express Grooming",
                "specialist_name": "Stylist Kabir Malhotra",
                "room_name": "Chair 3",
                "fee": 400,
                "duration_minutes": 20,
                "description": "Hot towel shave, beard trim, and charcoal detox.",
            },
        ],
    },
    "custom": {
        "business_type": "custom",
        "business_type_label": "Custom / Any Business",
        "business_name": "PrimeServe Local Service Center",
        "tagline": "Fast Online Booking, Live Queue & Zero Waiting Hassle",
        "address": "12, MG Road, City Center 560001",
        "phone": "+91 98111 22334",
        "open_time": "09:00",
        "close_time": "20:00",
        "timings_display": "09:00 AM – 08:00 PM",
        "specialist_label": "Staff",
        "fee_label": "Price",
        "duration_label": "Slot Duration",
        "customer_label": "Customer",
        "room_label": "Desk / Counter",
        "default_slot_duration": 30,
        "slot_capacity": 1,
        "primary_color": "#059669",
        "services": [
            {
                "name": "Standard Service / Consultation",
                "specialist_name": "Senior Executive",
                "room_name": "Desk 1",
                "fee": 500,
                "duration_minutes": 30,
                "description": "Personal 1-on-1 service appointment with live queue token.",
            },
            {
                "name": "Express Check-In / Quick Service",
                "specialist_name": "Service Specialist",
                "room_name": "Counter 2",
                "fee": 300,
                "duration_minutes": 20,
                "description": "Fast-track priority service slot.",
            },
            {
                "name": "Extended / Detailed Session",
                "specialist_name": "Lead Consultant",
                "room_name": "Suite A",
                "fee": 1000,
                "duration_minutes": 45,
                "description": "Comprehensive assessment and dedicated session.",
            },
        ],
    },
}

SAMPLE_INDIAN_CUSTOMERS = [
    ("Aarav Patel", "9820112345"),
    ("Diya Verma", "9845023456"),
    ("Siddharth Rao", "9811134567"),
    ("Pooja Nair", "9890245678"),
    ("Karthik Iyer", "9876556789"),
    ("Neha Joshi", "9823067890"),
    ("Rahul Deshmukh", "9845178901"),
    ("Anjali Gupta", "9900189012"),
    ("Vikram Singh", "9810290123"),
    ("Sneha Kulkarni", "9880301234"),
    ("Rishabh Malhotra", "9822412345"),
    ("Meenakshi Sundaram", "9840523456"),
    ("Aditya Bansal", "9833634567"),
    ("Tanvi Chawla", "9818745678"),
]


def apply_business_preset(db: Session, preset_key: str) -> BusinessSettings:
    """Switch active business settings and active service catalog to a preset."""
    if preset_key not in BUSINESS_PRESETS:
        raise ValueError(f"Unknown preset: {preset_key}")

    preset = BUSINESS_PRESETS[preset_key]
    settings = db.query(BusinessSettings).first()
    if not settings:
        settings = BusinessSettings(
            webhook_api_token="sq_live_webhook_2026_demo",
            business_name=preset["business_name"],
            address=preset["address"],
        )
        db.add(settings)

    for field in [
        "business_type",
        "business_type_label",
        "business_name",
        "tagline",
        "address",
        "phone",
        "open_time",
        "close_time",
        "timings_display",
        "specialist_label",
        "fee_label",
        "duration_label",
        "customer_label",
        "room_label",
        "default_slot_duration",
        "slot_capacity",
        "primary_color",
    ]:
        setattr(settings, field, preset[field])

    # Ensure preset services exist (e.g. if upgrading an existing DB with 'custom')
    existing_for_preset = (
        db.query(Service)
        .filter(Service.business_type == preset_key, Service.is_deleted.is_(False))
        .count()
    )
    if existing_for_preset == 0:
        for item in preset["services"]:
            db.add(
                Service(
                    business_type=preset_key,
                    name=item["name"],
                    specialist_name=item["specialist_name"],
                    room_name=item["room_name"],
                    fee=item["fee"],
                    duration_minutes=item["duration_minutes"],
                    description=item["description"],
                    is_active=True,
                    is_deleted=False,
                )
            )
        db.flush()

    # Activate non-deleted services belonging to this preset, deactivate others
    all_services = db.query(Service).filter(Service.is_deleted.is_(False)).all()
    for svc in all_services:
        svc.is_active = svc.business_type == preset_key

    db.commit()
    db.refresh(settings)
    return settings


def seed_database(db: Session) -> None:
    """Seed admin user, all 3 preset catalogs, 14-day history, and today's 8 tokens."""
    # 1. Admin User
    if not db.query(AdminUser).filter(AdminUser.email == "admin@smartqueue.in").first():
        admin = AdminUser(
            email="admin@smartqueue.in",
            password_hash=hash_password("admin123"),
            full_name="Dr. Ananya Sharma (Owner)",
            role="Owner",
        )
        db.add(admin)

    # 2. Services for all 3 presets (only if services table empty)
    if db.query(Service).count() == 0:
        for btype, pdata in BUSINESS_PRESETS.items():
            for item in pdata["services"]:
                db.add(
                    Service(
                        business_type=btype,
                        name=item["name"],
                        specialist_name=item["specialist_name"],
                        room_name=item["room_name"],
                        fee=item["fee"],
                        duration_minutes=item["duration_minutes"],
                        description=item["description"],
                        is_active=(btype == "clinic"),
                    )
                )
        db.flush()

    # 3. Business Settings (default: clinic)
    if db.query(BusinessSettings).count() == 0:
        apply_business_preset(db, "clinic")

    # 4. Seed bookings only if none exist
    if db.query(Booking).count() > 0:
        db.commit()
        return

    clinic_services: List[Service] = (
        db.query(Service).filter(Service.business_type == "clinic").order_by(Service.id.asc()).all()
    )
    today = date.today()

    # Seed 14 historical days (-14 to -1) for rich analytics charts
    historical_slots = [
        "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM",
        "11:30 AM", "12:00 PM", "02:30 PM", "03:30 PM", "04:30 PM",
        "05:30 PM", "06:30 PM", "07:00 PM",
    ]
    sources_pool = ["Website", "Phone Call", "WhatsApp", "Website", "Walk-in", "WhatsApp", "AI_Call"]

    for day_offset in range(14, 0, -1):
        hist_date = today - timedelta(days=day_offset)
        hist_date_str = hist_date.isoformat()
        date_compact = hist_date_str.replace("-", "")[-4:]
        # Deterministic realistic pattern (6 to 12 bookings/day)
        daily_count = 7 + ((14 - day_offset) % 6)
        for idx in range(daily_count):
            seq = 101 + idx
            svc = clinic_services[(idx + day_offset) % len(clinic_services)]
            cust_name, cust_phone = SAMPLE_INDIAN_CUSTOMERS[(idx + day_offset * 2) % len(SAMPLE_INDIAN_CUSTOMERS)]
            src = sources_pool[(idx + day_offset) % len(sources_pool)]
            status_val = "No-Show" if (idx == daily_count - 1 and day_offset % 3 == 0) else "Completed"
            slot = historical_slots[idx % len(historical_slots)]
            created_dt = datetime.combine(hist_date, datetime.min.time()) + timedelta(hours=9 + (idx % 9))

            db.add(
                Booking(
                    booking_ref=f"SQ-{date_compact}-{seq}",
                    token_number=f"T-{seq}",
                    token_seq=seq,
                    customer_name=cust_name,
                    phone=cust_phone,
                    service_id=svc.id,
                    service_name=svc.name,
                    specialist_name=svc.specialist_name,
                    room_name=svc.room_name,
                    fee=svc.fee,
                    duration_minutes=svc.duration_minutes,
                    booking_date=hist_date_str,
                    time_slot=slot,
                    source=src,
                    status=status_val,
                    notes="",
                    created_at=created_dt,
                    updated_at=created_dt,
                )
            )

    # Seed Today's 8 active bookings: T-101 Completed, T-102 In-Progress, T-103..T-108 Waiting
    today_str = today.isoformat()
    today_compact = today_str.replace("-", "")[-4:]
    today_seed_entries = [
        ("Aarav Patel", "9820112345", 0, "09:00 AM", "Website", "Completed"),
        ("Diya Verma", "9845023456", 1, "09:30 AM", "Phone Call", "In-Progress"),
        ("Siddharth Rao", "9811134567", 0, "09:40 AM", "WhatsApp", "Waiting"),
        ("Pooja Nair", "9890245678", 2, "10:00 AM", "Website", "Waiting"),
        ("Karthik Iyer", "9876556789", 3, "10:30 AM", "Phone Call", "Waiting"),
        ("Neha Joshi", "9823067890", 0, "10:40 AM", "WhatsApp", "Waiting"),
        ("Rahul Deshmukh", "9845178901", 2, "11:00 AM", "Website", "Waiting"),
        ("Anjali Gupta", "9900189012", 1, "11:30 AM", "Walk-in", "Waiting"),
    ]

    for idx, (cname, cphone, svc_idx, slot, src, st) in enumerate(today_seed_entries):
        seq = 101 + idx
        svc = clinic_services[svc_idx % len(clinic_services)]
        created_dt = datetime.now() - timedelta(minutes=90 - idx * 10)
        db.add(
            Booking(
                booking_ref=f"SQ-{today_compact}-{seq}",
                token_number=f"T-{seq}",
                token_seq=seq,
                customer_name=cname,
                phone=cphone,
                service_id=svc.id,
                service_name=svc.name,
                specialist_name=svc.specialist_name,
                room_name=svc.room_name,
                fee=svc.fee,
                duration_minutes=svc.duration_minutes,
                booking_date=today_str,
                time_slot=slot,
                source=src,
                status=st,
                notes="Pre-seeded demo entry",
                created_at=created_dt,
                updated_at=created_dt,
            )
        )

    db.commit()
