## CAPT MARINE - SIRE2.0 Readiness Web App

AI-assisted preparation system for SIRE2.0 inspection workflows on Oil and Chemical Tankers.

Core features:
- Bilingual UI (Thai/English) with marine terms preserved in English
- Vessel creation and Tanker Type selection
- SIRE2.0 workflow modules: HVPQ, Certificate, Crew Matrix, PIQ, Vessel Photograph, Q88, Pre-SIRE2.0
- Save Draft at any time with auto-running document number (`CM-000001`, ...)
- Observation draft panel and copy-ready AI summary text
- Certificate export to CSV and Excel
- Supabase-backed storage and database integration

## Tech Stack
- Next.js 16 (App Router, TypeScript)
- Supabase (Postgres + Storage)
- Vercel (deployment)
- GitHub (source control)

## 1) Local Setup

Install dependencies:

```bash
npm install
```

Create environment file:

```bash
copy .env.example .env.local
```

Fill values in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

Run development server:

```bash
npm run dev
```

## 2) Supabase Setup

In Supabase SQL editor, run:
- `supabase/schema.sql`

Create a storage bucket named `sire-files` (public or private based on your policy).

## 3) GitHub Workflow

```bash
git init
git add .
git commit -m "Initial CAPT MARINE SIRE2.0 app"
git branch -M main
git remote add origin <your-github-repository-url>
git push -u origin main
```

## 4) Deploy to Vercel

1. Import GitHub repository into Vercel.
2. Add environment variables from `.env.local` into Vercel Project Settings.
3. Deploy.

## Project Structure

- `src/app/page.tsx`: main entry page
- `src/components/app-shell.tsx`: all SIRE2.0 module UI and workflow actions
- `src/app/api/draft/save/route.ts`: Save Draft API with running document number
- `src/app/api/summary/route.ts`: AI summary generator endpoint
- `src/app/api/uploads/route.ts`: Supabase Storage uploader endpoint
- `src/app/api/export/certificates/route.ts`: CSV/Excel export endpoint
- `src/lib/ai.ts`: rule-based AI checks and summary builder
- `supabase/schema.sql`: database schema and policies

## Theme Customization

Global theme variables are centralized in:
- `src/app/globals.css`

Edit `:root` color tokens (`--background`, `--foreground`, `--paper`, `--line`, `--muted`) to change all pages consistently.

