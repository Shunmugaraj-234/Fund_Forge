-- FundForge: Supabase PostgreSQL schema (UUID PKs) + RLS policies
-- Intentionally written as a single migration file.
-- Run in Supabase SQL editor or via: supabase db push (adjust settings as needed).

create extension if not exists pgcrypto;

-- ===============
-- 1) Enums
-- ===============
create type public.role_enum as enum ('startup','investor','admin');
create type public.verification_status_enum as enum ('pending','verified','rejected');
create type public.request_status_enum as enum ('pending','approved','rejected');
create type public.meeting_status_enum as enum ('scheduled','completed','cancelled');
create type public.notification_type_enum as enum ('message','match','interest','funding_update','meeting','verification','system');
create type public.feedback_category_enum as enum ('team','product','market','scalability','communication','transparency','professionalism');
create type public.report_status_enum as enum ('pending','resolved');
create type public.review_type_enum as enum ('rating');

-- Ratings score constrained as int 1-5 (schema requested via enum, but safe with int check)
-- If you prefer enum instead of check, swap below.

-- ===============
-- 2) Functions / Triggers
-- ===============
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ===============
-- 3) Profiles
-- ===============
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  role public.role_enum not null,
  email text not null,
  full_name text not null,
  avatar_url text,
  country text,
  state text,
  city text,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_email_unique unique (email)
);

create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Supabase Auth users reference
alter table public.profiles
add constraint profiles_auth_user_fk
foreign key (id) references auth.users(id)
on delete cascade;

-- ===============
-- 4) Startups
-- ===============
create table if not exists public.startups (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null,
  startup_name text not null,
  description text,
  industry text,
  funding_stage text,
  website text,
  revenue numeric(20,2) not null default 0,
  team_size integer not null default 0,
  founding_year integer,
  readiness_score integer not null default 0,
  trust_score integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint startups_profile_fk
    foreign key (profile_id) references public.profiles(id)
    on delete cascade,
  constraint startups_profile_unique unique (profile_id)
);

create trigger trg_startups_updated_at
before update on public.startups
for each row execute function public.set_updated_at();

create index if not exists idx_startups_profile_id on public.startups(profile_id);
create index if not exists idx_startups_industry on public.startups(industry);
create index if not exists idx_startups_funding_stage on public.startups(funding_stage);
create index if not exists idx_startups_readiness_score on public.startups(readiness_score);

-- ===============
-- 5) Investors
-- ===============
create table if not exists public.investors (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null,
  organization text not null,
  bio text,
  preferred_industries text[] not null default '{}',
  preferred_locations text[] not null default '{}',
  investment_min numeric(20,2) not null default 0,
  investment_max numeric(20,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint investors_profile_fk
    foreign key (profile_id) references public.profiles(id)
    on delete cascade,
  constraint investors_profile_unique unique (profile_id)
);

create trigger trg_investors_updated_at
before update on public.investors
for each row execute function public.set_updated_at();

create index if not exists idx_investors_profile_id on public.investors(profile_id);
create index if not exists idx_investors_investment_range on public.investors(investment_min, investment_max);

-- ===============
-- 6) Funding Requests
-- ===============
create table if not exists public.funding_requests (
  id uuid primary key default gen_random_uuid(),
  startup_id uuid not null,
  amount_requested numeric(20,2) not null,
  equity_offered numeric(20,2) not null,
  purpose text not null,
  status public.request_status_enum not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_requests_startup_fk
    foreign key (startup_id) references public.startups(id)
    on delete cascade
);

create trigger trg_funding_requests_updated_at
before update on public.funding_requests
for each row execute function public.set_updated_at();

create index if not exists idx_funding_requests_startup_id on public.funding_requests(startup_id);
create index if not exists idx_funding_requests_status on public.funding_requests(status);
create index if not exists idx_funding_requests_amount on public.funding_requests(amount_requested);

-- ===============
-- 7) Funding Interests
-- ===============
create table if not exists public.funding_interests (
  id uuid primary key default gen_random_uuid(),
  investor_id uuid not null,
  funding_request_id uuid not null,
  created_at timestamptz not null default now(),
  constraint funding_interests_investor_fk
    foreign key (investor_id) references public.investors(id)
    on delete cascade,
  constraint funding_interests_request_fk
    foreign key (funding_request_id) references public.funding_requests(id)
    on delete cascade,
  constraint funding_interests_investor_req_unique unique (investor_id, funding_request_id)
);

