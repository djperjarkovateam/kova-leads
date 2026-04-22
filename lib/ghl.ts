const GHL_API = 'https://services.leadconnectorhq.com'
const API_KEY = process.env.GHL_API_KEY!
const LOCATION_ID = process.env.GHL_LOCATION_ID!

const headers = {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${API_KEY}`,
  Version: '2021-07-28',
}

export type GHLContact = {
  id: string
  firstName: string
  lastName: string
  phone: string
  email?: string
  tags?: string[]
}

export async function createContact(data: {
  name: string
  phone: string
  email?: string
  address?: string
  city?: string
  state?: string
  postalCode?: string
  website?: string
  tags?: string[]
  customFields?: { key: string; field_value: string }[]
}): Promise<GHLContact | null> {
  const [firstName, ...rest] = data.name.split(' ')
  const lastName = rest.join(' ') || ''

  const res = await fetch(`${GHL_API}/contacts/`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      firstName,
      lastName,
      phone: data.phone,
      email: data.email,
      address1: data.address,
      city: data.city,
      state: data.state,
      postalCode: data.postalCode,
      website: data.website,
      locationId: LOCATION_ID,
      tags: data.tags ?? ['kova-lead', 'auto-scraped'],
      customFields: data.customFields ?? [],
    }),
  })

  if (!res.ok) {
    console.error('GHL createContact failed:', await res.text())
    return null
  }

  const json = await res.json()
  return json.contact ?? null
}

export async function sendSMS(contactId: string, message: string): Promise<boolean> {
  const res = await fetch(`${GHL_API}/conversations/messages`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      type: 'SMS',
      contactId,
      locationId: LOCATION_ID,
      message,
    }),
  })

  if (!res.ok) {
    console.error('GHL sendSMS failed:', await res.text())
    return false
  }

  return true
}

export async function sendEmail(contactId: string, subject: string, html: string): Promise<boolean> {
  const res = await fetch(`${GHL_API}/conversations/messages`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      type: 'Email',
      contactId,
      locationId: LOCATION_ID,
      subject,
      html,
    }),
  })

  if (!res.ok) {
    console.error('GHL sendEmail failed:', await res.text())
    return false
  }

  return true
}

export async function lookupContactByPhone(phone: string): Promise<GHLContact | null> {
  const res = await fetch(
    `${GHL_API}/contacts/search/duplicate?locationId=${LOCATION_ID}&phone=${encodeURIComponent(phone)}`,
    { headers }
  )
  if (!res.ok) return null
  const json = await res.json()
  return json.contact ?? null
}
