import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// Server-side client with full access (used in API routes + agents)
export const db = createClient(url, serviceKey)

export type Lead = {
  id: string
  created_at: string
  name: string
  phone: string | null
  email: string | null
  address: string | null
  city: string | null
  state: string
  zip: string | null
  website: string | null
  google_place_id: string | null
  category: string | null
  rating: number | null
  review_count: number | null
  photos: string[]
  hours: Record<string, string>
  services: string[]
  description: string | null
  status: LeadStatus
  qualify_score: number | null
  qualify_notes: string | null
  disqualify_reason: string | null
  preview_url: string | null
  preview_built_at: string | null
  ghl_contact_id: string | null
  outreach_sent_at: string | null
  outreach_channel: string | null
}

export type LeadStatus =
  | 'new'
  | 'qualifying'
  | 'qualified'
  | 'disqualified'
  | 'preview_building'
  | 'preview_ready'
  | 'approved'
  | 'outreach_sent'
  | 'converted'

export async function logAgent(
  leadId: string,
  agent: string,
  message: string,
  level: 'info' | 'warn' | 'error' = 'info'
) {
  await db.from('agent_logs').insert({ lead_id: leadId, agent, message, level })
}
