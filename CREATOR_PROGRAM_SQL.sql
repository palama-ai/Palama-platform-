-- Palama Creator Program Schema (Global Program + Affiliate Attribution)
-- Run once in Supabase Dashboard -> SQL Editor.

CREATE TABLE IF NOT EXISTS public.creator_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  category text NOT NULL CHECK (category IN ('tech', 'productivity', 'ugc')),
  primary_platform text NOT NULL,
  channel_url text NOT NULL,
  audience_size text NOT NULL,
  content_plan text NOT NULL,
  referral_slug text NOT NULL,
  pilot_cohort text NOT NULL DEFAULT 'global-en',
  collaboration_model text NOT NULL DEFAULT 'pro_affiliate',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'waitlisted', 'declined')),
  reviewer_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_creator_applications_email_lower
  ON public.creator_applications (lower(email));

CREATE INDEX IF NOT EXISTS idx_creator_applications_status_created
  ON public.creator_applications (status, created_at DESC);

ALTER TABLE public.creator_applications ENABLE ROW LEVEL SECURITY;

-- Applicants signed into Supabase can read their own application by email;
-- public submissions & admin reviews are handled server-side with service_role.
DROP POLICY IF EXISTS "creator_applications_select_own" ON public.creator_applications;
CREATE POLICY "creator_applications_select_own"
  ON public.creator_applications
  FOR SELECT
  TO authenticated
  USING (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.creator_applications FROM PUBLIC, anon, authenticated;

-- Attribution & Outcome Funnel Ledger (accepted creators)
CREATE TABLE IF NOT EXISTS public.creator_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_application_id uuid REFERENCES public.creator_applications(id) ON DELETE SET NULL,
  referral_slug text NOT NULL,
  referred_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  signed_up_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz,
  retained_at timestamptz,
  converted_paid_at timestamptz,
  plan_tier text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_referrals_slug_created
  ON public.creator_referrals (referral_slug, created_at DESC);

ALTER TABLE public.creator_referrals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.creator_referrals FROM PUBLIC, anon, authenticated;
