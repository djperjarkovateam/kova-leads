'use client'

import { Lead } from '@/lib/supabase'

const STATUS_COLORS: Record<string, string> = {
  new: 'bg-gray-100 text-gray-700',
  qualifying: 'bg-yellow-100 text-yellow-800',
  qualified: 'bg-blue-100 text-blue-800',
  disqualified: 'bg-red-100 text-red-600',
  preview_building: 'bg-purple-100 text-purple-800',
  preview_ready: 'bg-indigo-100 text-indigo-800',
  approved: 'bg-green-100 text-green-800',
  outreach_sent: 'bg-teal-100 text-teal-800',
  converted: 'bg-emerald-100 text-emerald-800',
}

type Props = {
  lead: Lead
  onQualify: (id: string) => void
  onBuildPreview: (id: string) => void
  onApprove: (id: string) => void
  onSendOutreach: (id: string) => void
  loading: boolean
}

export function LeadCard({ lead, onQualify, onBuildPreview, onApprove, onSendOutreach, loading }: Props) {
  const statusColor = STATUS_COLORS[lead.status] ?? 'bg-gray-100 text-gray-700'

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h3 className="font-semibold text-gray-900 text-base leading-tight">{lead.name}</h3>
          <p className="text-sm text-gray-500 mt-0.5">{lead.city}, {lead.state} · {lead.category}</p>
        </div>
        <span className={`text-xs font-medium px-2.5 py-1 rounded-full whitespace-nowrap ${statusColor}`}>
          {lead.status.replace(/_/g, ' ')}
        </span>
      </div>

      {/* Details row */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600 mb-3">
        {lead.phone && <span>📞 {lead.phone}</span>}
        {lead.rating && <span>⭐ {lead.rating} ({lead.review_count ?? 0})</span>}
        {lead.qualify_score != null && (
          <span className="font-medium text-blue-700">Score: {lead.qualify_score}/100</span>
        )}
        {lead.website ? (
          <a href={lead.website} target="_blank" rel="noopener noreferrer"
            className="text-blue-500 underline truncate max-w-[180px]">
            {lead.website.replace(/https?:\/\//, '')}
          </a>
        ) : (
          <span className="text-red-500 font-medium">No website</span>
        )}
      </div>

      {/* Preview link */}
      {lead.preview_url && (
        <div className="mb-3">
          <a href={lead.preview_url} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-indigo-600 underline font-medium">
            🔗 View Preview Site
          </a>
        </div>
      )}

      {/* Qualify notes */}
      {lead.qualify_notes && (
        <p className="text-xs text-gray-500 italic mb-3 line-clamp-2">{lead.qualify_notes}</p>
      )}

      {/* Action buttons */}
      <div className="flex flex-wrap gap-2 mt-1">
        {lead.status === 'new' && (
          <ActionButton onClick={() => onQualify(lead.id)} loading={loading} color="blue">
            Qualify
          </ActionButton>
        )}
        {lead.status === 'qualified' && (
          <ActionButton onClick={() => onBuildPreview(lead.id)} loading={loading} color="purple">
            Build Preview
          </ActionButton>
        )}
        {lead.status === 'preview_ready' && (
          <ActionButton onClick={() => onApprove(lead.id)} loading={loading} color="green">
            Approve & Send
          </ActionButton>
        )}
        {lead.status === 'approved' && (
          <ActionButton onClick={() => onSendOutreach(lead.id)} loading={loading} color="teal">
            Fire Outreach
          </ActionButton>
        )}
      </div>
    </div>
  )
}

function ActionButton({
  children,
  onClick,
  loading,
  color,
}: {
  children: React.ReactNode
  onClick: () => void
  loading: boolean
  color: 'blue' | 'purple' | 'green' | 'teal'
}) {
  const colors = {
    blue: 'bg-blue-600 hover:bg-blue-700',
    purple: 'bg-purple-600 hover:bg-purple-700',
    green: 'bg-green-600 hover:bg-green-700',
    teal: 'bg-teal-600 hover:bg-teal-700',
  }
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className={`${colors[color]} text-white text-sm font-medium px-3 py-1.5 rounded-lg disabled:opacity-50 transition-colors`}>
      {children}
    </button>
  )
}
