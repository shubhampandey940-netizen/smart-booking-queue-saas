"""Automated pytest verification for Smart Booking & Live Queue SaaS API."""

import os
import sys
import tempfile
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Ensure backend/ is on sys.path and isolate DB before importing app
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

TEMP_DB_DIR = tempfile.mkdtemp(prefix="smartqueue_test_")
os.environ["SMARTQUEUE_DB_PATH"] = str(Path(TEMP_DB_DIR) / "test_app.db")

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def get_admin_headers(client: TestClient) -> dict:
    resp = client.post(
        "/api/auth/login",
        json={"email": "admin@smartqueue.in", "password": "admin123"},
    )
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_and_seeded_queue(client: TestClient):
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    board = client.get("/api/queue/live")
    assert board.status_code == 200
    data = board.json()
    assert data["now_serving"]["token_number"] == "T-102"
    assert data["completed_count"] == 1
    assert data["in_progress_count"] == 1
    assert data["waiting_count"] == 6
    assert len(data["up_next"]) == 4
    assert [t["token_number"] for t in data["up_next"]] == [
        "T-103",
        "T-104",
        "T-105",
        "T-106",
    ]


def test_public_booking_token_increment_and_double_booking_prevention(client: TestClient):
    today = date.today().isoformat()
    pub = client.get("/api/public/business")
    assert pub.status_code == 200
    services = pub.json()["services"]
    assert len(services) == 4
    svc_id = services[0]["id"]

    # Book an open afternoon slot -> should receive T-109
    r1 = client.post(
        "/api/bookings",
        json={
            "customer_name": "Rohan Kapoor",
            "phone": "+91 98765 00111",
            "service_id": svc_id,
            "booking_date": today,
            "time_slot": "04:00 PM",
            "source": "Website",
        },
    )
    assert r1.status_code == 201
    b1 = r1.json()
    assert b1["token_number"] == "T-109"
    assert b1["phone"] == "9876500111"
    assert b1["estimated_wait_minutes"] > 0

    # Double-booking exact same service + date + time_slot must be rejected (409)
    r_dup = client.post(
        "/api/bookings",
        json={
            "customer_name": "Duplicate Patient",
            "phone": "9876500222",
            "service_id": svc_id,
            "booking_date": today,
            "time_slot": "04:00 PM",
            "source": "Website",
        },
    )
    assert r_dup.status_code == 409

    # Slot availability endpoint must reflect 04:00 PM as full
    slots_resp = client.get(f"/api/public/slots?date={today}&service_id={svc_id}")
    assert slots_resp.status_code == 200
    slot_map = {s["time_slot"]: s for s in slots_resp.json()}
    assert slot_map["04:00 PM"]["available"] is False
    assert slot_map["04:00 PM"]["booked_count"] == 1

    # Booking another slot increments token to T-110
    r2 = client.post(
        "/api/bookings",
        json={
            "customer_name": "Meera Krishnan",
            "phone": "9876500333",
            "service_id": svc_id,
            "booking_date": today,
            "time_slot": "04:20 PM",
            "source": "Website",
        },
    )
    assert r2.status_code == 201
    assert r2.json()["token_number"] == "T-110"


def test_lookup_by_phone_and_token(client: TestClient):
    r_phone = client.get("/api/queue/lookup?query=9876500111")
    assert r_phone.status_code == 200
    assert r_phone.json()[0]["token_number"] == "T-109"

    r_tok = client.get("/api/queue/lookup?query=T-109")
    assert r_tok.status_code == 200
    assert r_tok.json()[0]["customer_name"] == "Rohan Kapoor"


def test_admin_auth_and_call_next_and_revenue_calculation(client: TestClient):
    # Unauthenticated request must fail
    unauth = client.get("/api/admin/queue")
    assert unauth.status_code == 401

    headers = get_admin_headers(client)

    # Check initial analytics today revenue (only T-101 Completed -> service[0] fee = 500)
    a1 = client.get("/api/admin/analytics", headers=headers)
    assert a1.status_code == 200
    analytics_before = a1.json()
    assert len(analytics_before["daily_trend"]) == 14
    initial_rev = analytics_before["today_revenue"]
    assert initial_rev == 500  # T-101 fee

    # Call Next Token -> completes T-102 (fee 800) and moves T-103 to In-Progress
    cn = client.post("/api/admin/queue/call-next", headers=headers)
    assert cn.status_code == 200
    cn_data = cn.json()
    assert cn_data["completed_token"]["token_number"] == "T-102"
    assert cn_data["completed_token"]["status"] == "Completed"
    assert cn_data["now_serving"]["token_number"] == "T-103"
    assert cn_data["now_serving"]["status"] == "In-Progress"

    # Analytics today_revenue must increase by T-102's fee (800 -> total 1300)
    a2 = client.get("/api/admin/analytics", headers=headers)
    assert a2.status_code == 200
    assert a2.json()["today_revenue"] == initial_rev + 800

    # Mark T-104 as No-Show -> must not increase realized revenue and decreases projected
    q_list = client.get("/api/admin/queue", headers=headers).json()
    t104 = next(item for item in q_list if item["token_number"] == "T-104")
    proj_before = a2.json()["today_projected_revenue"]

    ns_resp = client.patch(
        f"/api/admin/bookings/{t104['id']}/status",
        json={"status": "No-Show"},
        headers=headers,
    )
    assert ns_resp.status_code == 200
    assert ns_resp.json()["status"] == "No-Show"

    a3 = client.get("/api/admin/analytics", headers=headers)
    assert a3.json()["today_revenue"] == initial_rev + 800
    assert a3.json()["today_projected_revenue"] == proj_before - t104["fee"]

    # CSV Export check
    csv_resp = client.get("/api/admin/analytics/export", headers=headers)
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert "T-101" in csv_resp.text
    assert "Realized Revenue" in csv_resp.text


