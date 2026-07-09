"""
Redis Client with Retry Logic and Connection Pooling

Provides a resilient Redis connection that automatically retries failed operations
and maintains a connection pool for optimal performance.
"""
import redis
import os
import logging
from typing import Optional, Any
from functools import wraps

logger = logging.getLogger(__name__)


class RedisClientWithRetry:
    """
    Redis client wrapper with automatic retry logic and connection pooling.
    """
    
    MAX_RETRIES = 3
    RETRY_DELAY = 0.5  # seconds
    
    def __init__(self, redis_url: Optional[str] = None):
        from api.utils.config import settings
        self.redis_url = redis_url or settings.REDIS_URL
        self._pool: Optional[redis.ConnectionPool] = None
        self._client: Optional[redis.Redis] = None
    
    @property
    def pool(self) -> redis.ConnectionPool:
        """Lazy initialization of connection pool."""
        if self._pool is None:
            self._pool = redis.ConnectionPool.from_url(
                self.redis_url,
                max_connections=20,
                socket_connect_timeout=5.0,
                socket_timeout=5.0,
                retry_on_timeout=True,
                health_check_interval=30,
            )
        return self._pool
    
    @property
    def client(self) -> redis.Redis:
        """Get Redis client with connection pool."""
        if self._client is None:
            self._client = redis.Redis(
                connection_pool=self.pool,
                decode_responses=False,  # Keep binary for compatibility
            )
        return self._client
    
    def _execute_with_retry(self, operation: str, func: callable, *args, **kwargs) -> Any:
        """
        Execute Redis operation with automatic retry on failure.
        
        Args:
            operation: Name of operation for logging
            func: Redis method to call
            *args, **kwargs: Arguments to pass to func
            
        Returns:
            Result of the Redis operation
        """
        last_error = None
        
        for attempt in range(self.MAX_RETRIES):
            try:
                return func(*args, **kwargs)
            except redis.ConnectionError as e:
                last_error = e
                logger.warning(f"Redis {operation} failed (attempt {attempt + 1}/{self.MAX_RETRIES}): {e}")
                if attempt < self.MAX_RETRIES - 1:
                    import time
                    time.sleep(self.RETRY_DELAY * (attempt + 1))  # Exponential backoff
                # Invalidate client to force reconnection
                self._client = None
            except redis.TimeoutError as e:
                last_error = e
                logger.warning(f"Redis {operation} timeout (attempt {attempt + 1}/{self.MAX_RETRIES}): {e}")
                if attempt < self.MAX_RETRIES - 1:
                    import time
                    time.sleep(self.RETRY_DELAY * (attempt + 1))
                self._client = None
            except Exception as e:
                # Non-retryable errors
                logger.error(f"Redis {operation} error (non-retryable): {e}")
                raise
        
        # All retries exhausted
        logger.error(f"Redis {operation} failed after {self.MAX_RETRIES} attempts")
        if last_error:
            raise last_error
        raise redis.RedisError(f"Redis {operation} failed after {self.MAX_RETRIES} retries")
    
    def get(self, key: str, default: Any = None) -> Any:
        """Get value from Redis with retry."""
        try:
            result = self._execute_with_retry("GET", self.client.get, key)
            return result if result is not None else default
        except Exception as e:
            logger.error(f"Redis GET failed for key '{key}': {e}")
            return default
    
    def set(self, key: str, value: Any, ex: Optional[int] = None) -> bool:
        """Set value in Redis with retry."""
        try:
            return self._execute_with_retry("SET", self.client.set, key, value, ex=ex)
        except Exception as e:
            logger.error(f"Redis SET failed for key '{key}': {e}")
            return False
    
    def incr(self, key: str) -> Optional[int]:
        """Increment value in Redis with retry."""
        try:
            return self._execute_with_retry("INCR", self.client.incr, key)
        except Exception as e:
            logger.error(f"Redis INCR failed for key '{key}': {e}")
            return None
    
    def expire(self, key: str, seconds: int) -> bool:
        """Set expiration on key with retry."""
        try:
            return self._execute_with_retry("EXPIRE", self.client.expire, key, seconds)
        except Exception as e:
            logger.error(f"Redis EXPIRE failed for key '{key}': {e}")
            return False
    
    def llen(self, key: str) -> int:
        """Get list length with retry."""
        try:
            return self._execute_with_retry("LLEN", self.client.llen, key)
        except Exception as e:
            logger.error(f"Redis LLEN failed for key '{key}': {e}")
            return 0
    
    def lrange(self, key: str, start: int, end: int) -> list:
        """Get list range with retry."""
        try:
            return self._execute_with_retry("LRANGE", self.client.lrange, key, start, end)
        except Exception as e:
            logger.error(f"Redis LRANGE failed for key '{key}': {e}")
            return []
    
    def rpush(self, key: str, *values: Any) -> Optional[int]:
        """Push to list with retry."""
        try:
            return self._execute_with_retry("RPUSH", self.client.rpush, key, *values)
        except Exception as e:
            logger.error(f"Redis RPUSH failed for key '{key}': {e}")
            return None
    
    def ping(self) -> bool:
        """Ping Redis server with retry."""
        try:
            return self._execute_with_retry("PING", self.client.ping)
        except Exception as e:
            logger.error(f"Redis PING failed: {e}")
            return False

    def delete(self, *keys: str) -> int:
        """Delete one or more keys with retry. Returns number of keys removed."""
        try:
            return self._execute_with_retry("DEL", self.client.delete, *keys) or 0
        except Exception as e:
            logger.error(f"Redis DEL failed for keys {keys}: {e}")
            return 0
    
    def close(self):
        """Close Redis connections."""
        if self._client:
            self._client.close()
            self._client = None
        if self._pool:
            self._pool.disconnect()
            self._pool = None


# Global instance with lazy initialization
_redis_client: Optional[RedisClientWithRetry] = None


def get_redis_client() -> RedisClientWithRetry:
    """Get or create the global Redis client instance."""
    global _redis_client
    if _redis_client is None:
        _redis_client = RedisClientWithRetry()
    return _redis_client
