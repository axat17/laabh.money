export { useNearbyStores, type UseNearbyStores, type NearbyStatus } from './useNearbyStores';
export { buildQuery, mapOsmToCategory, matchMerchant, haversineM, parseOverpass, roundCoord, normName, DEFAULT_RADIUS_M, MAX_RESULTS, type NearbyStore, type CategoryGuess } from './osm';
export { fetchNearby, getPosition, OVERPASS_ENDPOINTS, NearbyError } from './overpass';
/** Required attribution wherever nearby results are shown. */
export const OSM_ATTRIBUTION = '© OpenStreetMap contributors';
export const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';