create index if not exists idx_funding_interests_investor_id on public.funding_interests(investor_id);
create index if not exists idx_funding_interests_request_id on public.funding_interests(funding_request_id);

-- ===============
-- 8) Match Scores
-- ===============
create table if not exists public.match_scores (
  id uuid primary key default gen_random_uuid(),
  startup_id uuid not null,
  investor_id uuid not null,
  score integer not null,
  created_at timestamptz not null default now(),
  constraint match_scores_startup_fk
    foreign key (startup_id) references public.startups(id)
    on delete cascade,
  constraint match_scores_investor_fk
    foreign key (investor_id) references public.investors(id)
    on delete cascade,
  constraint match_scores_unique unique (startup_id, investor_id),
  constraint match_scores_score_check check (score >= 0 and score <= 100)
);

create index if not exists idx_match_scores_startup_id on public.match_scores(startup_id);
create index if not exists idx_match_scores_investor_id on public.match_scores(investor_id);
create index if not exists idx_match_scores_score on public.match_scores(score);

-- ===============
-- 9) Conversations
-- ===============
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  startup_id uuid not null,
  investor_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversations_startup_fk
    foreign key (startup_id) references public.startups(id)
    on delete cascade,
  constraint conversations_investor_fk
    foreign key (investor_id) references public.investors(id)
    on delete cascade,
  constraint conversations_unique_pair unique (startup_id, investor_id)
);

create trigger trg_conversations_updated_at
before update on public.conversations
for each row execute function public.set_updated_at();

create index if not exists idx_conversations_startup_id on public.conversations(startup_id);
create index if not exists idx_conversations_investor_id on public.conversations(investor_id);

-- ===============
-- 10) Messages
-- ===============
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  sender_id uuid not null,
  content text not null default '',
  attachment_url text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint messages_conversation_fk
    foreign key (conversation_id) references public.conversations(id)
    on delete cascade,
  constraint messages_sender_fk
    foreign key (sender_id) references public.profiles(id)
    on delete restrict,
  constraint messages_content_or_attachment_check
    check (content <> '' or attachment_url is not null)
);

create index if not exists idx_messages_conversation_id_created_at on public.messages(conversation_id, created_at);
create index if not exists idx_messages_sender_id on public.messages(sender_id);

-- ===============
-- 11) Meetings
-- ===============
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  startup_id uuid not null,
  investor_id uuid not null,
  scheduled_at timestamptz not null,
  status public.meeting_status_enum not null default 'scheduled',
  meeting_link text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint meetings_startup_fk
    foreign key (startup_id) references public.startups(id)
    on delete cascade,
  constraint meetings_investor_fk
    foreign key (investor_id) references public.investors(id)
    on delete cascade
);

create trigger trg_meetings_updated_at
before update on public.meetings
for each row execute function public.set_updated_at();

create index if not exists idx_meetings_startup_id on public.meetings(startup_id);
create index if not exists idx_meetings_investor_id on public.meetings(investor_id);
create index if not exists idx_meetings_scheduled_at on public.meetings(scheduled_at);

-- ===============
-- 12) Ratings
-- ===============
create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  reviewer_id uuid not null,
  target_id uuid not null,
  score integer not null,
  review_type public.review_type_enum not null default 'rating',
  review text,
  created_at timestamptz not null default now(),
  constraint ratings_reviewer_fk
    foreign key (reviewer_id) references public.profiles(id)
    on delete cascade,
  constraint ratings_score_check check (score >= 1 and score <= 5),
  constraint ratings_reviewer_target_unique unique (reviewer_id, target_id)
);

create index if not exists idx_ratings_reviewer_id on public.ratings(reviewer_id);
create index if not exists idx_ratings_target_id on public.ratings(target_id);

-- ===============
-- 13) Feedback
-- ===============
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  startup_id uuid not null,
  investor_id uuid not null,
  category public.feedback_category_enum not null,
  comment text not null default '',
  created_at timestamptz not null default now(),
  constraint feedback_startup_fk
    foreign key (startup_id) references public.startups(id)
    on delete cascade,
  constraint feedback_investor_fk
    foreign key (investor_id) references public.investors(id)
    on delete cascade,
  constraint feedback_unique unique (startup_id, investor_id, category)
);

create index if not exists idx_feedback_startup_id on public.feedback(startup_id);
create index if not exists idx_feedback_investor_id on public.feedback(investor_id);

