"use client";

import { defaultGenerativeUILibrary, renderGenerativeUI } from "@assistant-ui/generative-ui/react";
import { z } from "zod";

const responseSchema = z.object({
  source: z.literal("Open-Meteo"),
  location: z.object({ name: z.string(), region: z.string().nullish(), country: z.string().nullish() }),
  current: z.object({ time: z.string(), temperature_2m: z.number().finite(), apparent_temperature: z.number().finite().optional(), weather_code: z.number().int().optional() }),
  units: z.object({ temperature_2m: z.string(), apparent_temperature: z.string().optional() }),
  timezone: z.string().nullish(),
});

function condition(code: number | undefined): string | null {
  if (code === undefined) return null;
  if (code === 0) return "Clear";
  if (code <= 3) return "Cloudy";
  if (code === 45 || code === 48) return "Fog";
  if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Rain";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "Snow";
  if ([95, 96, 99].includes(code)) return "Thunderstorm";
  return null;
}

/** The catalog's Current Weather card, driven only by a validated tool response. */
export function GenerativeWeather({ output }: { output: unknown }) {
  if (typeof output !== "string") return null;
  let parsed: unknown;
  try { parsed = JSON.parse(output); } catch { return null; }
  const result = responseSchema.safeParse(parsed);
  if (!result.success) return null;
  const data = result.data;
  const place = [data.location.name, data.location.region, data.location.country].filter(Boolean).join(", ");
  const details = [condition(data.current.weather_code), data.current.apparent_temperature === undefined ? null : `Feels like ${data.current.apparent_temperature}${data.units.apparent_temperature ?? data.units.temperature_2m}`].filter(Boolean).join(" · ");
  const spec = { $type: "Card", children: [
    { $type: "Row", justify: "between", align: "center", children: [
      { $type: "Text", value: place, color: "secondary" },
      { $type: "Icon", name: data.current.weather_code === 0 ? "sun" : "cloud", size: "lg" },
    ] },
    { $type: "Text", value: `${data.current.temperature_2m}${data.units.temperature_2m}`, size: "3xl", weight: "bold" },
    { $type: "Text", value: details || "Current conditions", color: "secondary" },
    { $type: "Text", value: `Open-Meteo · ${data.current.time}${data.timezone ? ` ${data.timezone}` : ""}`, color: "secondary", size: "sm" },
  ] };
  return <div data-aui-theme="elements">{renderGenerativeUI(spec, defaultGenerativeUILibrary, { status: "done" })}</div>;
}
