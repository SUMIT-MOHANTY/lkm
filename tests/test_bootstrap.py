import pytest
import os
import sys

def test_environment_ready():
    """Basic test to ensure pytest environment is correctly set up."""
    assert True, "Test environment should be operational"

def test_imports():
    """Test that core dependencies are importable."""
    try:
        import pytest
        import httpx
        from dotenv import load_dotenv
        load_dotenv(".env")
    except ImportError as e:
        pytest.fail(f"Missing dependencies: {e}")

