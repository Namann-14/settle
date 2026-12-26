"""Current weather from Open-Meteo for locations explicitly requested by a user."""
from __future__ import annotations

import json

import httpx
from langchain_core.tools import tool

from app.core.config import settings


@tool
async def get_current_weather(location: str) -> str:
    """Get current weather for a named city or locality. Ask for the location if it is not provided.

    Location is sent to Open-Meteo's geocoding and weather APIs. If the result
    asks for clarification, ask the user to choose; do not invent a location.
    """
    query = location.strip()
    if len(query) < 2 or len(query) > 120:
        return json.dumps({"error": "Provide a location between 2 and 120 characters."})
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            customer = bool(settings.open_meteo_api_key)
            auth = {"apikey": settings.open_meteo_api_key} if customer else {}
            geo_host = "customer-geocoding-api.open-meteo.com" if customer else "geocoding-api.open-meteo.com"
            forecast_host = "customer-api.open-meteo.com" if customer else "api.open-meteo.com"
            response = await client.get(f"https://{geo_host}/v1/search", params={"name": query, "count": 5, "language": "en", "format": "json", **auth})
            response.raise_for_status()
            locations = response.json().get("results", [])
            if not locations:
                return json.dumps({"error": "No matching location was found. Ask for a city and country."})
            first = locations[0]
            same_name = [item for item in locations if item.get("name", "").casefold() == first.get("name", "").casefold()]
            if "," not in query and len({(item.get("admin1"), item.get("country")) for item in same_name}) > 1:
                choices = [{"name": item.get("name"), "region": item.get("admin1"), "country": item.get("country")} for item in same_name]
                return json.dumps({"clarification_required": choices})
            response = await client.get(f"https://{forecast_host}/v1/forecast", params={
                "latitude": first["latitude"], "longitude": first["longitude"],
                "current": "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m",
                "timezone": "auto", **auth,
            })
            response.raise_for_status()
            data = response.json()
            current = data.get("current")
            if not isinstance(current, dict) or not isinstance(current.get("temperature_2m"), (int, float)):
                return json.dumps({"error": "Weather data was unavailable for this location."})
            return json.dumps({"source": "Open-Meteo", "location": {"name": first.get("name"), "region": first.get("admin1"), "country": first.get("country")}, "current": current, "units": data.get("current_units", {}), "timezone": data.get("timezone")})
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        return json.dumps({"error": "Weather service is unavailable. Please try again later."})
