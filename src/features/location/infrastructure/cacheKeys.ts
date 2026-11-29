// Every key includes the language, so names in one language are never
// shown after the app switches to another.

export function getLocationSearchCacheKey(
  lookup: string,
  limit: number,
  language: string,
): string {
  return `location-search:${language}:${lookup.toLowerCase()}:limit:${limit}`;
}

export function getGeocodeCacheKey(lookup: string, language: string): string {
  return `geocode:location:${language}:${lookup.toLowerCase()}`;
}

export function getReverseGeocodeCacheKey(
  lat: number,
  lon: number,
  language: string,
): string {
  const roundedLat = lat.toFixed(4);
  const roundedLon = lon.toFixed(4);
  return `geocode:reverse:${language}:${roundedLat},${roundedLon}`;
}
