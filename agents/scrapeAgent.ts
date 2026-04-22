import { db, logAgent } from '@/lib/supabase'
import {
  searchBusinesses,
  getPlaceDetails,
  getPhotoUrl,
  extractCity,
  extractZip,
  HOME_SERVICE_CATEGORIES,
} from '@/lib/google-places'

export type ScrapeOptions = {
  location: string   // e.g. "Charlotte, NC"
  categories?: string[]
  radiusMiles?: number
  maxLeads?: number
}

export async function runScrapeAgent(options: ScrapeOptions): Promise<number> {
  const {
    location,
    categories = HOME_SERVICE_CATEGORIES,
    radiusMiles = 25,
    maxLeads = 100,
  } = options

  const radiusMeters = radiusMiles * 1609

  let newLeads = 0
  const seenPlaceIds = new Set<string>()

  for (const category of categories) {
    if (newLeads >= maxLeads) break

    console.log(`[ScrapeAgent] Searching: ${category} in ${location}`)
    const placeIds = await searchBusinesses(category, location, radiusMeters)

    for (const placeId of placeIds) {
      if (newLeads >= maxLeads) break
      if (seenPlaceIds.has(placeId)) continue
      seenPlaceIds.add(placeId)

      // Skip if already in DB
      const { data: existing } = await db
        .from('leads')
        .select('id')
        .eq('google_place_id', placeId)
        .single()

      if (existing) continue

      const place = await getPlaceDetails(placeId)
      if (!place) continue
      if (!place.formatted_phone_number && !place.international_phone_number) continue

      const photos = (place.photos ?? [])
        .slice(0, 6)
        .map(p => getPhotoUrl(p.photo_reference))

      const hours: Record<string, string> = {}
      for (const line of place.opening_hours?.weekday_text ?? []) {
        const [day, ...rest] = line.split(': ')
        hours[day] = rest.join(': ')
      }

      const services = (place.types ?? [])
        .filter(t => !['point_of_interest', 'establishment'].includes(t))
        .map(t => t.replace(/_/g, ' '))

      const { data: lead, error } = await db
        .from('leads')
        .insert({
          name: place.name,
          phone: place.formatted_phone_number ?? place.international_phone_number,
          address: place.formatted_address,
          city: extractCity(place),
          zip: extractZip(place),
          website: place.website ?? null,
          google_place_id: place.place_id,
          category,
          rating: place.rating ?? null,
          review_count: place.user_ratings_total ?? null,
          photos,
          hours,
          services,
          description: place.editorial_summary?.overview ?? null,
          status: 'new',
        })
        .select()
        .single()

      if (error) {
        console.error(`[ScrapeAgent] Insert error for ${place.name}:`, error.message)
        continue
      }

      await logAgent(lead.id, 'scrape', `Scraped from Google Places — category: ${category}`)
      newLeads++
      console.log(`[ScrapeAgent] Saved: ${place.name} (${category})`)

      // Polite delay to avoid rate limits
      await delay(200)
    }

    await delay(500)
  }

  console.log(`[ScrapeAgent] Done. ${newLeads} new leads saved for ${location}.`)
  return newLeads
}

function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