-- ===============
-- 14) Notifications
-- ===============
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null,
  title text not null,
  message text not null,
  type public.notification_type_enum not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_profile_fk
    foreign key (profile_id) references public.profiles(id)
    on delete cascade
);

create index if not exists idx_notifications_profile_id_created_at on public.notifications(profile_id, created_at);
create index if not exists idx_notifications_unread on public.notifications(profile_id) where read_at is null;

-- ===============
-- 15) Documents
-- ===============
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  startup_id uuid not null,
  file_url text not null,
  file_type text not null,
  verification_status public.verification_status_enum not null default 'pending',
  created_at timestamptz not null default now(),
  constraint documents_startup_fk
    foreign key (startup_id) references public.startups(id)
    on delete cascade
);

create index if not exists idx_documents_startup_id on public.documents(startup_id);
create index if not exists idx_documents_verification_status on public.documents(verification_status);

-- ===============
-- 16) Verifications
-- ===============
create table if not exists public.verifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null,
  status public.verification_status_enum not null default 'pending',
  reviewed_by uuid,
  reviewed_at timestamptz,
  comments text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint verifications_profile_fk
    foreign key (profile_id) references public.profiles(id)
    on delete cascade,
  constraint verifications_reviewed_by_fk
    foreign key (reviewed_by) references public.profiles(id)
    on delete set null
);

create trigger trg_verifications_updated_at
before update on public.verifications
for each row execute function public.set_updated_at();

create index if not exists idx_verifications_profile_id on public.verifications(profile_id);
create index if not exists idx_verifications_status on public.verifications(status);

-- ===============
-- 17) Milestones
-- ===============
create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  startup_id uuid not null,
  title text not null,
  description text,
  achieved_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint milestones_startup_fk
    foreign key (startup_id) references public.startups(id)
    on delete cascade
);

create index if not exists idx_milestones_startup_id on public.milestones(startup_id);
create index if not exists idx_milestones_achieved_at on public.milestones(achieved_at);

-- ===============
-- 18) Bookmarks
-- ===============
create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  investor_id uuid not null,
  startup_id uuid not null,
  created_at timestamptz not null default now(),
  constraint bookmarks_investor_fk
    foreign key (investor_id) references public.investors(id)
    on delete cascade,
  constraint bookmarks_startup_fk
    foreign key (startup_id) references public.startups(id)
    on delete cascade,
  constraint bookmarks_unique unique (investor_id, startup_id)
);

create index if not exists idx_bookmarks_investor_id on public.bookmarks(investor_id);
create index if not exists idx_bookmarks_startup_id on public.bookmarks(startup_id);

-- ===============
-- 19) Reports
-- ===============
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null,
  target_id uuid not null,
  reason text not null,
  status public.report_status_enum not null default 'pending',
  details text,
  created_at timestamptz not null default now(),
  constraint reports_reporter_fk
    foreign key (reporter_id) references public.profiles(id)
    on delete cascade
);

create index if not exists idx_reports_reporter_id on public.reports(reporter_id);
create index if not exists idx_reports_target_id on public.reports(target_id);
create index if not exists idx_reports_status on public.reports(status);

-- ===============
-- 20) Admin logs
-- ===============
create table if not exists public.admin_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null,
  action text not null,
  entity_type text not null,
  entity_id uuid not null,
  created_at timestamptz not null default now(),
  details text,
  constraint admin_logs_admin_fk
    foreign key (admin_id) references public.profiles(id)
    on delete cascade
);

create index if not exists idx_admin_logs_admin_id_created_at on public.admin_logs(admin_id, created_at);

-- ===============
-- 21) RLS + Policies
-- ===============
-- Helper: current role
create or replace function public.current_role()
returns public.role_enum language plpgsql stable as $$
begin
  return (select role from public.profiles where id = auth.uid());
end;
$$;

-- Enable RLS
alter table public.profiles enable row level security;
alter table public.startups enable row level security;
alter table public.investors enable row level security;
alter table public.funding_requests enable row level security;
alter table public.funding_interests enable row level security;
alter table public.match_scores enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.meetings enable row level security;
alter table public.ratings enable row level security;
alter table public.feedback enable row level security;
alter table public.notifications enable row level security;
alter table public.documents enable row level security;
alter table public.verifications enable row level security;
alter table public.milestones enable row level security;
alter table public.bookmarks enable row level security;
alter table public.reports enable row level security;
alter table public.admin_logs enable row level security;

