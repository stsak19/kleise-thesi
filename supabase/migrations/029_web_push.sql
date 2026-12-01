-- 029: Ειδοποιήσεις push στην ιστοσελίδα (Web Push), επιλογή Στάθη 2026-12-01.
-- Κάθε συσκευή που τις ανοίγει (Ρυθμίσεις → Ειδοποιήσεις → «Στη συσκευή») γράφεται στο push_subs.
-- Κάθε νέα γραμμή στο notifications (υπενθύμιση 022, ακύρωση/αλλαγή από το κατάστημα, αναμονή, πακέτα, μηνύματα)
-- καλεί την Edge Function «push» με το id της· εκείνη τη διαβάζει με το service key και τη στέλνει σε όλες τις συσκευές
-- του χρήστη. Δεν χρειάζεται κλειδί στη βάση: η function στέλνει μόνο ειδοποίηση που δεν έχει σταλεί (pushed_at)
-- και είναι των τελευταίων 10 λεπτών. Χρειάζεται pg_net (υπάρχει στη Supabase).

do $$ begin create extension if not exists pg_net; exception when others then raise notice 'pg_net λείπει (τοπικά)'; end $$;

create table if not exists push_subs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  endpoint text not null unique check (length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index if not exists push_subs_user on push_subs (user_id);
alter table push_subs enable row level security;
drop policy if exists "my push subs" on push_subs;
create policy "my push subs" on push_subs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table notifications add column if not exists pushed_at timestamptz;

-- Γράφει (ή μεταφέρει σε αυτόν τον χρήστη) τη συσκευή. Η ίδια συσκευή μπορεί να αλλάξει λογαριασμό.
create or replace function save_push_sub(p_endpoint text, p_p256dh text, p_auth text) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then return jsonb_build_object('ok', false); end if;
  insert into push_subs(user_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function save_push_sub(text, text, text) to authenticated;

create or replace function trg_notifications_push() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if exists (select 1 from push_subs where user_id = new.user_id) then
    begin
      perform net.http_post(
        url := 'https://tfuuleuzsahipzgtbuuo.supabase.co/functions/v1/push',
        body := jsonb_build_object('id', new.id),
        headers := '{"Content-Type": "application/json"}'::jsonb);
    exception when others then null; -- χωρίς pg_net (τοπικά) ή αν πέσει: η ειδοποίηση μένει στο καμπανάκι
    end;
  end if;
  return new;
end $$;
drop trigger if exists notifications_push on notifications;
create trigger notifications_push after insert on notifications for each row execute function trg_notifications_push();

select mark_migration(29, '029_web_push');
