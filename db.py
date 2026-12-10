"""Optional PostgreSQL analytics logging (stores geometric metrics only, never photos)."""

import json
import os
from typing import Any

import psycopg2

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
                        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    """
                )
            conn.commit()
    except Exception:
        # Keep app operational even if external DB is temporarily unreachable
        pass


def log_analysis(
    classification: dict[str, Any],
    measurements: dict[str, float],
    recommendations: list[dict[str, Any]],
) -> None:
    """Log non-identifying face-shape and ratio metrics to PostgreSQL."""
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
                        recommended_frames
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s);
                    """,
                    (
                        classification["face_shape"],
                        int(classification["match_score"]),
                        classification["alternative_shape"],
                        float(measurements["face_length_width_ratio"]),
                        float(measurements["jaw_cheekbone_ratio"]),
                        float(measurements["forehead_cheekbone_ratio"]),
                        json.dumps(frame_names),
                    ),
                )
            conn.commit()
    except Exception:
        pass
