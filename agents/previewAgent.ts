import { db, logAgent } from '@/lib/supabase'
import { ask } from '@/lib/claude'
import { writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'

export async function runPreviewAgent(leadId: string): Promise<string | null> {
  const { data: lead, error } = await db
    .from('leads')
    .select('*')
    .eq('id', leadId)
    .single()

  if (error || !lead) throw new Error(`Lead ${leadId} not found`)

  await db.from('leads').update({ status: 'preview_building' }).eq('id', leadId)
  await logAgent(leadId, 'preview', 'Starting preview site generation')

  // Ask Claude to write the full personalized website HTML
  const prompt = buildPrompt(lead)
  const html = await ask(prompt)

  // Clean up in case Claude wraps in markdown
  const cleanHtml = html
    .replace(/^```html\n?/, '')
    .replace(/^```\n?/, '')
    .replace(/\n?```$/, '')
    .trim()

  // Slug from business name
  const slug = lead.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')

  // Write to public/previews/<slug>/index.html
  const dir = join(process.cwd(), 'public', 'previews', slug)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), cleanHtml)

  const previewUrl = `${process.env.PREVIEW_BASE_URL}/previews/${slug}`

  await db
    .from('leads')
    .update({
      status: 'preview_ready',
      preview_url: previewUrl,
      preview_built_at: new Date().toISOString(),
    })
    .eq('id', leadId)

  await logAgent(leadId, 'preview', `Preview site built: ${previewUrl}`)

  return previewUrl
}

function buildPrompt(lead: {
  name: string
  phone: string | null
  address: string | null
  city: string | null
  state: string
  website: string | null
  category: string | null
  rating: number | null
  review_count: number | null
  photos: string[]
  hours: Record<string, string>
  services: string[]
  description: string | null
}): string {
  const hoursHtml = Object.entries(lead.hours ?? {})
    .map(([day, time]) => `<tr><td>${day}</td><td>${time}</td></tr>`)
    .join('\n')

  const servicesList = (lead.services ?? [])
    .map(s => `<li>${s.charAt(0).toUpperCase() + s.slice(1)}</li>`)
    .join('\n')

  const heroPhoto = lead.photos?.[0] ?? ''
  const galleryPhotos = (lead.photos ?? []).slice(1, 4)
  const galleryHtml = galleryPhotos
    .map(url => `<img src="${url}" alt="${lead.name}" loading="lazy" />`)
    .join('\n')

  return `
You are a professional web designer. Build a complete, beautiful, SINGLE-FILE HTML website for this home service business.
This is a FREE preview we are gifting them to show what their new site could look like.

Business Info:
- Name: ${lead.name}
- Category: ${lead.category ?? 'Home Service'}
- Phone: ${lead.phone ?? 'Call for pricing'}
- Address: ${lead.address ?? lead.city + ', ' + lead.state}
- City: ${lead.city}, ${lead.state}
- Google Rating: ${lead.rating ?? 'N/A'} stars (${lead.review_count ?? 0} reviews)
- Description: ${lead.description ?? 'Professional home service provider'}
- Services: ${(lead.services ?? []).join(', ') || 'General home services'}
- Hero Photo URL: ${heroPhoto}

Requirements:
1. Output ONLY raw HTML — no markdown, no code blocks, no explanation
2. Single self-contained HTML file with all CSS in a <style> tag
3. Mobile-first, fully responsive
4. Modern, clean design using a navy/white/gold color palette
5. Include these sections IN ORDER:
   - Sticky top nav with business name + "Call Now" button linked to tel:${lead.phone}
   - Hero section with headline, subheadline, and a CTA button ("Get a Free Quote") — use ${heroPhoto} as background if available
   - "About Us" with the description
   - Services section listing: ${(lead.services ?? []).join(', ') || 'our services'}
   - ${galleryPhotos.length > 0 ? 'Photo gallery with: ' + galleryPhotos.join(', ') : ''}
   - ${Object.keys(lead.hours ?? {}).length > 0 ? 'Hours of operation table' : ''}
   - Google reviews teaser — "${lead.rating ?? '5.0'} stars from ${lead.review_count ?? 'many'} happy customers"
   - Contact section with phone number, address, and a simple quote request form (name, phone, service needed, message — no backend needed)
   - Footer with business name, phone, and "© 2025 ${lead.name}"
6. Add this banner at the very top of the page:
   <div style="background:#FFD700;color:#000;text-align:center;padding:10px;font-weight:bold;font-size:14px;">
     🎁 This is a FREE custom website preview built for ${lead.name} by Kova Team —
     <a href="tel:+19105551234" style="color:#000;">Call us to claim it: (910) 555-1234</a>
   </div>
7. The form should show a "Thank you!" message on submit using vanilla JS — no external libraries
8. Make the hero section have a dark overlay on the photo and white text
9. Use Google Fonts — Inter for body, Playfair Display for headings
10. Do NOT include any tracking pixels, analytics, or external scripts other than Google Fonts

Output the complete HTML document starting with <!DOCTYPE html>.
`
}
