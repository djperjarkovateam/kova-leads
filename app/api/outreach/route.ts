import { NextRequest, NextResponse } from 'next/server'
import { runOutreachAgent } from '@/agents/outreachAgent'

export async function POST(req: NextRequest) {
  try {
    const { leadId } = await req.json()

    if (!leadId) {
      return NextResponse.json({ error: 'leadId is required' }, { status: 400 })
    }

    const sent = await runOutreachAgent(leadId)
    return NextResponse.json({ success: sent })
  } catch (err) {
    console.error('[/api/outreach]', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
