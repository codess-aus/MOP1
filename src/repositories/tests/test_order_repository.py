"""Regression tests for order repository query safety and behavior."""

import sqlite3
import tempfile
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from order_repository import order_repository


def _build_test_db():
    temp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
    db_path = temp.name
    temp.close()

    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    cursor.execute(
        """
        CREATE TABLE orders (
            id INTEGER PRIMARY KEY,
            customer_email TEXT NOT NULL,
            status TEXT NOT NULL
        )
        """
    )
    cursor.execute(
        """
        CREATE TABLE order_items (
            id INTEGER PRIMARY KEY,
            order_id INTEGER NOT NULL,
            sku TEXT,
            name TEXT,
            quantity INTEGER,
            price_in_cents INTEGER,
            FOREIGN KEY(order_id) REFERENCES orders(id)
        )
        """
    )

    cursor.executemany(
        "INSERT INTO orders (id, customer_email, status) VALUES (?, ?, ?)",
        [
            (1, "alice@meridian.co", "pending"),
            (2, "bob@external.test", "shipped"),
            (3, "carol@meridian.co", "processing"),
        ],
    )

    conn.commit()
    conn.close()

    return db_path


def test_search_orders_preserves_valid_substring_behavior():
    """Valid customer input should still return expected substring matches."""
    db_path = _build_test_db()
    repo = order_repository(db_path)

    results = repo.searchOrders("meridian.co")
    returned_ids = sorted(row[0] for row in results)

    assert returned_ids == [1, 3]


def test_search_orders_blocks_injection_payload_from_altering_results():
    """Injection-like input should be treated as plain text by a parameterized query."""
    db_path = _build_test_db()
    repo = order_repository(db_path)

    injection_payload = "' OR 1=1 --"
    results = repo.searchOrders(injection_payload)

    assert results == []
