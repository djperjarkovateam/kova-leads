import { db, logAgent } from '@/lib/supabase'
import { createContact, sendSMS, sendEmail, lookupContactByPhone } from '@/lib/ghl'

export async function runOutreachAgent(leadId: string): Promise<boolean> {
  const { data: lead, error } = await db
    .from('leads')
    .select('*')
    .eq('id', leadId)
    .single()

  if (error || !lead) throw new Error(`Lead ${leadId} not found`)
  if (lead.status !== 'approved') throw new Error(`Lead ${leadId} is not approved for outreach`)
  if (!lead.preview_url) throw new Error(`Lead ${leadId} has no preview URL`)

  await logAgent(leadId, 'outreach', 'Starting outreach sequence')

  // ── 1. Create or find GHL contact ─────────────────────────────────────────
  let contactId = lead.ghl_contact_id

  if (!contactId && lead.phone) {
    // Check if contact already exists in GHL
    const existing = await lookupContactByPhone(lead.phone)
    if (existing) {
      contactId = existing.id
    } else {
      const contact = await createContact({
        name: lead.name,
        phone: lead.phone,
        email: lead.email ?? undefined,
        address: lead.address ?? undefined,
        city: lead.city ?? undefined,
        state: lead.state,
        postalCode: lead.zip ?? undefined,
        website: lead.website ?? undefined,
        tags: ['kova-lead', 'auto-scraped', lead.category ?? 'home-service'],
        customFields: [
          { key: 'preview_url', field_value: lead.preview_url },
          { key: 'qualify_score', field_value: String(lead.qualify_score ?? 0) },
        ],
      })
      contactId = contact?.id ?? null
    }
  }

  if (!contactId) {
    await logAgent(leadId, 'outreach', 'Failed to create GHL contact', 'error')
    return false
  }

  await db.from('leads').update({ ghl_contact_id: contactId }).eq('id', leadId)

  // ── 2. Build personalized SMS message ─────────────────────────────────────
  const firstName = lead.name.split(' ')[0]
  const smsMessage = buildSMS(firstName, lead.name, lead.preview_url, lead.city ?? '')

  // ── 3. Send SMS ────────────────────────────────────────────────────────────
  const smsSent = await sendSMS(contactId, smsMessage)

  if (!smsSent) {
    await logAgent(leadId, 'outreach', 'SMS send failed', 'error')
    return false
  }

  // ── 4. Update lead status ─────────────────────────────────────────────────
  await db
    .from('leads')
    .update({
      status: 'outreach_sent',
      outreach_sent_at: new Date().toISOString(),
      outreach_channel: 'sms',
    })
    .eq('id', leadId)

  await logAgent(leadId, 'outreach', `SMS sent to ${lead.phone}. Contact ID: ${contactId}`)

  return true
}

function buildSMS(firstName: string, businessName: string, previewUrl: string, city: string): string {
  return `Hey, is this ${businessName}? My name is Daniel with Kova Team — we build websites and digital systems for ${city} home service businesses.

I built you a FREE custom website preview — no strings attached. Just wanted to show you what's possible:

👉 ${previewUrl}

Takes 30 seconds to look at. If you like it and want to talk about getting your own, I'm happy to chat. If not, no worries at all — keep the preview on us.`
}
