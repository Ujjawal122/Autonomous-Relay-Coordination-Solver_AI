import pytest
from app.models.network import RelayConfig, RadialNetworkInput
from app.agent.coordinator import get_groq_client

def test_get_groq_client_presence(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test_key_123")
    client = get_groq_client()
    assert client is not None

def test_get_groq_client_missing(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.delenv("API_KEY", raising=False)
    with pytest.raises(ValueError, match="GROQ_API_KEY is not set"):
        get_groq_client()
