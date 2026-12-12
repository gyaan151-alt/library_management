# Library Manager SaaS (React + Vite + Supabase + Resend)

## Security & Architecture Highlights
1. **Environment Variables (`.env.example`)**: Supabase URL and Anon Key are loaded via `import.meta.env.VITE_SUPABASE_*`.
2. **Row Level Security (`supabase/supabase-rls.sql`)**: Enforces `auth.uid() = owner_uid` isolation across `libraries` and `students`.
3. **Resend Auto-Email System (`supabase/functions/send-library-email/index.ts`)**: Sends formatted HTML + plain-text emails via Resend API on Student Registration, Fee Payment / Renewal Receipt, Fee Reminder, Membership Expiry, Password Reset, and Library Notifications.
4. **91-Prefixed Phone Normalization (`toWa91`)**: Stores 10-digit Indian numbers as `91XXXXXXXXXX` directly in the database.

## Setup & Deploy Steps
1. Install dependencies & configure `.env`:
   ```bash
   npm install
   cp .env.example .env
   ```
2. Run `supabase/supabase-rls.sql` in your Supabase SQL Editor.
3. Configure Resend API Key in Supabase Secrets & deploy the Edge Function:
   ```bash
   supabase secrets set RESEND_API_KEY=re_your_actual_resend_api_key RESEND_FROM_EMAIL="Library Manager <onboarding@resend.dev>"
   supabase functions deploy send-library-email
   ```
   *(Note: In Resend's free tier without a custom verified domain, `From` uses `onboarding@resend.dev` and `Reply-To` uses `gyaan151@gmail.com`; once you verify your own domain in Resend, update `RESEND_FROM_EMAIL` to your domain email.)*
4. Run locally or build for Netlify:
   ```bash
   npm run dev
   npm run build
   ```
