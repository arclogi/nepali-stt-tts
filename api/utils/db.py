import psycopg2
import psycopg2.pool
import psycopg2.extras
import os
from api.utils.config import settings
from contextlib import contextmanager
from typing import Optional

# Connection pool configuration
POOL_SIZE = int(os.environ.get("DB_POOL_SIZE", "10"))

class PostgresConnectionWrapper:
    """
    Wraps psycopg2 connection to mimic any behavior.
    Specifically, implements conn.execute(query, params) which returns a cursor.
    """
    def __init__(self, conn):
        self._conn = conn

    def execute(self, query, params=None):
        cur = self._conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
        cur.execute(query, params)
        return cur
        
    def executemany(self, query, params_seq):
        cur = self._conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
        cur.executemany(query, params_seq)
        return cur

    def commit(self):
        self._conn.commit()

    def rollback(self):
        self._conn.rollback()

    def close(self):
        self._conn.close()

    def __getattr__(self, name):
        return getattr(self._conn, name)


class PostgresConnectionPool:
    """
    Connection pool for PostgreSQL with thread-safe access.
    """
    def __init__(self, db_url: str, minconn: int = 1, maxconn: int = POOL_SIZE):
        self.db_url = db_url
        self.minconn = minconn
        self.maxconn = maxconn
        self._pool = None
        self._initialized = False

    def _initialize_pool(self):
        if not self._initialized:
            self._pool = psycopg2.pool.ThreadedConnectionPool(
                self.minconn,
                self.maxconn,
                self.db_url,
                cursor_factory=psycopg2.extras.RealDictCursor
            )
            self._initialized = True

    def get_connection(self):
        if not self._initialized:
            self._initialize_pool()
        conn = self._pool.getconn()
        return PostgresConnectionWrapper(conn)

    def return_connection(self, wrapped_conn):
        if self._initialized and self._pool:
            self._pool.putconn(wrapped_conn._conn)

    def close_all(self):
        if self._initialized and self._pool:
            self._pool.closeall()
            self._initialized = False


# Global connection pool instance
_db_pool: Optional[PostgresConnectionPool] = None
_pool_pid: Optional[int] = None

def get_db_pool() -> PostgresConnectionPool:
    """Get or create the global connection pool."""
    global _db_pool, _pool_pid
    current_pid = os.getpid()
    if _db_pool is None or _pool_pid != current_pid:
        _db_pool = PostgresConnectionPool(settings.DATABASE_URL)
        _pool_pid = current_pid
    return _db_pool


@contextmanager
def get_db_connection():
    """
    Context manager for database connections with automatic pooling.
    Yields a wrapper that behaves like sqlite3 (with .execute returning a cursor).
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
        # SQLite operates with autocommit on some statements, but here we enforce pending rollback
        # if the caller forgot to commit, to avoid leaking transactions in the pool.
        try:
            conn.rollback()
        except:
            pass
        pool.return_connection(conn)


# Legacy function for backward compatibility
def get_db_connection_legacy():
    conn = psycopg2.connect(settings.DATABASE_URL, cursor_factory=psycopg2.extras.RealDictCursor)
    return PostgresConnectionWrapper(conn)
