const API_KEY = process.env.GOOGLE_PLACES_API_KEY!
const BASE = 'https://maps.googleapis.com/maps/api'

export type PlaceResult = {
  place_id: string
  name: string
  formatted_phone_number?: string
  international_phone_number?: string
  formatted_address?: string
  website?: string
  rating?: number
  user_ratings_total?: number
  photos?: { photo_reference: string }[]
  opening_hours?: { weekday_text?: string[] }
  types?: string[]
  editorial_summary?: { overview?: string }
  address_components?: { long_name: string; short_name: string; types: string[] }[]
}

export const HOME_SERVICE_CATEGORIES = [
  'plumber',
  'electrician',
  'hvac contractor',
  'roofing contractor',
  'general contractor',
  'painter',
  'landscaping',
  'lawn care service',
  'pest control service',
  'handyman',
  'pressure washing service',
  'cleaning service',
  'window cleaner',
  'gutter cleaning service',
  'fence contractor',
  'deck builder',
  'concrete contractor',
  'flooring contractor',
  'tile contractor',
  'remodeling contractor',
]

export async function searchBusinesses(
  query: string,
  location: string, // e.g. "Charlotte, NC"
  radius = 40000    // meters (~25 miles)
): Promise<string[]> {
  // First geocode the location to lat/lng
  const geoRes = await fetch(
    `${BASE}/geocode/json?address=${encodeURIComponent(location)}&key=${API_KEY}`
  )
  const geoData = await geoRes.json()
  if (!geoData.results?.length) return []

  const { lat, lng } = geoData.results[0].geometry.location

  // Text search for businesses
  const searchRes = await fetch(
    `${BASE}/place/textsearch/json?query=${encodeURIComponent(query)}&location=${lat},${lng}&radius=${radius}&key=${API_KEY}`
  )
  const searchData = await searchRes.json()

  return (searchData.results ?? []).map((r: { place_id: string }) => r.place_id)
}

export async function getPlaceDetails(placeId: string): Promise<PlaceResult | null> {
  const fields = [
    'place_id',
    'name',
    'formatted_phone_number',
    'international_phone_number',
    'formatted_address',
    'website',
    'rating',
    'user_ratings_total',
    'photos',
    'opening_hours',
    'types',
    'editorial_summary',
    'address_components',
  ].join(',')

  const res = await fetch(
    `${BASE}/place/details/json?place_id=${placeId}&fields=${fields}&key=${API_KEY}`
  )
  const data = await res.json()
  return data.result ?? null
}

export function getPhotoUrl(photoReference: string, maxWidth = 800): string {
  return `${BASE}/place/photo?maxwidth=${maxWidth}&photo_reference=${photoReference}&key=${API_KEY}`
}

export function extractCity(place: PlaceResult): string | null {
  if (!place.address_components) return null
  const comp = place.address_components.find(c => c.types.includes('locality'))
  return comp?.long_name ?? null
}

export function extractZip(place: PlaceResult): string | null {
  if (!place.address_components) return null
  const comp = place.address_components.find(c => c.types.includes('postal_code'))
  return comp?.short_name ?? null
}
