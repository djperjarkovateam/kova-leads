import { db, logAgent, Lead } from '@/lib/supabase'
import { ask } from '@/lib/claude'

type QualifyResult = {
  qualified: boolean
  score: number
  notes: string
  disqualifyReason?: string
}

export async function runQualifyAgent(leadId: string): Promise<QualifyResult> {
  // Load lead
  const { data: lead, error } = await db
    .from('leads')
    .select('*')
    .eq('id', leadId)
    .single()

  if (error || !lead) throw new Error(`Lead ${leadId} not found`)

  await db.from('leads').update({ status: 'qualifying' }).eq('id', leadId)

  // ── 1. Hard disqualifiers (no Claude needed) ───────────────────────────────

  // No phone = can't contact
  if (!lead.phone) {
    return await disqualify(lead, 'No phone number available', 'no_phone')
  }

  // Already in GHL (existing client)
  if (lead.ghl_contact_id) {
    return await disqualify(lead, 'Already a GHL contact', 'existing_client')
  }

  // ── 2. Website audit ───────────────────────────────────────────────────────
  let websiteScore = 0
  let websiteAudit = 'No website found — prime candidate.'

  if (lead.website) {
    const audit = await auditWebsite(lead.website)
    websiteScore = audit.score
    websiteAudit = audit.summary

    // If their site is already excellent, skip them
    if (websiteScore >= 80) {
      return await disqualify(
        lead,
        `Website already high quality (score: ${websiteScore}). ${audit.summary}`,
        'good_website'
      )
    }
  }

  // ── 3. Claude qualification score ─────────────────────────────────────────
  const prompt = `
You are evaluating whether a home service business is a good sales prospect for a $297/month website + CRM service.

Business details:
- Name: ${lead.name}
- Category: ${lead.category}
- City: ${lead.city}, ${lead.state}
- Phone: ${lead.phone}
- Website: ${lead.website ?? 'NONE'}
- Google Rating: ${lead.rating ?? 'N/A'} (${lead.review_count ?? 0} reviews)
- Services: ${(lead.services ?? []).join(', ') || 'Unknown'}
- Description: ${lead.description ?? 'None'}
- Website audit: ${websiteAudit}

Score them 0-100 where:
- 90-100: Perfect fit — no website, or terrible website, active reviews, local service business
- 70-89: Strong fit — poor website, decent Google presence
- 50-69: Moderate fit — mediocre site, some digital presence
- 30-49: Weak fit — already has decent digital presence
- 0-29: Poor fit — well-established digital presence or wrong business type

Respond in this exact JSON format:
{
  "score": <number 0-100>,
  "notes": "<2-3 sentence explanation of why they qualify or don't, what opportunity exists>"
}
`

  let score = 50
  let notes = 'Could not complete AI qualification.'

  try {
    const raw = await ask(prompt)
    const json = JSON.parse(raw.replace(/```json|```/g, '').trim())
    score = Math.min(100, Math.max(0, Number(json.score)))
    notes = json.notes ?? notes
  } catch (e) {
    await logAgent(leadId, 'qualify', `Claude parse error: ${e}`, 'warn')
  }

  // Adjust score if no website (big bonus)
  if (!lead.website) score = Math.min(100, score + 15)

  const qualified = score >= 40

  await db
    .from('leads')
    .update({
      status: qualified ? 'qualified' : 'disqualified',
      qualify_score: score,
      qualify_notes: `${notes} | Website audit: ${websiteAudit}`,
      disqualify_reason: qualified ? null : 'low_score',
    })
    .eq('id', leadId)

  await logAgent(
    leadId,
    'qualify',
    `Score: ${score}/100. ${qualified ? 'Qualified' : 'Disqualified'}. ${notes}`
  )

  return {
    qualified,
    score,
    notes: `${notes} | Website: ${websiteAudit}`,
    disqualifyReason: qualified ? undefined : 'low_score',
  }
}

async function auditWebsite(url: string): Promise<{ score: number; summary: string }> {
  try {
    const apiKey = process.env.GOOGLE_PLACES_API_KEY!
    const encodedUrl = encodeURIComponent(url)
    const res = await fetch(
      `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodedUrl}&strategy=mobile&key=${apiKey}&category=PERFORMANCE&category=ACCESSIBILITY&category=BEST_PRACTICES&category=SEO`
    )

    if (!res.ok) return { score: 0, summary: 'Could not reach website.' }

    const data = await res.json()
    const categories = data.lighthouseResult?.categories ?? {}

    const perf = Math.round((categories.performance?.score ?? 0) * 100)
    const seo = Math.round((categories.seo?.score ?? 0) * 100)
    const bp = Math.round((categories['best-practices']?.score ?? 0) * 100)
    const acc = Math.round((categories.accessibility?.score ?? 0) * 100)

    // Check SSL
    const hasHttps = url.startsWith('https')

    // Composite score weighted toward performance and SEO
    const composite = Math.round((perf * 0.4) + (seo * 0.3) + (bp * 0.15) + (acc * 0.15))

    const summary = [
      `Mobile perf: ${perf}`,
      `SEO: ${seo}`,
      `Best practices: ${bp}`,
      `Accessibility: ${acc}`,
      hasHttps ? 'Has SSL' : 'No SSL',
    ].join(' | ')

    return { score: composite, summary }
  } catch {
    return { score: 0, summary: 'Website unreachable or timed out.' }
  }
}

async function disqualify(
  lead: Lead,
  reason: string,
  disqualifyReason: string
): Promise<QualifyResult> {
  await db
    .from('leads')
    .update({ status: 'disqualified', qualify_score: 0, disqualify_reason: disqualifyReason })
    .eq('id', lead.id)

  await logAgent(lead.id, 'qualify', `Disqualified: ${reason}`, 'info')

  return { qualified: false, score: 0, notes: reason, disqualifyReason }
}

// Batch qualifier — runs against all 'new' leads
export async function runQualifyBatch(limit = 20): Promise<{ processed: number; qualified: number }> {
  const { data: leads } = await db
    .from('leads')
    .select('id')
    .eq('status', 'new')
    .limit(limit)

  if (!leads?.length) return { processed: 0, qualified: 0 }

  let qualified = 0
  for (const { id } of leads) {
    const result = await runQualifyAgent(id)
    if (result.qualified) qualified++
    await delay(300)
  }

  return { processed: leads.length, qualified }
}

function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