def test_external_webhook_whatsapp_and_ai_call(client: TestClient):
    today = date.today().isoformat()
    services = client.get("/api/public/services").json()
    svc_id = services[0]["id"]

    # Missing or invalid token rejected
    bad = client.post(
        "/api/webhooks/external-booking",
        json={
            "name": "Unauthorized Bot",
            "phone": "9811122233",
            "service_id": svc_id,
            "date": today,
            "time_slot": "05:00 PM",
            "source": "WhatsApp",
        },
        headers={"X-API-Key": "wrong_token"},
    )
    assert bad.status_code == 401

    # Valid WhatsApp webhook booking
    ok_wa = client.post(
        "/api/webhooks/external-booking",
        json={
            "name": "Kavita Deshpande",
            "phone": "9822011223",
            "service_id": svc_id,
            "date": today,
            "time_slot": "05:00 PM",
            "source": "WhatsApp",
        },
        headers={"X-API-Key": "sq_live_webhook_2026_demo"},
    )
    assert ok_wa.status_code == 201
    wa_data = ok_wa.json()
    assert wa_data["success"] is True
    assert wa_data["token_number"] == "T-111"
    assert wa_data["booking"]["source"] == "WhatsApp"
    assert wa_data["estimated_wait_minutes"] > 0

    # Valid AI_Call webhook booking using Bearer token
    ok_ai = client.post(
        "/api/webhooks/external-booking",
        json={
            "name": "Suresh Menon",
            "phone": "9845099887",
            "service_id": svc_id,
            "date": today,
            "time_slot": "05:20 PM",
            "source": "AI_Call",
        },
        headers={"Authorization": "Bearer sq_live_webhook_2026_demo"},
    )
    assert ok_ai.status_code == 201
    ai_data = ok_ai.json()
    assert ai_data["token_number"] == "T-112"
    assert ai_data["booking"]["source"] == "AI_Call"


def test_business_preset_switcher(client: TestClient):
    headers = get_admin_headers(client)

    # Switch to Coaching
    sw_coach = client.post(
        "/api/admin/settings/preset",
        json={"business_type": "coaching"},
        headers=headers,
    )
    assert sw_coach.status_code == 200
    assert sw_coach.json()["settings"]["specialist_label"] == "Faculty"
    assert sw_coach.json()["settings"]["fee_label"] == "Session Fee"

    # Public services should now reflect Coaching
    pub_services = client.get("/api/public/services").json()
    assert any("Physics" in s["name"] for s in pub_services)

    # Switch to Salon
    sw_salon = client.post(
        "/api/admin/settings/preset",
        json={"business_type": "salon"},
        headers=headers,
    )
    assert sw_salon.status_code == 200
    assert sw_salon.json()["settings"]["specialist_label"] == "Stylist"

    # Restore Clinic preset
    sw_clinic = client.post(
        "/api/admin/settings/preset",
        json={"business_type": "clinic"},
        headers=headers,
    )
    assert sw_clinic.status_code == 200
    assert sw_clinic.json()["settings"]["specialist_label"] == "Doctor"


def test_quick_walkin_booking_and_phone_call(client: TestClient):
    headers = get_admin_headers(client)
    services = client.get("/api/public/services").json()
    svc_id = services[1]["id"]

    res = client.post(
        "/api/admin/quick-booking",
        json={
            "customer_name": "Sunita Hegde",
            "phone": "9988776655",
            "service_id": svc_id,
            "time_slot": "Walk-in Immediate",
            "source": "Walk-in",
        },
        headers=headers,
    )
    assert res.status_code == 201
    data = res.json()
    assert data["token_number"] == "T-113"
    assert data["source"] == "Walk-in"
    assert data["status"] == "Waiting"