-- ===============
-- Profiles policies
-- ===============
create policy "profiles_select_own_or_admin"
on public.profiles
for select
using (id = auth.uid() OR public.current_role() = 'admin');

create policy "profiles_update_own_startup"
on public.profiles
for update
using (id = auth.uid() AND public.current_role() = role_enum('startup'))
with check (id = auth.uid());

create policy "profiles_update_own_investor"
on public.profiles
for update
using (id = auth.uid() AND public.current_role() = role_enum('investor'))
with check (id = auth.uid());

create policy "profiles_admin_all"
on public.profiles
for all
using (public.current_role() = 'admin')
with check (public.current_role() = 'admin');

-- ===============
-- Startups policies
-- Startup: manage own startup; view public startups
-- Investor: can view public startups but not manage
-- ===============
create policy "startups_manage_own_startup"
on public.startups
for all
using (profile_id = (select id from public.profiles where id = auth.uid()))
with check (profile_id = (select id from public.profiles where id = auth.uid()));

create policy "startups_view_public"
on public.startups
for select
using (true);

-- ===============
-- Investors policies
-- ===============
create policy "investors_manage_own_investor"
on public.investors
for all
using (profile_id = (select id from public.profiles where id = auth.uid()))
with check (profile_id = (select id from public.profiles where id = auth.uid()));

-- investors list can be public
create policy "investors_view_public"
on public.investors
for select
using (true);

-- ===============
-- Funding requests policies
-- Startup owns its funding requests
-- Investors can read public funding requests
-- Admin full access
-- ===============
create policy "funding_requests_manage_own_startups"
on public.funding_requests
for all
using (
  startup_id in (select s.id from public.startups s where s.profile_id = auth.uid())
)
with check (
  startup_id in (select s.id from public.startups s where s.profile_id = auth.uid())
);

create policy "funding_requests_read_public"
on public.funding_requests
for select
using (true);

-- ===============
-- Funding interests policies
-- Investor can manage own interests
-- ===============
create policy "funding_interests_manage_own_investor"
on public.funding_interests
for all
using (investor_id in (select i.id from public.investors i where i.profile_id = auth.uid()))
with check (investor_id in (select i.id from public.investors i where i.profile_id = auth.uid()));

-- read public? allow select
create policy "funding_interests_read_all"
on public.funding_interests
for select
using (true);

-- ===============
-- Match scores policies
-- read public
-- ===============
create policy "match_scores_read_public"
on public.match_scores
for select
using (true);

create policy "match_scores_manage_admin"
on public.match_scores
for all
using (public.current_role() = 'admin')
with check (public.current_role() = 'admin');

-- ===============
-- Conversations policies
-- Startup: chat only in their conversations
-- Investor: chat only in their conversations
-- Admin full access
-- ===============
create policy "conversations_participants_all"
on public.conversations
for all
using (
  public.current_role() = 'admin'
  OR startup_id in (select s.id from public.startups s where s.profile_id = auth.uid())
  OR investor_id in (select i.id from public.investors i where i.profile_id = auth.uid())
)
with check (
  public.current_role() = 'admin'
  OR startup_id in (select s.id from public.startups s where s.profile_id = auth.uid())
  OR investor_id in (select i.id from public.investors i where i.profile_id = auth.uid())
);

-- ===============
-- Messages policies
-- Startup/Investor can read/write only if they are participants.
-- ===============
create policy "messages_participants_read"
on public.messages
for select
using (
  public.current_role() = 'admin'
  OR conversation_id in (
    select c.id
    from public.conversations c
    join public.startups s on s.id = c.startup_id
    join public.investors i on i.id = c.investor_id
    where s.profile_id = auth.uid() OR i.profile_id = auth.uid()
  )
);

create policy "messages_participants_insert"
on public.messages
for insert
with check (
  sender_id = auth.uid()
  AND conversation_id in (
    select c.id
    from public.conversations c
    join public.startups s on s.id = c.startup_id
    join public.investors i on i.id = c.investor_id
    where s.profile_id = auth.uid() OR i.profile_id = auth.uid()
  )
);

create policy "messages_participants_update"
on public.messages
for update
using (public.current_role() = 'admin' OR sender_id = auth.uid())
with check (true);

