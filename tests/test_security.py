"""
Security Tests

Tests for authentication, authorization, and security features.
"""
import pytest
import sys
import os

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from api.utils.security import LaboratorySecurity


class TestPasswordHashing:
    """Test password hashing functionality."""
    
    def test_hash_password_returns_valid_format(self):
        """Password hash should be in salt:key format."""
        password = "TestPassword123!"
        hashed = LaboratorySecurity.hash_password(password)
        
        assert ":" in hashed
        parts = hashed.split(":")
        assert len(parts) == 2
        assert len(parts[0]) > 0  # Salt
        assert len(parts[1]) > 0  # Key
    
    def test_hash_password_different_salts(self):
        """Same password should produce different hashes with different salts."""
        password = "TestPassword123!"
        hash1 = LaboratorySecurity.hash_password(password)
        hash2 = LaboratorySecurity.hash_password(password)
        
        assert hash1 != hash2  # Different salts
    
    def test_verify_password_correct(self):
        """Correct password should verify successfully."""
        password = "TestPassword123!"
        hashed = LaboratorySecurity.hash_password(password)
        
        assert LaboratorySecurity.verify_password(password, hashed) is True
    
    def test_verify_password_incorrect(self):
        """Incorrect password should fail verification."""
        password = "TestPassword123!"
        wrong_password = "WrongPassword456!"
        hashed = LaboratorySecurity.hash_password(password)
        
        assert LaboratorySecurity.verify_password(wrong_password, hashed) is False
    
    def test_verify_password_malformed_hash(self):
        """Malformed hash should fail gracefully."""
        password = "TestPassword123!"
        malformed_hash = "not:a:valid:hash:format"
        
        assert LaboratorySecurity.verify_password(password, malformed_hash) is False
    
    def test_verify_password_legacy_sha256(self):
        """Legacy SHA256 hashes should still work for migration."""
        import hashlib
        password = "legacy_password"
        legacy_hash = hashlib.sha256(password.encode()).hexdigest()
        
        # This should work for backward compatibility
        assert LaboratorySecurity.verify_password(password, legacy_hash) is True
        assert LaboratorySecurity.verify_password("wrong", legacy_hash) is False


class TestPasswordValidation:
    """Test password complexity requirements."""
    
    def test_password_too_short(self):
        """Password under 8 characters should fail."""
        from api.routers.auth import validate_password
        
        is_valid, message = validate_password("Short1!")
        assert is_valid is False
        assert "at least 8 characters" in message
    
    def test_password_missing_uppercase(self):
        """Password without uppercase should fail."""
        from api.routers.auth import validate_password
        
        is_valid, message = validate_password("lowercase123!")
        assert is_valid is False
        assert "uppercase" in message
    
    def test_password_missing_lowercase(self):
        """Password without lowercase should fail."""
        from api.routers.auth import validate_password
        
        is_valid, message = validate_password("UPPERCASE123!")
        assert is_valid is False
        assert "lowercase" in message
    
    def test_password_missing_digit(self):
        """Password without digit should fail."""
        from api.routers.auth import validate_password
        
        is_valid, message = validate_password("NoDigitsHere!")
        assert is_valid is False
        assert "number" in message
    
    def test_password_missing_special(self):
        """Password without special character should fail."""
        from api.routers.auth import validate_password
        
        is_valid, message = validate_password("NoSpecial123")
        assert is_valid is False
        assert "special character" in message
    
    def test_password_valid(self):
        """Valid password should pass all requirements."""
        from api.routers.auth import validate_password
        
        is_valid, message = validate_password("ValidPassword123!")
        assert is_valid is True
        assert message == ""
