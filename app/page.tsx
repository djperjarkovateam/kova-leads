'use client'

import { useEffect, useState } from 'react'
import { Lead, LeadStatus } from '@/lib/supabase'
import { LeadCard } from '@/components/LeadCard'

const NC_CITIES = [
  'Charlotte, NC', 'Raleigh, NC', 'Greensboro, NC', 'Durham, NC',
  'Winston-Salem, NC', 'Fayetteville, NC', 'Cary, NC', 'Wilmington, NC',
]

const STATUS_TABS: { label: string; value: LeadStatus | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'New', value: 'new' },
  { label: 'Qualified', value: 'qualified' },
  { label: 'Preview Ready', value: 'preview_ready' },
  { label: 'Approved', value: 'approved' },
  { label: 'Sent', value: 'outreach_sent' },
  { label: 'Disqualified', value: 'disqualified' },
]

export default function Dashboard() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<LeadStatus | 'all'>('all')
  const [toast, setToast] = useState<string | null>(null)
  const [scrapeCity, setScrapeCity] = useState('Charlotte, NC')
  const [customCity, setCustomCity] = useState('')
  const [scrapeRunning, setScrapeRunning] = useState(false)

  function showToast(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(null), 4000)
  }

  async function loadLeads() {
    setLoading(true)
    const url = activeTab === 'all' ? '/api/leads' : `/api/leads?status=${activeTab}`
    const res = await fetch(url)
    const data = await res.json()
    setLeads(data.leads ?? [])
    setLoading(false)
  }

  useEffect(() => { loadLeads() }, [activeTab])

  async function handleScrape() {
    const location = customCity.trim() || scrapeCity
    setScrapeRunning(true)
    showToast(`Scraping leads in ${location}…`)
    const res = await fetch('/api/scrape', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ location, maxLeads: 50 }),
    })
    const data = await res.json()
    setScrapeRunning(false)
    showToast(`Done! Found ${data.newLeads ?? 0} new leads.`)
    loadLeads()
  }

  async function handleQualifyAll() {
    setActionLoading(true)
    showToast('Running qualify agent on new leads…')
    const res = await fetch('/api/qualify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit: 20 }),
    })
    const data = await res.json()
    setActionLoading(false)
    showToast(`Qualified ${data.result?.processed ?? 0} leads. ${data.result?.qualified ?? 0} passed.`)
    loadLeads()
  }

  async function handleQualify(leadId: string) {
    setActionLoading(true)
    await fetch('/api/qualify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadId }),
    })
    setActionLoading(false)
    showToast('Lead qualified!')
    loadLeads()
  }

  async function handleBuildPreview(leadId: string) {
    setActionLoading(true)
    showToast('Building preview site with Claude… this takes ~30 seconds.')
    const res = await fetch('/api/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadId }),
    })
    const data = await res.json()
    setActionLoading(false)
    showToast(data.previewUrl ? 'Preview site built! Review it then approve.' : 'Preview build failed. Check logs.')
    loadLeads()
  }

  async function handleApprove(leadId: string) {
    setActionLoading(true)
    await fetch('/api/leads', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadId, updates: { status: 'approved' } }),
    })
    setActionLoading(false)
    showToast('Lead approved! Click "Fire Outreach" to send the SMS.')
    loadLeads()
  }

  async function handleSendOutreach(leadId: string) {
    setActionLoading(true)
    const res = await fetch('/api/outreach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadId }),
    })
    const data = await res.json()
    setActionLoading(false)
    showToast(data.success ? 'SMS sent via GHL!' : 'Outreach failed. Check logs.')
    loadLeads()
  }

  const counts = leads.reduce((acc, l) => {
    acc[l.status] = (acc[l.status] ?? 0) + 1
    return acc
  }, {} as Record<string, number>)

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-[#0A1628] text-white px-6 py-4 flex items-center justify-between shadow">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Kova Team — Lead Engine</h1>
          <p className="text-xs text-gray-400 mt-0.5">Scrape · Qualify · Preview · Outreach</p>
        </div>
        <button
          onClick={handleQualifyAll}
          disabled={actionLoading}
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-50">
          Qualify All New
        </button>
      </header>

      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">City</label>
            <select
              value={scrapeCity}
              onChange={e => setScrapeCity(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              {NC_CITIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Or enter city</label>
            <input
              value={customCity}
              onChange={e => setCustomCity(e.target.value)}
              placeholder="e.g. Asheville, NC"
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-44 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            onClick={handleScrape}
            disabled={scrapeRunning}
            className="bg-[#0A1628] hover:bg-[#1a2d4a] text-white text-sm font-medium px-5 py-2 rounded-lg disabled:opacity-50">
            {scrapeRunning ? 'Scraping…' : 'Scrape Leads'}
          </button>
        </div>
      </div>

      <div className="bg-white border-b border-gray-200 px-6">
        <div className="flex gap-1 overflow-x-auto">
          {STATUS_TABS.map(tab => (
            <button
              key={tab.value}
              onClick={() => setActiveTab(tab.value)}
              className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                activeTab === tab.value
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}>
              {tab.label}
              {tab.value !== 'all' && counts[tab.value] ? (
                <span className="ml-1.5 bg-gray-100 text-gray-600 text-xs px-1.5 py-0.5 rounded-full">
                  {counts[tab.value]}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      <main className="p-6">
        {loading ? (
          <div className="text-center text-gray-400 py-16">Loading leads…</div>
        ) : leads.length === 0 ? (
          <div className="text-center text-gray-400 py-16">
            No leads yet. Click "Scrape Leads" to get started.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {leads.map(lead => (
              <LeadCard
                key={lead.id}
                lead={lead}
                onQualify={handleQualify}
                onBuildPreview={handleBuildPreview}
                onApprove={handleApprove}
                onSendOutreach={handleSendOutreach}
                loading={actionLoading}
              />
            ))}
          </div>
        )}
      </main>

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-sm px-5 py-3 rounded-xl shadow-lg z-50">
          {toast}
        </div>
      )}
    </div>
  )
}
