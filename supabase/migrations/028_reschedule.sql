-- 028: Αλλαγή ώρας ραντεβού (έλεγχος 2026-12-01). Μέχρι τώρα ο πελάτης ακύρωνε και ξανάκλεινε (και μπορούσε να χάσει
-- την παλιά ώρα χωρίς να βρει νέα), και η επιχείρηση δεν μπορούσε να μεταφέρει ραντεβού.
-- Η ίδια κράτηση αλλάζει μέρα/ώρα: δεν πειράζονται πακέτα/επισκέψεις, η υπενθύμιση ξαναστέλνεται (trigger του 022),
-- η παλιά θέση πάει στην αναμονή. Πελάτης: μόνο ώρα που φαίνεται ελεύθερη και ως το όριο ακύρωσης.
-- Επιχείρηση: οποιαδήποτε ελεύθερη ώρα (και ραντεβού χωρίς λογαριασμό του 027)· ο πελάτης παίρνει ειδοποίηση.

-- Είναι ελεύθερη η νέα ώρα; Επιστρέφει το άτομο της ομάδας (κρατά το ίδιο όταν μπορεί) ή σηκώνει 'busy'.
-- Τρέχει αφού η κράτηση «παρκαριστεί» σε άλλη μέρα, ώστε να μη μετρά η ίδια.
create or replace function move_target(p_service uuid, p_date date, p_time time, p_staff uuid, p_client boolean) returns uuid
language plpgsql security definer set search_path=public as $$
declare s services; free uuid[]; sl record;
begin
  select * into s from services where id = p_service;
  if p_client then
    select * into sl from day_availability(p_service, p_date, null) a where a.slot_time = p_time;
    if not found or sl.free <= 0 then raise exception 'busy'; end if;
    if sl.staff_free is null then return p_staff; end if;
    return case when p_staff = any(sl.staff_free) then p_staff else sl.staff_free[1] end;
  end if;
  if exists (select 1 from day_overrides where business_id = s.business_id and date = p_date and closed) then raise exception 'busy'; end if;
  if s.capacity = 1 and cardinality(service_team(s.id)) > 0 then
    free := staff_free_at(s.id, p_date, p_time);
    if cardinality(free) = 0 then raise exception 'busy'; end if;
    return case when p_staff = any(free) then p_staff else free[1] end;
  end if;
  if slot_taken(s.id, p_date, p_time) >= slot_capacity(s.id, p_date, p_time) then raise exception 'busy'; end if;
  return p_staff;
end $$;
revoke all on function move_target(uuid, date, time, uuid, boolean) from public, anon, authenticated;

create or replace function reschedule_booking(p_booking uuid, p_date date, p_time time) returns jsonb
language plpgsql security definer set search_path=public as $$
declare bk bookings; e owner_entries; b businesses; own boolean; st uuid; local_now timestamp := now() at time zone 'Europe/Athens';
begin
  if p_date + p_time <= local_now then return jsonb_build_object('ok', false, 'error', 'Η ώρα έχει περάσει'); end if;

  -- Ραντεβού που έγραψε η επιχείρηση (027).
  select * into e from owner_entries where id = p_booking and kind = 'guest' and status = 'booked' for update;
  if found then
    if not is_owner(e.business_id) then raise exception 'forbidden'; end if;
    if e.date = p_date and e.time = p_time then return jsonb_build_object('ok', true); end if;
    perform pg_advisory_xact_lock(hashtext(e.business_id::text || p_date));
    begin
      update owner_entries set date = date '1900-01-01' where id = e.id;
      st := move_target(e.service_id, p_date, p_time, e.staff_id, false);
      update owner_entries set date = p_date, time = p_time, staff_id = st where id = e.id;
    exception when raise_exception then
      return jsonb_build_object('ok', false, 'error', 'Η ώρα δεν είναι ελεύθερη');
    end;
    if e.service_id is not null then perform promote_waitlist_slot(e.service_id, e.date, e.time); end if;
    return jsonb_build_object('ok', true);
  end if;

  select * into bk from bookings where id = p_booking and status = 'booked'
    and (user_id = auth.uid() or is_owner(business_id)) for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Η κράτηση δεν βρέθηκε'); end if;
  select * into b from businesses where id = bk.business_id;
  own := is_owner(b.id);
  if bk.date = p_date and bk.time = p_time then return jsonb_build_object('ok', true); end if;
  if not own and (bk.date + bk.time) - make_interval(mins => b.cancel_before_min) < local_now then
    return jsonb_build_object('ok', false, 'late', true, 'error', 'Η αλλαγή από εδώ έκλεισε. Πάρε τηλέφωνο το κατάστημα.'); end if;
  if exists (select 1 from bookings where service_id = bk.service_id and date = p_date and time = p_time and user_id = bk.user_id
      and status <> 'cancelled' and id <> bk.id) then
    return jsonb_build_object('ok', false, 'error', 'Έχεις ήδη κράτηση σε αυτή την ώρα'); end if;

  perform pg_advisory_xact_lock(hashtext(b.id::text || p_date));
  begin
    update bookings set date = date '1900-01-01' where id = bk.id;
    st := move_target(bk.service_id, p_date, p_time, bk.staff_id, not own);
    update bookings set date = p_date, time = p_time, staff_id = st where id = bk.id;
  exception when raise_exception then
    return jsonb_build_object('ok', false, 'error', 'Η ώρα δεν είναι ελεύθερη');
  end;
  perform promote_waitlist_slot(bk.service_id, bk.date, bk.time);
  if own and bk.user_id is distinct from auth.uid() then
    perform notify(bk.user_id, b.name, format('Η κράτησή σου %s %s μεταφέρθηκε από την επιχείρηση στις %s %s',
      to_char(bk.date, 'DD/MM'), to_char(bk.time, 'HH24:MI'), to_char(p_date, 'DD/MM'), to_char(p_time, 'HH24:MI')));
  end if;
  return jsonb_build_object('ok', true, 'staff_id', st, 'staff', (select name from staff where id = st));
end $$;
grant execute on function reschedule_booking(uuid, date, time) to authenticated;

select mark_migration(28, '028_reschedule');
