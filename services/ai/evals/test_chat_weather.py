import json

import httpx
import pytest

from app.tools.weather import get_current_weather


@pytest.mark.anyio
async def test_weather_uses_provider_results(monkeypatch):
    def handle(request: httpx.Request) -> httpx.Response:
        if request.url.host == "geocoding-api.open-meteo.com":
            return httpx.Response(200, json={"results": [{"name": "Pune", "country": "India", "latitude": 18.52, "longitude": 73.86}]})
        return httpx.Response(200, json={"current": {"time": "2026-12-12T12:00", "temperature_2m": 24.5, "weather_code": 0}, "current_units": {"temperature_2m": "°C"}, "timezone": "Asia/Kolkata"})

    real_client = httpx.AsyncClient
    monkeypatch.setattr("app.tools.weather.httpx.AsyncClient", lambda **kwargs: real_client(transport=httpx.MockTransport(handle), **kwargs))
    result = json.loads(await get_current_weather.coroutine(location="Pune, India"))
    assert result["location"]["name"] == "Pune"
    assert result["current"]["temperature_2m"] == 24.5
    assert result["source"] == "Open-Meteo"


@pytest.mark.anyio
async def test_weather_asks_user_to_disambiguate(monkeypatch):
    def handle(request: httpx.Request) -> httpx.Response:
        assert request.url.host == "geocoding-api.open-meteo.com"
        return httpx.Response(200, json={"results": [
            {"name": "Paris", "country": "France", "admin1": "Île-de-France"},
            {"name": "Paris", "country": "United States", "admin1": "Texas"},
        ]})
    real_client = httpx.AsyncClient
    monkeypatch.setattr("app.tools.weather.httpx.AsyncClient", lambda **kwargs: real_client(transport=httpx.MockTransport(handle), **kwargs))
    result = json.loads(await get_current_weather.coroutine(location="Paris"))
    assert len(result["clarification_required"]) == 2
