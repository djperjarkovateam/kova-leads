-- Run this in your Supabase SQL editor (supabase.com → project → SQL editor)

create table leads (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz default now(),

  -- Business identity
  name          text not null,
  phone         text,
  email         text,
  address       text,
  city          text,
  state         text default 'NC',
  zip           text,
  website       text,
  google_place_id text unique,

  -- Google profile data
  category      text,
  rating        numeric(2,1),
  review_count  int,
  photos        jsonb default '[]',   -- array of Google photo URLs
  hours         jsonb default '{}',   -- { Monday: "8am-5pm", ... }
  services      jsonb default '[]',   -- array of service strings
  description   text,

  -- Qualification
  status        text default 'new'
                check (status in ('new','qualifying','qualified','disqualified','preview_building','preview_ready','approved','outreach_sent','converted')),
  qualify_score int,                  -- 0-100
  qualify_notes text,                 -- why qualified or disqualified
  disqualify_reason text,

  -- Preview site
  preview_url   text,
  preview_built_at timestamptz,

  -- GHL
  ghl_contact_id text,
  outreach_sent_at timestamptz,
  outreach_channel text              -- 'sms' | 'email'
);

-- Index for status-based queue queries
create index leads_status_idx on leads (status);
create index leads_created_idx on leads (created_at desc);

-- Simple log table for agent activity
create table agent_logs (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  lead_id    uuid references leads(id) on delete cascade,
  agent      text not null,          -- 'scrape' | 'qualify' | 'preview' | 'outreach'
  message    text not null,
  level      text default 'info' check (level in ('info','warn','error'))
);

create index agent_logs_lead_idx on agent_logs (lead_id);
