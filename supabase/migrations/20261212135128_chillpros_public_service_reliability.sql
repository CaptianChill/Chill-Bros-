-- Service-role-only boundaries. No public client can read counters or customer requests.
create table if not exists public.chillbros_public_service_limits (
  bucket timestamptz not null, kind text not null, fingerprint text not null,
  requests integer not null default 0, primary key(bucket,kind,fingerprint)
);
alter table public.chillbros_public_service_limits enable row level security;
revoke all on public.chillbros_public_service_limits from anon,authenticated;
grant all on public.chillbros_public_service_limits to service_role;

create or replace function public.chillbros_public_service_limit(client_key text, request_kind text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare b timestamptz:=to_timestamp(floor(extract(epoch from now())/300)*300); n integer; daily integer;
begin
 if request_kind not in ('reception','speech','booking') or length(client_key)<>64 then return false; end if;
 perform pg_advisory_xact_lock(hashtext('chillpros-public-'||request_kind));
 delete from public.chillbros_public_service_limits where bucket<now()-interval '2 days';
 select coalesce(sum(requests),0) into daily from public.chillbros_public_service_limits where kind=request_kind and bucket>=date_trunc('day',now());
 if daily >= (case when request_kind='booking' then 100 else 400 end) then return false; end if;
 insert into public.chillbros_public_service_limits(bucket,kind,fingerprint,requests) values(b,request_kind,client_key,1)
 on conflict(bucket,kind,fingerprint) do update set requests=chillbros_public_service_limits.requests+1 returning requests into n;
 return n<=(case when request_kind='booking' then 3 else 8 end);
end; $$;
revoke all on function public.chillbros_public_service_limit(text,text) from public,anon,authenticated;
grant execute on function public.chillbros_public_service_limit(text,text) to service_role;

create table if not exists public.chillbros_online_booking_requests (
 request_id uuid primary key, request_fingerprint text not null,
 customer_id uuid not null references public.chillbros_customers(id),
 job_id uuid not null references public.chillbros_jobs(id), created_customer boolean not null,
 phone_fingerprint text not null,owner_notice_status text not null default 'pending',
 campaign_code text, campaign_status text,location_key text not null,review jsonb not null default '{}'::jsonb, confirmation_status text not null default 'pending',
 created_at timestamptz not null default now()
);
create unique index if not exists chillbros_one_campaign_per_location on public.chillbros_online_booking_requests(location_key) where campaign_status in ('reviewed','applied');
alter table public.chillbros_online_booking_requests enable row level security;
revoke all on public.chillbros_online_booking_requests from anon,authenticated;
grant all on public.chillbros_online_booking_requests to service_role;

create or replace function public.chillbros_book_service_atomic(request_key uuid,payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare old public.chillbros_online_booking_requests; cid uuid; jid uuid; jnumber text;
 created boolean:=false; capacity integer; booked integer; day text:=left(payload->>'window',10);
 start_time text:=substring(payload->>'window' from 12 for 5); end_time text:=substring(payload->>'window' from 18 for 5);
 phone_key text:=right(regexp_replace(payload->>'phone','[^0-9]','','g'),10);
 fingerprint text:=encode(sha256(convert_to(coalesce(payload->>'email','')||'|'||phone_key||'|'||(payload->>'window'),'UTF8')),'hex');
 campaign text; campaign_note text; scope_text text:=payload->>'scope';
begin
 perform pg_advisory_xact_lock(hashtext(request_key::text));
 select * into old from public.chillbros_online_booking_requests where request_id=request_key;
 if found then
  if old.request_fingerprint<>fingerprint then raise exception 'Request has changed. Please start a new booking.'; end if;
  select job_number::text into jnumber from public.chillbros_jobs where id=old.job_id;
  return jsonb_build_object('customer_id',old.customer_id,'job_id',old.job_id,'job_number',jnumber,'created_customer',old.created_customer,'replayed',true,'confirmation_status',old.confirmation_status);
 end if;
 perform pg_advisory_xact_lock(hashtext('booking-phone-'||phone_key));
 perform pg_advisory_xact_lock(hashtext('online-booking-'||day));
 if (select count(*) from public.chillbros_online_booking_requests r where r.phone_fingerprint=encode(sha256(convert_to(phone_key,'UTF8')),'hex') and r.created_at>now()-interval '1 day')>=3 then raise exception 'Please call Chill Pros for additional bookings.'; end if;
 select coalesce(jobs_per_slot,(select count(*)::integer from public.chillbros_profiles where role='technician' and status='active')) into capacity from public.chillbros_autopilot_settings where id=1;
 if coalesce(capacity,0)<1 then raise exception 'Online capacity is unavailable.'; end if;
 select count(*) into booked from public.chillbros_jobs where archived_at is null and status<>'cancelled'
 and scheduled_window ~ '^\d{4}-\d{2}-\d{2} \d{2}:\d{2}-\d{2}:\d{2} CT$' and left(scheduled_window,10)=day
 and substring(scheduled_window from 12 for 5)<end_time and substring(scheduled_window from 18 for 5)>start_time;
 if booked>=capacity then raise exception 'That time was just taken. Please pick another.'; end if;
 select id into cid from public.chillbros_customers where
 (nullif(payload->>'email','') is not null and lower(trim(email))=lower(trim(payload->>'email')))
 or right(regexp_replace(phone,'[^0-9]','','g'),10)=phone_key
 order by case when lower(trim(email))=lower(trim(payload->>'email')) then 0 else 1 end,id limit 1 for update;
 if cid is null then
  insert into public.chillbros_customers(name,phone,email,address) values(payload->>'name',payload->>'phone',nullif(payload->>'email',''),payload->>'address') returning id into cid;created:=true;

 end if;
 if not created and payload->>'urgency'='routine' and now()>='2026-12-11T06:00:00Z' and now()<'2027-01-01T06:00:00Z' and payload->>'campaign_code' in ('SAVE25','SAVE50','CARE12') then
  campaign:=payload->>'campaign_code';campaign_note:='CAMPAIGN REQUEST: '||campaign||'. Eligibility, labor minimum, unit count and one offer per location must be verified before the written quote. No stacking or automatic enrollment.';
 end if;
 if campaign is not null then scope_text:=scope_text||E'\n'||campaign_note; end if;
 if created and nullif(payload->>'first_time_offer','') is not null then scope_text:=scope_text||E'\nFIRST-TIME CUSTOMER OFFER: '||(payload->>'first_time_offer');end if;
 insert into public.chillbros_jobs(customer_id,status,location,scope,scheduled_window,assigned_tech_id)
 values(cid,'scheduled',payload->>'address',scope_text,payload->>'window',null) returning id,job_number::text into jid,jnumber;
 insert into public.chillbros_online_booking_requests(request_id,request_fingerprint,customer_id,job_id,created_customer,phone_fingerprint,location_key,campaign_code,campaign_status)
 values(request_key,fingerprint,cid,jid,created,encode(sha256(convert_to(phone_key,'UTF8')),'hex'),regexp_replace(lower(payload->>'address'),'[^a-z0-9]','','g'),campaign,case when campaign is not null then 'requested' else null end);
 insert into public.chillbros_customer_service_history(customer_id,note) values(cid,'Booked online for '||(payload->>'window')||coalesce(E'\n'||campaign_note,''));
 insert into public.chillbros_workflow_events(job_id,stage,message) values(jid,'online_booking','Online booking saved atomically.'||coalesce(' '||campaign_note,''));
 return jsonb_build_object('customer_id',cid,'job_id',jid,'job_number',jnumber,'created_customer',created,'replayed',false,'campaign_code',campaign,'confirmation_status','pending');
end; $$;
revoke all on function public.chillbros_book_service_atomic(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.chillbros_book_service_atomic(uuid,jsonb) to service_role;
