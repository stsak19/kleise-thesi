-- 027: Η επιχείρηση γράφει μόνη της ραντεβού (από τηλέφωνο ή από την πόρτα, χωρίς λογαριασμό πελάτη)
-- και κλείνει ώρες (π.χ. γιατρός 12:00–13:00). Εκδοχή Γ, επιλογή Στάθη 2026-12-01.
-- Ξεχωριστός πίνακας owner_entries (όχι bookings), ώστε τίποτα από όσα περιμένουν πελάτη με λογαριασμό
-- (ειδοποιήσεις, υπενθυμίσεις, πακέτα, admin) να μη σπάσει. Μετράνε όμως στη διαθεσιμότητα.
-- Επίσης διόρθωση (έλεγχος 2026-12-01): σε κατάστημα ΧΩΡΙΣ ομάδα, δύο ατομικά ραντεβού διαφορετικών υπηρεσιών
-- που πέφτουν το ένα πάνω στο άλλο δεν επιτρέπονται πια (το κατάστημα είναι ένα άτομο).

create table if not exists owner_entries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  kind text not null check (kind in ('guest', 'block')),
  service_id uuid references services on delete set null,
  staff_id uuid references staff on delete set null,
  date date not null,
  time time not null,
  minutes int not null check (minutes between 5 and 1440),
  name text check (length(name) <= 80),
  phone text check (length(phone) <= 30),
  note text check (length(note) <= 200),
  status booking_status not null default 'booked',
  created_at timestamptz not null default now()
);
create index if not exists owner_entries_day on owner_entries (business_id, date);
alter table owner_entries enable row level security;
drop policy if exists "owner entries read" on owner_entries;
create policy "owner entries read" on owner_entries for select using (is_owner(business_id));

-- Πιάνεται αυτό το διάστημα από κάτι που έγραψε η επιχείρηση; (κλειστή ώρα για όλους, ή για το άτομο, ή ραντεβού του ατόμου)
-- p_staff null = κατάστημα χωρίς ομάδα: μετράνε όλα τα ραντεβού χωρίς άτομο και οι κλειστές ώρες για όλους.
create or replace function owner_busy(p_business uuid, p_date date, p_time time, p_minutes int, p_staff uuid) returns boolean
language sql stable security definer set search_path=public as $$
  select exists (select 1 from owner_entries e
    where e.business_id = p_business and e.date = p_date and e.status <> 'cancelled'
      and e.time < p_time + make_interval(mins => p_minutes) and p_time < e.time + make_interval(mins => e.minutes)
      and ((e.kind = 'block' and e.staff_id is null)
        or (p_staff is not null and e.staff_id = p_staff)
        or (p_staff is null and e.kind = 'guest' and e.staff_id is null))) $$;

-- Θέσεις που πιάστηκαν σε μια ώρα (χωρίς ομάδα).
create or replace function slot_taken(p_service uuid, p_date date, p_time time) returns int
language plpgsql stable security definer set search_path=public as $$
declare s services;
begin
  select * into s from services where id = p_service;
  if not found then return 0; end if;
  -- κλειστή ώρα για όλο το κατάστημα: γεμάτο
  if exists (select 1 from owner_entries e where e.business_id = s.business_id and e.date = p_date and e.status <> 'cancelled'
      and e.kind = 'block' and e.staff_id is null
      and e.time < p_time + make_interval(mins => s.duration_min) and p_time < e.time + make_interval(mins => e.minutes)) then
    return greatest(slot_capacity(p_service, p_date, p_time), 1);
  end if;
  -- μάθημα: πελάτες με λογαριασμό + όσους έγραψε η επιχείρηση σε αυτό το μάθημα
  if s.capacity > 1 then
    return (select count(*) from bookings where service_id = p_service and date = p_date and time = p_time and status <> 'cancelled')::int
         + (select count(*) from owner_entries e where e.service_id = p_service and e.date = p_date and e.time = p_time
              and e.kind = 'guest' and e.status <> 'cancelled')::int;
  end if;
  -- ατομικό ραντεβού χωρίς άτομο ομάδας: πιάνεται αν πέφτει πάνω σε οποιοδήποτε ατομικό ραντεβού χωρίς άτομο
  return (exists (select 1 from bookings bk join services s2 on s2.id = bk.service_id
            where bk.business_id = s.business_id and s2.capacity = 1 and bk.staff_id is null and bk.date = p_date and bk.status <> 'cancelled'
              and bk.time < p_time + make_interval(mins => s.duration_min) and p_time < bk.time + make_interval(mins => s2.duration_min))
       or owner_busy(s.business_id, p_date, p_time, s.duration_min, null))::int;
end $$;

-- Ποια άτομα της ομάδας είναι ελεύθερα (όπως στο 005, και με όσα έγραψε η επιχείρηση).
create or replace function staff_free_at(p_service uuid, p_date date, p_time time) returns uuid[]
language sql stable security definer set search_path=public as $$
  select coalesce(array_agg(st.id order by st.created_at), '{}')
  from staff st, services s
  where s.id=p_service and st.id = any(service_team(p_service))
    and extract(dow from p_date)::smallint = any(st.days)
    and not exists (
      select 1 from bookings bk join services s2 on s2.id=bk.service_id
      where bk.staff_id=st.id and bk.date=p_date and bk.status<>'cancelled'
        and bk.time < p_time + make_interval(mins=>s.duration_min)
        and p_time < bk.time + make_interval(mins=>s2.duration_min))
    and not owner_busy(s.business_id, p_date, p_time, s.duration_min, st.id) $$;
revoke all on function service_team(uuid), staff_free_at(uuid,date,time), owner_busy(uuid,date,time,int,uuid) from public, anon;

