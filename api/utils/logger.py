import logging
import sqlite3
import threading
from api.utils.config import settings

class DatabaseHandler(logging.Handler):
    """Persists log records to ``system_logs``.

    ``emit()`` writes through the PID-keyed, WAL-configured connection pool
    (``api.utils.db.get_db_connection``) rather than a raw per-record
    ``sqlite3.connect`` (audit H11). The old pattern opened an unconfigured
    connection on every emit — and ``arclogi.access`` emits once per request
    across both uvicorn and forked Celery workers — bypassing the pool's
    fork-safety and WAL/busy_timeout settings, which is exactly what produces
    "database disk image is malformed" after a fork. A thread-local reentrancy
    guard stops an infinite loop should the DB layer ever log during a write.
    """
    _guard = threading.local()

    def __init__(self, db_path):
        super().__init__()
        self.db_path = db_path
        self._ensure_table()

    def _ensure_table(self):
        # One-shot, at import time (pre-fork) and closed immediately, so a raw
        # connection is safe here. The pool is used for the per-request emits.
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS system_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                level TEXT,
                module TEXT,
                message TEXT,
                metadata TEXT
            )
        ''')
        conn.commit()
        conn.close()

    def emit(self, record):
        # Guard against reentrancy: if writing a log record itself triggers a
        # log that routes back here, bail rather than recurse.
        if getattr(self._guard, "active", False):
            return
        self._guard.active = True
        try:
            from api.utils.db import get_db_connection
            metadata = str(getattr(record, 'extra_info', ''))
            with get_db_connection() as conn:
                conn.execute(
                    "INSERT INTO system_logs (level, module, message, metadata) VALUES (?, ?, ?, ?)",
                    (record.levelname, record.module, self.format(record), metadata)
                )
                conn.commit()
        except Exception:
            self.handleError(record)
        finally:
            self._guard.active = False

# Initialize Primary Loggers
db_handler = DatabaseHandler(settings.DATABASE_PATH)
db_handler.setFormatter(logging.Formatter('%(message)s'))

# Access Logger (API Traffic)
access_logger = logging.getLogger("arclogi.access")
access_logger.setLevel(logging.INFO)
access_logger.addHandler(db_handler)

# Session Logger (Auth/Login events)
session_logger = logging.getLogger("arclogi.session")
session_logger.setLevel(logging.INFO)
session_logger.addHandler(db_handler)

# Neural Logger (Inference metrics)
neural_logger = logging.getLogger("arclogi.neural")
neural_logger.setLevel(logging.INFO)
neural_logger.addHandler(db_handler)

def log_event(module: str, message: str, level: str = "INFO", metadata: dict = None):
    target_logger = logging.getLogger(f"arclogi.{module}")
    if not target_logger.handlers:
        target_logger.addHandler(db_handler)
    
    extra = {"extra_info": str(metadata)} if metadata else {}
    target_logger.log(getattr(logging, level), message, extra=extra)
