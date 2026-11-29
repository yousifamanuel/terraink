import type { ICache } from "@/core/cache/ports";
import { trackEvent } from "@/shared/utils/analytics";
import type { IHttp } from "@/core/http/ports";
import type { IGeocodePort } from "../domain/ports";
import type { SearchResult } from "../domain/types";
import {
  normalizeLocationResult,
  parseLocationResponseItems,
} from "./locationParser";
import { GEOCODE_TTL_MS, LOCATION_SEARCH_TTL_MS } from "./constants";
import {
  getGeocodeCacheKey,
  getLocationSearchCacheKey,
  getReverseGeocodeCacheKey,
} from "./cacheKeys";

// Deduplicate concurrent requests for the same query/coordinates
const inFlightSearchRequests = new Map<string, Promise<SearchResult[]>>();
const inFlightReverseRequests = new Map<string, Promise<SearchResult>>();

// Space requests to the public Nominatim server at least 1.1 s apart.
// Every request (search or reverse) waits for its turn; cached answers don't.
const MIN_REQUEST_GAP_MS = 1100;
let nextRequestAt = 0;

function waitForRequestSlot(signal?: AbortSignal): Promise<void> {
  const now = Date.now();
  const startAt = Math.max(now, nextRequestAt);
  nextRequestAt = startAt + MIN_REQUEST_GAP_MS;
  const wait = startAt - now;
  if (wait <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, wait);
    signal?.addEventListener(
      "abort",
      () => {
        window.clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

/**
 * `getLanguage` gives the app's current language ("en", "ar", ...). Place
 * names come back in that language when OpenStreetMap has them, otherwise
 * in the local name, and each language is cached on its own.
 */
export function createNominatimAdapter(
  http: IHttp,
  cache: ICache,
  getLanguage: () => string = () => "en",
): IGeocodePort {
  async function searchLocations(
    query: string,
    limit = 6,
    signal?: AbortSignal,
  ): Promise<SearchResult[]> {
    const lookup = String(query ?? "").trim();
    if (lookup.length < 2) {
      return [];
    }

    const normalizedLimit = Math.max(1, Math.min(Math.round(limit), 10));
    const language = getLanguage();
    const cacheKey = getLocationSearchCacheKey(lookup, normalizedLimit, language);
    const cached = cache.read<SearchResult[]>(cacheKey, LOCATION_SEARCH_TTL_MS);
    if (Array.isArray(cached)) {
      return cached;
    }

    if (inFlightSearchRequests.has(cacheKey)) {
      return inFlightSearchRequests.get(cacheKey)!;
    }

    const url =
      "https://nominatim.openstreetmap.org/search?" +
      `format=jsonv2&addressdetails=1&limit=${normalizedLimit}` +
      `&accept-language=${encodeURIComponent(language)}&q=${encodeURIComponent(lookup)}`;

    const promise = waitForRequestSlot(signal)
      .then(() => {
        // Count real requests only (no query text): cached/shared ones skip this.
        trackEvent("location_search");
        return http.get(url, { headers: { Accept: "application/json" }, signal }, 16_000);
      })
      .then(async (response) => {
        const data = await response.json();
        const results = parseLocationResponseItems(data);
        cache.write(cacheKey, results);
        return results;
      })
      .finally(() => {
        inFlightSearchRequests.delete(cacheKey);
      });

    inFlightSearchRequests.set(cacheKey, promise);
    return promise;
  }

  async function geocodeLocation(query: string): Promise<SearchResult> {
    const lookup = String(query ?? "").trim();
    if (!lookup) {
      throw new Error("Location is required.");
    }

    const cacheKey = getGeocodeCacheKey(lookup, getLanguage());
    const cached = cache.read<Record<string, unknown>>(
      cacheKey,
      GEOCODE_TTL_MS,
    );
    if (cached && typeof cached === "object") {
      const normalizedCached = normalizeLocationResult(cached as any, lookup);
      if (normalizedCached) {
        return normalizedCached;
      }
    }

    const results = await searchLocations(lookup, 1);
    if (results.length === 0) {
      throw new Error(`No coordinates found for "${lookup}"`);
    }

    const first = results[0];
    cache.write(cacheKey, first);
    return first;
  }

  async function geocodeCity(
    city: string,
    country: string,
  ): Promise<{ lat: number; lon: number; displayName: string }> {
    const lookup = `${city}, ${country}`.trim();
    const location = await geocodeLocation(lookup);
    return {
      lat: location.lat,
      lon: location.lon,
      displayName: location.label,
    };
  }

  async function reverseGeocode(lat: number, lon: number): Promise<SearchResult> {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      throw new Error("Latitude and longitude are required.");
    }

    const language = getLanguage();
    const cacheKey = getReverseGeocodeCacheKey(lat, lon, language);
    const cached = cache.read<Record<string, unknown>>(cacheKey, GEOCODE_TTL_MS);
    if (cached && typeof cached === "object") {
      const normalizedCached = normalizeLocationResult(cached as any);
      if (normalizedCached) {
        return normalizedCached;
      }
    }

    if (inFlightReverseRequests.has(cacheKey)) {
      return inFlightReverseRequests.get(cacheKey)!;
    }

    const url =
      "https://nominatim.openstreetmap.org/reverse?" +
      `format=jsonv2&addressdetails=1&zoom=10&accept-language=${encodeURIComponent(language)}` +
      `&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}`;

    const promise = waitForRequestSlot()
      .then(() => {
        // Count real requests only (no coordinates).
        trackEvent("place_name_lookup");
        return http.get(url, { headers: { Accept: "application/json" } }, 16_000);
      })
      .then(async (response) => {
        const data = await response.json();
        const normalized = normalizeLocationResult(data);
        if (!normalized) {
          throw new Error("No nearby city found for the selected coordinates.");
        }
        cache.write(cacheKey, normalized);
        return normalized;
      })
      .finally(() => {
        inFlightReverseRequests.delete(cacheKey);
      });

    inFlightReverseRequests.set(cacheKey, promise);
    return promise;
  }

  return { searchLocations, geocodeLocation, reverseGeocode, geocodeCity };
}
