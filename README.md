# IronLog — Hypertrophy & Progression Tracker (PWA)

A mobile-first, accessible **Workout & Hypertrophy Progression Tracker** built with **React + TypeScript + Tailwind CSS + Recharts + Supabase Cloud Database**, ready to deploy on **Netlify**.

Every routine, workout log, set, PR, custom exercise, and body weight weigh-in is stored securely in **Supabase (PostgreSQL + Auth)** — never trapped on a single phone.

---

## Features

- **Cloud Auth & Security:** Email/password signup & login via Supabase Auth with strict Row Level Security (RLS) so each user only accesses their own data.
- **Custom Split & Routine Builder:** Create, edit, duplicate, and reorder splits (Push/Pull/Legs, Upper/Lower, Rest Days) with per-exercise rep ranges, RIR, weight increments, rest timers, and form cues.
- **Active Workout Logger:** Crisp tabular set table (`W` warm-up / working / `D` drop sets), previous cloud performance, one-tap copy previous, quick `-`/`+` weight steppers, drag-and-drop & thumb reorder, exercise swap, and gym-signal network resilience sync queue.
- **Smart Double Progression Auto-Coach:** Deterministic rules for **Increase Weight**, **Push Reps**, **Consolidate Form**, **2-Session Fatigue Check** (amber alert), and **Automatic PR Detection** (Weight PR, Rep PR, Epley e1RM PR).
- **Floating Auto-Start Rest Timer:** Progress track, `-15s`, `+15s`, `Skip`, optional audio chime & vibration alert, plus screen-reader announcements (`aria-live`).
- **Analytics Dashboard (Recharts):** Exercise progression (e1RM / Top Set / Volume), weekly tonnage bars, 8-week consistency heatmap, muscle group weekly working sets, and body weight trend chart.
- **History & Data Portability:** Chronological list + month calendar view, edit/delete sessions, JSON backup export, CSV export, and one-click **Seed 3 Weeks of Sample Data** / **Clear Sample Data**.
- **WCAG AA Accessible & PWA Ready:** Obsidian dark mode + high-contrast light mode, 44×44px touch targets, keyboard focus rings, ARIA labels, and installable `manifest.json` ("Add to Home Screen").

---

## Beginner Setup Guide

### Step 1: Set up Supabase (Cloud Database)

1. Go to [supabase.com](https://supabase.com/dashboard) and open (or create) your free project.
2. In the left menu, click **SQL Editor → New query**.
3. Open [`supabase/schema.sql`](./supabase/schema.sql) from this project, copy everything inside, paste it into the SQL Editor, and click **Run**.
4. Go to **Project Settings → API Keys** and copy:
   - **Project URL** (`https://xxxxx.supabase.co`)
   - **Publishable / anon key** (`sb_publishable_...` or `eyJ...`)

### Step 2: Configure Environment Variables Locally

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Paste your two Supabase values into `.env`:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
   ```
3. **Important:** `.env` is already inside `.gitignore` so your keys are never committed to GitHub.

### Step 3: Run Locally

```bash
npm install
npm run dev
```

Open the local URL printed in your terminal.

---

## Deploy to Netlify (2 Minutes)

1. Push this repository to **GitHub**.
2. Sign in at [app.netlify.com](https://app.netlify.com) and click **Add new site → Import an existing project**.
3. Choose **GitHub** and select your `workout-tracker` repository.
4. Netlify automatically reads [`netlify.toml`](./netlify.toml):
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
5. Before clicking Deploy (or right after under **Site configuration → Environment variables**), add these two variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
6. Click **Deploy site**!
7. In Supabase (**Authentication → URL Configuration**), add your live Netlify URL (e.g., `https://your-app.netlify.app`) to **Site URL** and **Redirect URLs** so email confirmations redirect smoothly.

### Install as an App on Your Phone (PWA)

- **Android (Chrome):** Open your Netlify URL → menu (`⋮`) → **Add to Home screen / Install app**.
- **iPhone (Safari):** Open your Netlify URL → Share icon → **Add to Home Screen**.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4
- **Charts & Icons:** Recharts, Lucide React
- **Backend / Auth:** Supabase (`@supabase/supabase-js`, PostgreSQL + RLS)
- **Hosting:** Netlify (static SPA with `netlify.toml` fallback redirect)
