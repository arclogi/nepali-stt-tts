import logging
import sqlite3
from api.utils.config import settings

class DatabaseHandler(logging.Handler):
    def __init__(self, db_path):
        super().__init__()
        self.db_path = db_path
        self._ensure_table()

    def _ensure_table(self):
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
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            metadata = str(getattr(record, 'extra_info', ''))
            cursor.execute(
                "INSERT INTO system_logs (level, module, message, metadata) VALUES (?, ?, ?, ?)",
                (record.levelname, record.module, self.format(record), metadata)
            )
            conn.commit()
            conn.close()
        except Exception:
            self.handleError(record)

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