-- ===============
-- Meetings policies
-- participants manage their meetings; admin full access
-- ===============
create policy "meetings_manage_participants"
on public.meetings
for all
using (
  public.current_role() = 'admin'
  OR startup_id in (select s.id from public.startups s where s.profile_id = auth.uid())
  OR investor_id in (select i.id from public.investors i where i.profile_id = auth.uid())
)
with check (
  public.current_role() = 'admin'
  OR startup_id in (select s.id from public.startups s where s.profile_id = auth.uid())
  OR investor_id in (select i.id from public.investors i where i.profile_id = auth.uid())
);

-- ===============
-- Ratings policies
-- public select; reviewers manage their rating
-- ===============
create policy "ratings_read_public"
on public.ratings
for select
using (true);

create policy "ratings_manage_reviewer_or_admin"
on public.ratings
for all
using (
  public.current_role() = 'admin' OR reviewer_id = auth.uid()
)
with check (
  public.current_role() = 'admin' OR reviewer_id = auth.uid()
);

-- ===============
-- Feedback policies
-- participants manage; admin full access
-- ===============
create policy "feedback_manage_participants"
on public.feedback
for all
using (
  public.current_role() = 'admin'
  OR startup_id in (select s.id from public.startups s where s.profile_id = auth.uid())
  OR investor_id in (select i.id from public.investors i where i.profile_id = auth.uid())
)
with check (
  public.current_role() = 'admin'
  OR startup_id in (select s.id from public.startups s where s.profile_id = auth.uid())
  OR investor_id in (select i.id from public.investors i where i.profile_id = auth.uid())
);

-- ===============
-- Notifications policies
-- owner read/write; admin full access
-- ===============
create policy "notifications_select_own_or_admin"
on public.notifications
for select
using (profile_id = auth.uid() OR public.current_role() = 'admin');

create policy "notifications_all_own_or_admin"
on public.notifications
for all
using (profile_id = auth.uid() OR public.current_role() = 'admin')
with check (profile_id = auth.uid() OR public.current_role() = 'admin');

-- ===============
-- Documents policies
-- owners (startup) manage; read public; admin full access
-- ===============
create policy "documents_manage_own_startups"
on public.documents
for all
using (
  startup_id in (select s.id from public.startups s where s.profile_id = auth.uid())
  OR public.current_role() = 'admin'
)
with check (
  startup_id in (select s.id from public.startups s where s.profile_id = auth.uid())
  OR public.current_role() = 'admin'
);

create policy "documents_read_public"
on public.documents
for select
using (true);

-- ===============
-- Verifications policies
-- admin full access; users select own
-- ===============
create policy "verifications_admin_all"
on public.verifications
for all
using (public.current_role() = 'admin')
with check (public.current_role() = 'admin');

create policy "verifications_select_own"
on public.verifications
for select
using (profile_id = auth.uid());

-- ===============
-- Milestones policies
-- startup owner manage; read public; admin full access
-- ===============
create policy "milestones_manage_own_startups"
on public.milestones
for all
using (
  startup_id in (select s.id from public.startups s where s.profile_id = auth.uid())
  OR public.current_role() = 'admin'
)
with check (
  startup_id in (select s.id from public.startups s where s.profile_id = auth.uid())
  OR public.current_role() = 'admin'
);

create policy "milestones_read_public"
on public.milestones
for select
using (true);

-- ===============
-- Bookmarks policies
-- investor manage own bookmarks; read public; admin full access
-- ===============
create policy "bookmarks_manage_investor_or_admin"
on public.bookmarks
for all
using (
  public.current_role() = 'admin'
  OR investor_id in (select i.id from public.investors i where i.profile_id = auth.uid())
)
with check (
  public.current_role() = 'admin'
  OR investor_id in (select i.id from public.investors i where i.profile_id = auth.uid())
);

create policy "bookmarks_read_public"
on public.bookmarks
for select
using (true);

-- ===============
-- Reports policies
-- reporter manage; admin full access
-- ===============
create policy "reports_manage_reporter_or_admin"
on public.reports
for all
using (
  public.current_role() = 'admin' OR reporter_id = auth.uid()
)
with check (
  public.current_role() = 'admin' OR reporter_id = auth.uid()
);

create policy "reports_read_public"
on public.reports
for select
using (public.current_role() = 'admin');

-- ===============
-- Admin logs policies
-- admin only
-- ===============
create policy "admin_logs_admin_only"
on public.admin_logs
for all
using (public.current_role() = 'admin')
with check (public.current_role() = 'admin');

