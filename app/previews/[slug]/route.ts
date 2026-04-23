import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/supabase'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')

  if (!id) {
    return new NextResponse('Missing id', { status: 400 })
  }

  const { data: lead, error } = await db
    .from('leads')
    .select('preview_html')
    .eq('id', id)
    .single()

  if (error || !lead?.preview_html) {
    return new NextResponse('Preview not found', { status: 404 })
  }

  return new NextResponse(lead.preview_html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}
