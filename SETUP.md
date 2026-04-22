# Kova Team Lead Engine — Setup Guide

Complete these steps IN ORDER. Takes about 30–45 minutes total.

---

## Step 1 — Supabase (Database) · ~5 min · FREE

1. Go to https://supabase.com and sign up (free)
2. Click "New project" — name it `kova-leads`
3. Set a database password — save it somewhere
4. Wait for it to finish (1–2 min)
5. Go to **Settings → API**
6. Copy these three values into your `.env.local` file:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY`
7. Go to **SQL Editor** (left sidebar)
8. Click "New query", paste the entire contents of `supabase/schema.sql`, click Run

---

## Step 2 — Google Cloud (Places API + PageSpeed) · ~10 min · FREE ($200/mo credit)

1. Go to https://console.cloud.google.com and sign in with your Google account
2. Click "Select a project" → "New Project" → name it `kova-leads` → Create
3. Go to **APIs & Services → Library**
4. Search and ENABLE these 3 APIs (one at a time):
   - **Places API**
   - **Geocoding API**
   - **PageSpeed Insights API**
5. Go to **APIs & Services → Credentials**
6. Click "Create Credentials" → "API Key"
7. Copy the key → paste into `.env.local` as `GOOGLE_PLACES_API_KEY`
8. (Optional but recommended) Click "Edit API key" → restrict to the 3 APIs above

---

## Step 3 — Anthropic (Claude AI) · ~5 min · Pay-as-you-go, ~$5–10/mo to start

1. Go to https://console.anthropic.com and sign up
2. Go to **API Keys** → "Create Key"
3. Copy the key → paste into `.env.local` as `ANTHROPIC_API_KEY`
4. Add a payment method (they charge per use — a full NC run costs roughly $2–5)

---

## Step 4 — GoHighLevel API · ~5 min · Included in your plan

1. Log into your GHL agency account
2. Go to **Settings → Private Integrations** (or Agency → API)
3. Create a new integration → copy the API key → paste as `GHL_API_KEY`
4. Go to **Settings → Business Info** → copy your Location ID → paste as `GHL_LOCATION_ID`
   - Or: look at the URL when inside your sub-account: `app.gohighlevel.com/location/XXXXXXXX/...`
   - That `XXXXXXXX` is your Location ID

---

## Step 5 — Preview Subdomain · ~5 min · FREE (Vercel)

1. Go to https://vercel.com and sign up with GitHub
2. After deploying (Step 7), add your domain:
   - Vercel project → **Settings → Domains**
   - Add `preview.kovateam.com` (or your domain)
3. In your domain registrar (GoDaddy / Namecheap / etc):
   - Add a CNAME record: `preview` → `cname.vercel-dns.com`
4. Update `.env.local`: `PREVIEW_BASE_URL=https://preview.kovateam.com`

---

## Step 6 — Run Locally First · 2 min

Open VS Code terminal and run:
```bash
cd /Users/dperj/Documents/kova-leads
npm run dev
```
Open http://localhost:3000 — you should see the Kova Lead Engine dashboard.

---

## Step 7 — Deploy to Vercel · ~10 min · FREE

1. Push to GitHub:
```bash
cd /Users/dperj/Documents/kova-leads
git add .
git commit -m "initial build"
```
2. Go to https://github.com/new → create repo `kova-leads` → follow the push instructions
3. Go to https://vercel.com/new → import that GitHub repo → Deploy
4. In Vercel → **Settings → Environment Variables** → add ALL the values from your `.env.local`
5. Redeploy after adding env vars

---

## Step 8 — Add to GHL as Custom Menu · 5 min

1. In GHL: **Settings → Custom Menu Links**
2. Add new link:
   - Name: `Lead Engine`
   - URL: `https://your-vercel-app.vercel.app` (your Vercel URL)
   - Open in: iFrame
3. Save — it will now appear in your GHL left sidebar

---

## Your Workflow (How to use it)

```
1. Pick a city → Click "Scrape Leads" (takes 1–2 min)
2. Click "Qualify All New" (takes 2–3 min, uses Claude + PageSpeed)
3. Review Qualified leads — click "Build Preview" on the best ones
4. Preview site generates in ~30 seconds — review the link
5. Click "Approve & Send" → confirm → SMS fires via GHL
```

---

## Update the SMS phone number

In `agents/outreachAgent.ts` line that says:
```
Call us to claim it: (910) 555-1234
```
Replace `(910) 555-1234` with your actual Kova Team business number.

Also update the same in `agents/previewAgent.ts` in the banner.
