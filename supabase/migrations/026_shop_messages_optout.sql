-- 026: Ο πελάτης διαλέγει αν θέλει μηνύματα από τα καταστήματα (ανακοινώσεις, προσφορές).
-- Ρυθμίσεις → Ειδοποιήσεις → «Μηνύματα καταστημάτων» γράφει το profiles.shop_msgs.
-- Ανοιχτό από προεπιλογή: τα στέλνουν μόνο καταστήματα όπου έχει ήδη κλείσει (ήδη πελάτης), και κλείνει με ένα πάτημα.
-- Οι αυτόματες ειδοποιήσεις (υπενθύμιση, ακύρωση από την επιχείρηση, θέση από αναμονή, πακέτα) έρχονται πάντα.
-- Ο έλεγχος 2026-12-01 βρήκε ότι ο διακόπτης έμενε μόνο στο κινητό και η βάση έστελνε σε όλους.

alter table profiles add column if not exists shop_msgs boolean not null default true;

create or replace function owner_notify(p_business uuid, p_user uuid, p_title text, p_body text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare bname text; n int;
begin
  if not is_owner(p_business) then raise exception 'forbidden'; end if;
  if coalesce(trim(p_body),'') = '' then return jsonb_build_object('ok',false,'error','Γράψε μήνυμα'); end if;
  if length(p_body) > 1000 or length(coalesce(p_title,'')) > 120 then return jsonb_build_object('ok',false,'error','Πολύ μεγάλο μήνυμα'); end if;
  select name into bname from businesses where id=p_business;
  insert into notifications(user_id, title, body)
    select c.user_id, bname || coalesce(nullif(' · ' || trim(p_title), ' · '), ''), trim(p_body)
    from (select user_id from bookings where business_id=p_business
          union select user_id from memberships where business_id=p_business) c
    left join profiles p on p.id = c.user_id
    where (p_user is null or c.user_id = p_user)
      and coalesce(p.shop_msgs, true);
  get diagnostics n = row_count;
  return jsonb_build_object('ok', n > 0, 'sent', n, 'error', case when n = 0 then 'Δεν βρέθηκε πελάτης που δέχεται μηνύματα' end);
end $$;

grant execute on function owner_notify(uuid, uuid, text, text) to authenticated;

select mark_migration(26, '026_shop_messages_optout');