-- Νέο ραντεβού (kind 'guest') ή κλειστή ώρα (kind 'block') από την επιχείρηση.
create or replace function owner_add_entry(p_business uuid, p_kind text, p_date date, p_time time,
  p_service uuid default null, p_staff uuid default null, p_name text default null, p_phone text default null,
  p_note text default null, p_minutes int default null) returns jsonb
language plpgsql security definer set search_path=public as $$
declare s services; mins int; st uuid := p_staff; team uuid[]; free uuid[]; eid uuid;
begin
  if not is_owner(p_business) then raise exception 'forbidden'; end if;
  if p_date < athens_today() then return jsonb_build_object('ok', false, 'error', 'Η μέρα έχει περάσει'); end if;
  if p_kind = 'block' then
    mins := coalesce(p_minutes, 60);
    if mins < 5 or mins > 1440 then return jsonb_build_object('ok', false, 'error', 'Λάθος διάρκεια'); end if;
    if st is not null and not exists (select 1 from staff where id = st and business_id = p_business) then
      return jsonb_build_object('ok', false, 'error', 'Το άτομο δεν βρέθηκε'); end if;
    insert into owner_entries(business_id, kind, staff_id, date, time, minutes, note)
      values (p_business, 'block', st, p_date, p_time, mins, nullif(btrim(coalesce(p_note, '')), ''))
      returning id into eid;
    return jsonb_build_object('ok', true, 'id', eid);
  end if;
  if p_kind <> 'guest' then return jsonb_build_object('ok', false, 'error', 'Λάθος είδος'); end if;
  if coalesce(btrim(p_name), '') = '' then return jsonb_build_object('ok', false, 'error', 'Γράψε το όνομα του πελάτη'); end if;
  select * into s from services where id = p_service and business_id = p_business and active;
  if not found then return jsonb_build_object('ok', false, 'error', 'Διάλεξε υπηρεσία'); end if;
  if exists (select 1 from day_overrides where business_id = p_business and date = p_date and closed) then
    return jsonb_build_object('ok', false, 'error', 'Το κατάστημα είναι κλειστό αυτή τη μέρα'); end if;
  team := service_team(s.id);
  if s.capacity = 1 and cardinality(team) > 0 then
    free := staff_free_at(s.id, p_date, p_time);
    if st is null then st := free[1]; end if;
    if st is null or not (st = any(free)) then return jsonb_build_object('ok', false, 'error', 'Η ώρα δεν είναι ελεύθερη'); end if;
  elsif slot_taken(s.id, p_date, p_time) >= slot_capacity(s.id, p_date, p_time) then
    return jsonb_build_object('ok', false, 'error', 'Η ώρα δεν είναι ελεύθερη');
  end if;
  insert into owner_entries(business_id, kind, service_id, staff_id, date, time, minutes, name, phone, note)
    values (p_business, 'guest', s.id, st, p_date, p_time, s.duration_min, btrim(p_name), nullif(btrim(coalesce(p_phone, '')), ''),
            nullif(btrim(coalesce(p_note, '')), ''))
    returning id into eid;
  return jsonb_build_object('ok', true, 'id', eid);
end $$;
grant execute on function owner_add_entry(uuid, text, date, time, uuid, uuid, text, text, text, int) to authenticated;

-- Το πρόγραμμα της ημέρας: οι κρατήσεις (όπως στο 005) και από κάτω όσα έγραψε η επιχείρηση (entry: true).
create or replace function owner_day(p_business uuid, p_date date) returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
  if not is_owner(p_business) then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(x order by x->>'time') from (
    select jsonb_build_object('id',bk.id,'time',to_char(bk.time,'HH24:MI'),'status',bk.status,
      'service',s.name,'service_id',s.id,'duration_min',s.duration_min,'capacity',s.capacity,'price_cents',s.price_cents,
      'client',trim(coalesce(p.first_name,'')||' '||coalesce(p.last_name,'')),'phone',p.phone,'user_id',bk.user_id,
      'staff_id',st.id,'staff',st.name,'staff_color',st.color) as x
    from bookings bk join services s on s.id=bk.service_id left join profiles p on p.id=bk.user_id left join staff st on st.id=bk.staff_id
    where bk.business_id=p_business and bk.date=p_date and bk.status<>'cancelled'
    union all
    select jsonb_build_object('id',e.id,'time',to_char(e.time,'HH24:MI'),'status',e.status,'entry',true,'kind',e.kind,
      'service',case when e.kind='block' then coalesce(e.note,'') else s.name end,'service_id',s.id,'duration_min',e.minutes,
      'capacity',coalesce(s.capacity,1),'price_cents',case when e.kind='guest' then s.price_cents end,
      'client',case when e.kind='block' then 'Κλειστή ώρα' else e.name end,'phone',e.phone,'note',e.note,'user_id',null,
      'staff_id',st.id,'staff',st.name,'staff_color',st.color)
    from owner_entries e left join services s on s.id=e.service_id left join staff st on st.id=e.staff_id
    where e.business_id=p_business and e.date=p_date and e.status<>'cancelled'
  ) q), '[]');
end $$;

-- Κατάσταση (Ήρθε / Δεν ήρθε / Ακύρωση / Αναίρεση): και για όσα έγραψε η επιχείρηση.
create or replace function owner_set_status(p_booking uuid, p_status booking_status) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
  if exists (select 1 from owner_entries where id = p_booking) then
    update owner_entries set status = p_status where id = p_booking and is_owner(business_id);
    return jsonb_build_object('ok', found);
  end if;
  if p_status='cancelled' then return cancel_booking(p_booking); end if;
  update bookings set status=p_status where id=p_booking and is_owner(business_id);
  return jsonb_build_object('ok',found);
end $$;

select mark_migration(27, '027_owner_entries');
