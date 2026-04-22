import { NextRequest, NextResponse } from 'next/server'
import { runScrapeAgent } from '@/agents/scrapeAgent'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { location, categories, radiusMiles, maxLeads } = body

    if (!location) {
      return NextResponse.json({ error: 'location is required' }, { status: 400 })
    }

    const count = await runScrapeAgent({ location, categories, radiusMiles, maxLeads })
    return NextResponse.json({ success: true, newLeads: count })
  } catch (err) {
    console.error('[/api/scrape]', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