def test_service_edit_pause_and_delete_preserves_analytics(client: TestClient):
    headers = get_admin_headers(client)

    # Create a brand new service
    created = client.post(
        "/api/admin/services",
        json={
            "name": "Laser Whitening Session",
            "specialist_name": "Dr. Kavya Iyer",
            "room_name": "Suite 5",
            "fee": 2200,
            "duration_minutes": 40,
            "description": "In-clinic whitening treatment",
        },
        headers=headers,
    )
    assert created.status_code == 201
    svc_id = created.json()["id"]

    # Edit service via PUT
    edited = client.put(
        f"/api/admin/services/{svc_id}",
        json={
            "name": "Advanced Laser Whitening",
            "specialist_name": "Dr. Kavya Iyer",
            "room_name": "Suite 6",
            "fee": 2500,
            "duration_minutes": 45,
            "description": "Updated laser whitening package",
        },
        headers=headers,
    )
    assert edited.status_code == 200
    assert edited.json()["name"] == "Advanced Laser Whitening"
    assert edited.json()["fee"] == 2500
    assert edited.json()["duration_minutes"] == 45

    # Pause service -> hidden from public services, visible in admin settings
    paused = client.put(
        f"/api/admin/services/{svc_id}",
        json={"is_active": False},
        headers=headers,
    )
    assert paused.status_code == 200
    assert paused.json()["is_active"] is False

    pub_ids = [s["id"] for s in client.get("/api/public/services").json()]
    assert svc_id not in pub_ids

    admin_svcs = client.get("/api/admin/settings", headers=headers).json()["services"]
    assert any(s["id"] == svc_id and s["is_active"] is False for s in admin_svcs)

    # Resume service -> visible again publicly
    resumed = client.put(
        f"/api/admin/services/{svc_id}",
        json={"is_active": True},
        headers=headers,
    )
    assert resumed.status_code == 200
    pub_ids_after = [s["id"] for s in client.get("/api/public/services").json()]
    assert svc_id in pub_ids_after

    # Delete a service that already has historical bookings (service[0] from clinic)
    analytics_before = client.get("/api/admin/analytics", headers=headers).json()
    clinic_svc0 = client.get("/api/public/services").json()[0]
    del_used = client.delete(
        f"/api/admin/services/{clinic_svc0['id']}", headers=headers
    )
    assert del_used.status_code == 200

    # Deleted service disappears from admin & public lists, but analytics totals remain intact
    pub_ids_post_del = [s["id"] for s in client.get("/api/public/services").json()]
    assert clinic_svc0["id"] not in pub_ids_post_del
    admin_ids_post_del = [
        s["id"]
        for s in client.get("/api/admin/settings", headers=headers).json()["services"]
    ]
    assert clinic_svc0["id"] not in admin_ids_post_del

    analytics_after = client.get("/api/admin/analytics", headers=headers).json()
    assert (
        analytics_after["total_14_days_bookings"]
        == analytics_before["total_14_days_bookings"]
    )
    assert (
        analytics_after["total_14_days_revenue"]
        == analytics_before["total_14_days_revenue"]
    )

    # Delete unused service created earlier
    del_unused = client.delete(f"/api/admin/services/{svc_id}", headers=headers)
    assert del_unused.status_code == 200
    assert client.delete(f"/api/admin/services/{svc_id}", headers=headers).status_code == 404


def test_custom_preset_branding_labels_and_color(client: TestClient):
    headers = get_admin_headers(client)

    sw_custom = client.post(
        "/api/admin/settings/preset",
        json={"business_type": "custom"},
        headers=headers,
    )
    assert sw_custom.status_code == 200
    assert sw_custom.json()["settings"]["business_type"] == "custom"

    updated = client.put(
        "/api/admin/settings",
        json={
            "business_name": "IronPeak Fitness Studio",
            "business_type_label": "Fitness Gym",
            "tagline": "Personal Training & Strength Assessment",
            "specialist_label": "Trainer",
            "fee_label": "Session Price",
            "primary_color": "#059669",
            "timings_display": "06:00 AM - 10:00 PM",
            "slot_capacity": 2,
        },
        headers=headers,
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["business_name"] == "IronPeak Fitness Studio"
    assert body["business_type_label"] == "Fitness Gym"
    assert body["specialist_label"] == "Trainer"
    assert body["fee_label"] == "Session Price"
    assert body["primary_color"] == "#059669"
    assert body["open_time"] == "06:00"
    assert body["close_time"] == "22:00"

    pub = client.get("/api/public/business").json()["business"]
    assert pub["business_name"] == "IronPeak Fitness Studio"
    assert pub["primary_color"] == "#059669"
    assert pub["specialist_label"] == "Trainer"

    # Restore Clinic preset
    client.post(
        "/api/admin/settings/preset",
        json={"business_type": "clinic"},
        headers=headers,
    )


def test_queue_desk_date_filtering(client: TestClient):
    headers = get_admin_headers(client)
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    today = date.today().isoformat()
    svc_id = client.get("/api/public/services").json()[0]["id"]

    created = client.post(
        "/api/bookings",
        json={
            "customer_name": "Tomorrow Patient",
            "phone": "9800011223",
            "service_id": svc_id,
            "booking_date": tomorrow,
            "time_slot": "10:00 AM",
            "source": "Website",
        },
    )
    assert created.status_code == 201
    assert created.json()["token_number"] == "T-101"

    tomorrow_queue = client.get(
        f"/api/admin/queue?date={tomorrow}", headers=headers
    ).json()
    assert len(tomorrow_queue) == 1
    assert tomorrow_queue[0]["customer_name"] == "Tomorrow Patient"

    today_queue = client.get(
        f"/api/admin/queue?date={today}", headers=headers
    ).json()
    assert all(b["customer_name"] != "Tomorrow Patient" for b in today_queue)


