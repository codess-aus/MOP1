"""Deterministic regression tests for pricing discount behavior."""

from datetime import datetime
from decimal import Decimal
from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from pricing.discount import calculate_discount, PROMO_CODES


def test_negative_subtotal_raises_value_error():
    with pytest.raises(ValueError, match="Subtotal cannot be negative"):
        calculate_discount(
            subtotal_cents=-1,
            customer_tier="bronze",
            order_date=datetime(2024, 1, 1),
        )


def test_unrecognized_tier_raises_value_error():
    with pytest.raises(ValueError, match="Unrecognised tier"):
        calculate_discount(
            subtotal_cents=1000,
            customer_tier="diamond",
            order_date=datetime(2024, 1, 1),
        )


def test_promo_code_is_normalized_before_lookup():
    result = calculate_discount(
        subtotal_cents=10000,
        customer_tier="silver",
        promo_code=" save10 ",
        order_date=datetime(2024, 1, 1),
    )

    assert result["final_price_cents"] == 8000
    assert result["total_discount_cents"] == 2000


def test_weekend_surcharge_reduces_total_discount():
    result = calculate_discount(
        subtotal_cents=10000,
        customer_tier="bronze",
        order_date=datetime(2024, 1, 6),
    )

    assert result["final_price_cents"] == 9700
    assert result["total_discount_cents"] == 300


def test_flat_discount_honors_minimum_price_floor():
    result = calculate_discount(
        subtotal_cents=500,
        customer_tier="bronze",
        promo_code="FLAT20",
        order_date=datetime(2024, 1, 1),
    )

    assert result["final_price_cents"] == 100
    assert result["total_discount_cents"] == 400


def test_percentage_discount_rounds_half_up_to_cents():
    result = calculate_discount(
        subtotal_cents=333,
        customer_tier="silver",
        order_date=datetime(2024, 1, 1),
    )

    assert result["final_price_cents"] == 300
    assert result["total_discount_cents"] == 33


def test_total_percentage_discount_is_capped_at_40_percent(monkeypatch):
    monkeypatch.setitem(
        PROMO_CODES,
        "MEGA50",
        {"type": "percentage", "value": Decimal("0.50")},
    )

    result = calculate_discount(
        subtotal_cents=10000,
        customer_tier="platinum",
        promo_code="MEGA50",
        order_date=datetime(2024, 1, 1),
    )

    assert result["final_price_cents"] == 6000
    assert result["total_discount_cents"] == 4000
    assert any(entry["type"] == "cap" for entry in result["breakdown"])
