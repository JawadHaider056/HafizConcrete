import re
from datetime import date
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

PHONE_RE = re.compile(r"^\+?\d{7,15}$")


def normalize_phone(v: str) -> str:
    cleaned = re.sub(r"[\s\-().]", "", v or "")
    if not PHONE_RE.match(cleaned):
        raise ValueError("Enter a valid phone number (7-15 digits, optional leading +).")
    return cleaned


def _strip(v):
    return v.strip() if isinstance(v, str) else v


class Strict(BaseModel):
    model_config = {"str_strip_whitespace": True, "extra": "forbid"}


# ---------- public ----------
class PublicOrderItemIn(Strict):
    category: Literal["slab", "girder"]
    product_id: Optional[int] = Field(default=None, gt=0)
    size: str = Field(min_length=1, max_length=150)
    quantity: int = Field(gt=0, le=100000)


class PublicOrderIn(Strict):
    customer_name: str = Field(min_length=2, max_length=120)
    phone: str
    whatsapp: Optional[str] = None
    category: Optional[Literal["slab", "girder"]] = None
    product_id: Optional[int] = Field(default=None, gt=0)
    size: Optional[str] = Field(default=None, max_length=150)
    quantity: Optional[int] = Field(default=None, gt=0, le=100000)
    items: list[PublicOrderItemIn] = Field(min_length=1)
    delivery_address: str = Field(min_length=5, max_length=500)
    notes: Optional[str] = Field(default=None, max_length=1000)
    website: Optional[str] = Field(default=None, max_length=200)  # honeypot: must stay empty

    @field_validator("phone")
    @classmethod
    def _p(cls, v): return normalize_phone(v)

    @field_validator("whatsapp")
    @classmethod
    def _w(cls, v): return normalize_phone(v) if v else None


class TrackIn(Strict):
    ref: str = Field(min_length=6, max_length=24)
    phone: str

    @field_validator("phone")
    @classmethod
    def _p(cls, v): return normalize_phone(v)


class InquiryIn(Strict):
    name: str = Field(min_length=2, max_length=120)
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    message: str = Field(min_length=5, max_length=2000)
    website: Optional[str] = Field(default=None, max_length=200)  # honeypot

    @field_validator("phone")
    @classmethod
    def _p(cls, v): return normalize_phone(v) if v else None


# ---------- auth ----------
class LoginIn(Strict):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=256)
    remember: bool = False


class RecoverIn(Strict):
    username: str = Field(min_length=1, max_length=64)
    recovery_key: str = Field(min_length=1, max_length=256)
    new_password: str = Field(min_length=10, max_length=256)


class CredentialsIn(Strict):
    current_password: str = Field(min_length=1, max_length=256)
    new_username: Optional[str] = Field(default=None, min_length=3, max_length=64, pattern=r"^[A-Za-z0-9_.-]+$")
    new_password: Optional[str] = Field(default=None, min_length=10, max_length=256)


# ---------- inventory ----------
class StockChangeIn(Strict):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=1000000)
    notes: Optional[str] = Field(default=None, max_length=500)


class StockRemoveIn(StockChangeIn):
    reason: str = Field(min_length=3, max_length=500)


class ProductUpdateIn(Strict):
    unit_price: Optional[float] = Field(default=None, ge=0, le=1e10)
    clear_price: bool = False
    low_threshold: Optional[int] = Field(default=None, ge=0, le=1000000)
    critical_threshold: Optional[int] = Field(default=None, ge=0, le=1000000)


# ---------- orders ----------
ORDER_STATUSES = ["Pending", "Confirmed", "In Production", "Ready for Delivery", "Delivered", "Cancelled"]


class AdminOrderIn(Strict):
    customer_name: str = Field(min_length=2, max_length=120)
    phone: str
    whatsapp: Optional[str] = None
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=100000)
    delivery_address: Optional[str] = Field(default=None, max_length=500)
    notes: Optional[str] = Field(default=None, max_length=1000)
    confirm_now: bool = False

    @field_validator("phone")
    @classmethod
    def _p(cls, v): return normalize_phone(v)

    @field_validator("whatsapp")
    @classmethod
    def _w(cls, v): return normalize_phone(v) if v else None


class StatusChangeIn(Strict):
    status: Literal["Pending", "Confirmed", "In Production", "Ready for Delivery", "Delivered", "Cancelled"]
    remark: Optional[str] = Field(default=None, max_length=500)
    reason: Optional[str] = Field(default=None, max_length=500)  # required when cancelling


class OrderEditIn(Strict):
    admin_remarks: Optional[str] = Field(default=None, max_length=1000)
    delivery_address: Optional[str] = Field(default=None, max_length=500)
    unit_price: Optional[float] = Field(default=None, ge=0, le=1e10)


# ---------- customers / finance ----------
class CustomerUpdateIn(Strict):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    whatsapp: Optional[str] = None
    address: Optional[str] = Field(default=None, max_length=500)
    notes: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("whatsapp")
    @classmethod
    def _w(cls, v): return normalize_phone(v) if v else None


class PaymentIn(Strict):
    customer_id: int = Field(gt=0)
    order_id: Optional[int] = Field(default=None, gt=0)
    amount: float = Field(gt=0, le=1e10)
    method: Literal["Cash", "Bank Transfer", "Cheque", "Online", "Other"] = "Cash"
    paid_on: Optional[date] = None
    notes: Optional[str] = Field(default=None, max_length=500)


class VoidIn(Strict):
    reason: str = Field(min_length=3, max_length=500)


class SettingsIn(Strict):
    factory_phone: Optional[str] = Field(default=None, max_length=40)
    factory_address: Optional[str] = Field(default=None, max_length=300)
    whatsapp_number: Optional[str] = Field(default=None, max_length=40)
    contact_email: Optional[str] = Field(default=None, max_length=160)
    maps_embed_url: Optional[str] = Field(default=None, max_length=1000)
    low_stock_default: Optional[int] = Field(default=None, ge=0, le=1000000)
    critical_stock_default: Optional[int] = Field(default=None, ge=0, le=1000000)
    currency: Optional[str] = Field(default=None, max_length=8)
    fy_start_month: Optional[int] = Field(default=None, ge=1, le=12)

    @field_validator("maps_embed_url")
    @classmethod
    def _maps(cls, v):
        if v and not v.startswith("https://www.google.com/maps/embed"):
            raise ValueError("Use the Google Maps 'Embed a map' URL (starts with https://www.google.com/maps/embed).")
        return v