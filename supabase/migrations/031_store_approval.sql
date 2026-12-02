-- 031 · Έγκριση νέων καταστημάτων από το SpotOn (Στάθης 2026-12-02)
-- Νέο κατάστημα που φτιάχνει ένας ιδιοκτήτης μπαίνει «σε αναμονή»: δεν φαίνεται στους πελάτες και δεν δέχεται κρατήσεις,
-- ώσπου ο super admin να πατήσει «Έγκριση» στο /admin. Χρησιμοποιεί την αναστολή του 010 (suspended_at),
-- με λόγο ακριβώς 'Περιμένει έγκριση' (το βλέπουν η εφαρμογή και το /admin). Τα υπάρχοντα καταστήματα δεν αλλάζουν.
-- Τρέχει μετά το 010.

-- Νέο κατάστημα → σε αναμονή. Όχι όταν το φτιάχνει super admin ή το SQL editor (auth.uid() κενό).
create or replace function biz_needs_approval() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is not null and not is_super_admin() then
    new.suspended_at := now();
    new.suspend_reason := 'Περιμένει έγκριση';
  end if;
  return new;
end $$;
drop trigger if exists businesses_need_approval on businesses;
create trigger businesses_need_approval before insert on businesses for each row execute function biz_needs_approval();

-- Ειδοποίηση στους super admin όταν μπαίνει νέο κατάστημα σε αναμονή (καμπανάκι + push).
create or replace function biz_tell_admins() returns trigger
language plpgsql security definer set search_path=public as $$
declare a uuid;
begin
  if new.suspend_reason = 'Περιμένει έγκριση' then
    for a in select user_id from platform_admins loop
      perform notify(a, 'Νέο κατάστημα για έγκριση', coalesce(new.name, 'Κατάστημα') || coalesce(' · ' || nullif(new.city, ''), '') || '. Άνοιξε το /admin → Καταστήματα.');
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists businesses_tell_admins on businesses;
create trigger businesses_tell_admins after insert on businesses for each row execute function biz_tell_admins();

-- Ο ιδιοκτήτης δεν μπορεί να βγάλει μόνος του το κατάστημα από αναμονή ή αναστολή (μόνο ο super admin).
create or replace function biz_keep_suspension() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is not null and not is_super_admin() then
    new.suspended_at := old.suspended_at;
    new.suspend_reason := old.suspend_reason;
  end if;
  return new;
end $$;
drop trigger if exists businesses_keep_suspension on businesses;
create trigger businesses_keep_suspension before update on businesses for each row execute function biz_keep_suspension();

-- Ενεργοποίηση καταστήματος σε αναμονή = έγκριση: άλλο μήνυμα στον ιδιοκτήτη και στο ιστορικό.
create or replace function admin_suspend_business(p_id uuid, p_on boolean, p_reason text default null) returns jsonb
language plpgsql security definer set search_path=public as $$
declare b businesses; was_pending boolean;
begin
  perform admin_guard();
  select suspend_reason = 'Περιμένει έγκριση' and suspended_at is not null into was_pending from businesses where id = p_id;
  update businesses set suspended_at = case when p_on then coalesce(suspended_at, now()) end,
    suspend_reason = case when p_on then nullif(btrim(coalesce(p_reason,'')), '') end
  where id = p_id returning * into b;
  if not found then return jsonb_build_object('ok', false, 'error', 'Δεν βρέθηκε'); end if;
  perform notify(b.owner_id, b.name, case
    when p_on then 'Το κατάστημα τέθηκε σε αναστολή από το SpotOn και δεν φαίνεται στους πελάτες.' || coalesce(' Λόγος: ' || b.suspend_reason, '')
    when was_pending then 'Το κατάστημά σου εγκρίθηκε! Φαίνεται πλέον στους πελάτες και δέχεται κρατήσεις.'
    else 'Το κατάστημα ενεργοποιήθηκε ξανά και φαίνεται στους πελάτες.' end);
  perform admin_note(case when p_on then 'Αναστολή καταστήματος' when was_pending then 'Έγκριση καταστήματος' else 'Ενεργοποίηση καταστήματος' end,
    'business', p_id, p_reason);
  return jsonb_build_object('ok', true);
end $$;

select mark_migration(31, '031_store_approval');
