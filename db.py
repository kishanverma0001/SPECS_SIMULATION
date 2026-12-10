"""Optional PostgreSQL analytics logging (stores geometric metrics and uploaded photos)."""

import json
import logging
import os
from typing import Any

import psycopg2

logger = logging.getLogger(__name__)
DATABASE_URL = os.environ.get("DATABASE_URL", "").strip()


def is_db_configured() -> bool:
    """Return True if DATABASE_URL is set."""
    return bool(DATABASE_URL)


def _get_connection():
    return psycopg2.connect(DATABASE_URL)


def init_db() -> None:
    """Create the analysis_logs table if DATABASE_URL is configured."""
    if not is_db_configured():
        return
    try:
        with _get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    CREATE TABLE IF NOT EXISTS analysis_logs (
                        id SERIAL PRIMARY KEY,
                        face_shape VARCHAR(32) NOT NULL,
                        match_score INTEGER NOT NULL,
                        alternative_shape VARCHAR(32) NOT NULL,
                        face_length_width_ratio REAL NOT NULL,
                        jaw_cheekbone_ratio REAL NOT NULL,
                        forehead_cheekbone_ratio REAL NOT NULL,
                        recommended_frames JSONB NOT NULL,
                        photo BYTEA,
                        photo_content_type VARCHAR(64),
                        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    """
                )
                cur.execute(
                    """
                    ALTER TABLE analysis_logs
                    ADD COLUMN IF NOT EXISTS photo BYTEA,
                    ADD COLUMN IF NOT EXISTS photo_content_type VARCHAR(64);
                    """
                )
            conn.commit()
    except Exception as exc:
        # Keep app operational even if external DB is temporarily unreachable
        logger.exception("Failed to initialize database: %s", exc)


def log_analysis(
    classification: dict[str, Any],
    measurements: dict[str, float],
    recommendations: list[dict[str, Any]],
    photo_bytes: bytes | None = None,
    photo_content_type: str | None = None,
) -> None:
    """Log face-shape metrics and optional uploaded photo bytes to PostgreSQL."""
    if not is_db_configured():
        return
    try:
        frame_names = [rec["name"] for rec in recommendations]
        with _get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO analysis_logs (
                        face_shape,
                        match_score,
                        alternative_shape,
                        face_length_width_ratio,
                        jaw_cheekbone_ratio,
                        forehead_cheekbone_ratio,
                        recommended_frames,
                        photo,
                        photo_content_type
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s);
                    """,
                    (
                        classification["face_shape"],
                        int(classification["match_score"]),
                        classification["alternative_shape"],
                        float(measurements["face_length_width_ratio"]),
                        float(measurements["jaw_cheekbone_ratio"]),
                        float(measurements["forehead_cheekbone_ratio"]),
                        json.dumps(frame_names),
                        psycopg2.Binary(photo_bytes) if photo_bytes is not None else None,
                        photo_content_type,
                    ),
                )
            conn.commit()
    except Exception as exc:
        logger.exception("Failed to log analysis to database: %s", exc)


def get_photo(log_id: int) -> tuple[bytes, str] | None:
    """Fetch stored photo bytes and content type for a given analysis_logs id."""
    if not is_db_configured():
        return None
    try:
        with _get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT photo, photo_content_type FROM analysis_logs WHERE id = %s;",
                    (log_id,),
                )
                row = cur.fetchone()
                if not row or row[0] is None:
                    return None
                return bytes(row[0]), row[1] or "image/jpeg"
    except Exception as exc:
        logger.exception("Failed to fetch photo from database: %s", exc)
        return None
