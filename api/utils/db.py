import sqlite3
import os
from api.utils.config import settings
from contextlib import contextmanager
from queue import Queue, Empty
from threading import Lock
from typing import Optional

# Connection pool configuration — configurable via env var for VM scaling
POOL_SIZE = int(os.environ.get("DB_POOL_SIZE", "10"))
POOL_TIMEOUT = 5.0  # seconds


class SQLiteConnectionPool:
    """
    Simple connection pool for SQLite with thread-safe access.
    Provides better performance under concurrent load.
    """
    
    def __init__(self, db_path: str, pool_size: int = POOL_SIZE):
        self.db_path = db_path
        self.pool_size = pool_size
        self._pool: Queue = Queue(maxsize=pool_size)
        self._lock = Lock()
        self._initialized = False
    
    def _create_connection(self) -> sqlite3.Connection:
        """Create a new database connection with optimized settings."""
        conn = sqlite3.connect(self.db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        # Enable Write-Ahead Logging for superior concurrency
        conn.execute("PRAGMA journal_mode=WAL;")
        # Set a busy timeout to wait for locks to clear (5000ms)
        conn.execute("PRAGMA busy_timeout = 5000;")
        # Enable foreign keys
        conn.execute("PRAGMA foreign_keys = ON;")
        return conn
    
    def _initialize_pool(self):
        """Initialize the connection pool."""
        if self._initialized:
            return
        
        with self._lock:
            if self._initialized:
                return
            
            for _ in range(self.pool_size):
                self._pool.put(self._create_connection())
            
            self._initialized = True
    
    def get_connection(self, timeout: float = POOL_TIMEOUT) -> sqlite3.Connection:
        """Get a connection from the pool."""
        if not self._initialized:
            self._initialize_pool()
        
        try:
            return self._pool.get(timeout=timeout)
        except Empty:
            # Pool exhausted, create a temporary connection
            return self._create_connection()
    
    def return_connection(self, conn: sqlite3.Connection):
        """Return a connection to the pool."""
        try:
            self._pool.put_nowait(conn)
        except:
            # Pool full, close the connection
            conn.close()
    
    def close_all(self):
        """Close all connections in the pool."""
        while not self._pool.empty():
            try:
                conn = self._pool.get_nowait()
                conn.close()
            except Empty:
                break


# Global connection pool instance
_db_pool: Optional[SQLiteConnectionPool] = None
_pool_pid: Optional[int] = None

def get_db_pool() -> SQLiteConnectionPool:
    """Get or create the global connection pool."""
    global _db_pool, _pool_pid
    current_pid = os.getpid()
    if _db_pool is None or _pool_pid != current_pid:
        _db_pool = SQLiteConnectionPool(settings.DATABASE_PATH)
        _pool_pid = current_pid
    return _db_pool


@contextmanager
def get_db_connection():
    """
    Context manager for database connections with automatic pooling.

    Usage:
        with get_db_connection() as conn:
            conn.execute("SELECT * FROM users")

    Audit fix: if the caller raises, we explicitly `rollback()` before
    returning the connection to the pool. Without this, a half-written
    transaction (e.g., INSERT followed by an unhandled exception before
    the explicit `conn.commit()`) would sit pending on the connection,
    and the NEXT pool consumer would inherit it — and either commit
    someone else's writes or hit a "cannot start a transaction within
    a transaction" error. Rolling back here keeps the pool's
    transaction state clean across reuse.
    """
    pool = get_db_pool()
    conn = pool.get_connection()
    try:
        yield conn
    except Exception:
        try:
            conn.rollback()
        except Exception:
            pass
        raise
    finally:
        pool.return_connection(conn)


# Legacy function for backward compatibility (deprecated)
def get_db_connection_legacy():
    """
    Legacy function - returns a new connection without pooling.
    DEPRECATED: Use get_db_connection() context manager instead.
    """
    conn = sqlite3.connect(settings.DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA busy_timeout = 5000;")
    return conn
