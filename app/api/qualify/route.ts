import { NextRequest, NextResponse } from 'next/server'
import { runQualifyAgent, runQualifyBatch } from '@/agents/qualifyAgent'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    // Single lead
    if (body.leadId) {
      const result = await runQualifyAgent(body.leadId)
      return NextResponse.json({ success: true, result })
    }

    // Batch
    const result = await runQualifyBatch(body.limit ?? 20)
    return NextResponse.json({ success: true, result })
  } catch (err) {
    console.error('[/api/qualify]', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
