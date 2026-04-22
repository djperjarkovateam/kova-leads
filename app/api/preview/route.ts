import { NextRequest, NextResponse } from 'next/server'
import { runPreviewAgent } from '@/agents/previewAgent'

export async function POST(req: NextRequest) {
  try {
    const { leadId } = await req.json()

    if (!leadId) {
      return NextResponse.json({ error: 'leadId is required' }, { status: 400 })
    }

    const previewUrl = await runPreviewAgent(leadId)
    return NextResponse.json({ success: true, previewUrl })
  } catch (err) {
    console.error('[/api/preview]', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
