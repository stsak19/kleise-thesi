-- 030: Τα κλειδιά VAPID του push (029) τα φτιάχνει μόνη της η Edge Function «push» την πρώτη φορά και τα κρατά εδώ,
-- ώστε να μη χρειάζεται να μπουν με το χέρι στα Secrets (2026-12-01). Το ιδιωτικό κλειδί το διαβάζει μόνο το service key
-- (RLS χωρίς καμία πολιτική)· η εφαρμογή παίρνει μόνο το δημόσιο με την push_public_key().
-- Αν υπάρχουν VAPID_* στα Secrets της function, έχουν προτεραιότητα.

create table if not exists push_config (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_key text not null,
  created_at timestamptz not null default now()
);
alter table push_config enable row level security;
revoke all on push_config from anon, authenticated;

create or replace function push_public_key() returns text
language sql stable security definer set search_path=public as $$ select public_key from push_config where id = 1 $$;
grant execute on function push_public_key() to anon, authenticated;

select mark_migration(30, '030_push_keys');
