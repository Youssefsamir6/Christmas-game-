-- Noelverse database. Paste into Supabase > SQL Editor and run once.
create table profiles(id uuid primary key references auth.users on delete cascade, username text unique not null, name text not null,
  role text not null check (role in ('creator','admin','user')), bal int not null default 0 check (bal>=0), santa uuid references profiles on delete set null,
  avatar text, game_best int not null default 0 check (game_best>=0));
create table rewards(id text primary key, icon text not null, name text not null, pts int not null check (pts>0), sort int not null);
create table tasks(id uuid primary key default gen_random_uuid(), title text not null, descr text not null, reward text not null references rewards,
  hours int not null default 24 check (hours between 1 and 720), ok boolean not null default false, removed boolean not null default false,
  by_user uuid references profiles on delete set null, for_user uuid references profiles on delete set null);
create table runs(id uuid primary key default gen_random_uuid(), uid uuid not null references profiles on delete cascade, task_id uuid not null references tasks,
  title text not null, descr text not null, rid text not null references rewards, hours int not null, status text not null default 'offered',
  day date not null, due timestamptz, back boolean not null default false, note text, media jsonb not null default '[]', share boolean not null default false,
  done_at timestamptz, source text not null default 'daily' check (source in ('daily','direct')), from_uid uuid references profiles on delete set null,
  want_share boolean not null default true);
create unique index runs_daily_uid_day on runs(uid,day) where source='daily';
create table gifts(id uuid primary key default gen_random_uuid(), from_id uuid not null references profiles on delete cascade, to_id uuid not null references profiles on delete cascade,
  courier uuid not null references profiles on delete cascade, what text not null, amt int not null default 0 check (amt>=0), media jsonb not null default '[]',
  delivery_media jsonb not null default '[]', status text not null default 'courier', created timestamptz not null default now());
create table push_subs(endpoint text primary key, uid uuid not null references profiles on delete cascade, sub jsonb not null);
create table reactions(run_id uuid not null references runs on delete cascade, uid uuid not null references profiles on delete cascade,
  emoji text not null check (emoji in ('🎄','❤️','🔥','👏','⭐','😂')), created timestamptz not null default now(), primary key(run_id,uid,emoji));
create table comments(id uuid primary key default gen_random_uuid(), run_id uuid not null references runs on delete cascade, uid uuid not null references profiles on delete cascade,
  body text not null check (length(trim(body)) between 1 and 300), created timestamptz not null default now());
create table deed_reactions(deed_id uuid not null references good_deeds on delete cascade, uid uuid not null references profiles on delete cascade,
  emoji text not null check (emoji in ('🎄','❤️','🔥','👏','⭐','😂')), created timestamptz not null default now(), primary key(deed_id,uid,emoji));
create table deed_comments(id uuid primary key default gen_random_uuid(), deed_id uuid not null references good_deeds on delete cascade, uid uuid not null references profiles on delete cascade,
  body text not null check (length(trim(body)) between 1 and 300), created timestamptz not null default now());
create table messages(id uuid primary key default gen_random_uuid(), from_id uuid not null references profiles on delete cascade,
  to_id uuid references profiles on delete cascade, body text not null check (length(trim(body)) between 1 and 500),
  edited_at timestamptz, created timestamptz not null default now());
create table message_history(id uuid primary key default gen_random_uuid(), msg_id uuid not null references messages on delete cascade,
  uid uuid not null references profiles on delete cascade, old_body text not null, created timestamptz not null default now());
create table chat_reports(id uuid primary key default gen_random_uuid(), msg_id uuid references messages on delete set null,
  reporter_id uuid not null references profiles on delete cascade, reported_id uuid not null references profiles on delete cascade,
  snapshot text not null, reason text not null default '', status text not null default 'open' check (status in ('open','resolved')),
  created timestamptz not null default now());
create table checkins(id uuid primary key default gen_random_uuid(), person_name text not null check (length(trim(person_name)) between 1 and 60),
  uid uuid references profiles on delete set null, status text not null default 'open' check (status in ('open','claimed','done')),
  note text, done_at timestamptz, created timestamptz not null default now());
create unique index checkins_unique_name on checkins(lower(trim(person_name)));
create table riddles(id uuid primary key default gen_random_uuid(), from_id uuid not null references profiles on delete cascade,
  to_id uuid not null references profiles on delete cascade, question text not null check (length(trim(question)) between 1 and 400),
  answer text, pts int not null default 10 check (pts between 1 and 500),
  status text not null default 'open' check (status in ('open','answered','won','lost')),
  winner_id uuid references profiles on delete set null, created timestamptz not null default now());
create table good_deeds(id uuid primary key default gen_random_uuid(), uid uuid not null references profiles on delete cascade,
  story text not null check (length(trim(story)) between 1 and 500), media jsonb not null default '[]',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  pts int not null default 0 check (pts >= 0), is_public boolean not null default true, created timestamptz not null default now());
create table settings(key text primary key, val text not null default '');

-- No policies: the app can only reach the tables through the functions below.
alter table profiles enable row level security; alter table rewards enable row level security; alter table tasks enable row level security;
alter table runs enable row level security; alter table gifts enable row level security; alter table push_subs enable row level security;
alter table reactions enable row level security; alter table comments enable row level security; alter table messages enable row level security;
alter table deed_reactions enable row level security; alter table deed_comments enable row level security;
alter table checkins enable row level security; alter table riddles enable row level security; alter table good_deeds enable row level security;
alter table settings enable row level security; alter table message_history enable row level security; alter table chat_reports enable row level security;

insert into settings values ('tree_goal','50'),('announcement','') on conflict do nothing;

insert into rewards values ('tree','🎄','Christmas Tree',10,1),('deer','🦌','Reindeer',20,2),('santa','🎅','Santa',35,3),('star','🌟','Golden Star',50,4);
insert into tasks(title,descr,reward,hours,ok) values
 ('Photo with a Christmas tree','Find a decorated tree and take a photo with it.','tree',24,true),
 ('Kindness mission','Help someone at home without being asked, then tell us what you did.','deer',24,true),
 ('Make a card','Make a Christmas card by hand and photograph it.','santa',48,true),
 ('Meeting-place photo','Take a photo at the scout meeting place with your scarf on.','deer',48,true),
 ('Carol time','Sing a Christmas carol with your family and share a photo or note.','tree',12,true);

create function my_role() returns text language sql stable security definer set search_path=public as $$ select role from profiles where id=auth.uid() $$;
create function need(variadic roles text[]) returns void language plpgsql stable security definer set search_path=public as $$
begin if my_role() is null or not my_role()=any(roles) then raise exception 'Not allowed'; end if; end $$;
create function cairo_today() returns date language sql stable as $$ select (now() at time zone 'Africa/Cairo')::date $$;

create function offer_task(p uuid) returns boolean language plpgsql security definer set search_path=public as $$
declare t tasks;
begin
  if exists(select 1 from runs where uid=p and day=cairo_today() and source='daily') then return false; end if;
  select * into t from tasks k where k.ok and not k.removed and k.for_user is null and not exists(select 1 from runs r where r.uid=p and r.task_id=k.id and r.status in ('offered','active','submitted','done'))
    order by random() limit 1;
  if t.id is null then return false; end if;
  insert into runs(uid,task_id,title,descr,rid,hours,day,source) values(p,t.id,t.title,t.descr,t.reward,t.hours,cairo_today(),'daily') on conflict do nothing;
  return found;
end $$;

-- Used by the daily GitHub Action only.
create function assign_daily() returns setof uuid language sql security definer set search_path=public as $$
  select id from profiles where offer_task(id) $$;

create function get_state() returns jsonb language plpgsql security definer set search_path=public as $$
declare me profiles; staff boolean;
begin
  perform need('user','admin','creator');
  select * into me from profiles where id=auth.uid(); staff := me.role<>'user';
  update runs set status='expired' where status='active' and due<now();
  perform offer_task(me.id);
  return jsonb_build_object('me',me.id,'today',cairo_today(),
   'users',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'u',case when me.role='creator' or id=me.id then username end,'name',name,'role',role,'bal',bal,'avatar',avatar,'gameBest',game_best)),'[]') from profiles),
   'rewards',(select jsonb_agg(jsonb_build_object('id',id,'icon',icon,'name',name,'pts',pts) order by sort) from rewards),
   'tasks',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'desc',descr,'reward',reward,'hours',hours,'ok',ok,'by',by_user,'forUser',for_user)),'[]')
            from tasks where not removed and (staff or by_user=me.id)),
   'runs',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'uid',uid,'title',title,'desc',descr,'rid',rid,'hours',hours,'status',status,'day',day,
             'due',(extract(epoch from due)*1000)::bigint,'back',back,'share',share,'wantShare',want_share,'doneAt',(extract(epoch from done_at)*1000)::bigint,
             'source',source,'from',from_uid,
             'note',case when uid=me.id or share or (staff and status='submitted') then note end,
             'media',case when uid=me.id or share or (staff and status='submitted') then media else '[]' end) order by day),'[]')
           from runs where uid=me.id or status='done' or (staff and status='submitted')),
   'santa',(select coalesce(jsonb_object_agg(id,santa),'{}') from profiles where santa is not null and (id=me.id or staff)),
   'gifts',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'to',to_id,'courier',courier,'what',what,'status',status,
             'from',case when staff or from_id=me.id then from_id end,
             'amt',case when staff or from_id=me.id or (to_id=me.id and status<>'courier') then amt else 0 end,
             'media',case when staff or from_id=me.id or (to_id=me.id and status<>'courier') then media else '[]' end,
             'deliveryMedia',case when staff or from_id=me.id or courier=me.id or (to_id=me.id and status<>'courier') then delivery_media else '[]' end) order by created),'[]')
           from gifts where staff or from_id=me.id or courier=me.id or (to_id=me.id and status<>'courier')),
   'reactions',(select coalesce(jsonb_agg(jsonb_build_object('run',run_id,'uid',uid,'emoji',emoji)),'[]')
           from reactions x where exists(select 1 from runs r where r.id=x.run_id and r.status='done')),
   'comments',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'run',run_id,'uid',uid,'body',body,'at',(extract(epoch from created)*1000)::bigint) order by created),'[]')
           from comments c where exists(select 1 from runs r where r.id=c.run_id and r.status='done')),
   'deedReactions',(select coalesce(jsonb_agg(jsonb_build_object('deed',deed_id,'uid',uid,'emoji',emoji)),'[]')
           from deed_reactions x where exists(select 1 from good_deeds gd where gd.id=x.deed_id and gd.status='approved' and (gd.is_public or gd.uid=me.id or staff))),
   'deedComments',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'deed',deed_id,'uid',uid,'body',body,'at',(extract(epoch from created)*1000)::bigint) order by created),'[]')
           from deed_comments c where exists(select 1 from good_deeds gd where gd.id=c.deed_id and gd.status='approved' and (gd.is_public or gd.uid=me.id or staff))),
   'messages',(select coalesce(jsonb_agg(m order by (m->>'at')::bigint),'[]') from (
           select jsonb_build_object('id',id,'from',from_id,'to',to_id,'body',body,'at',(extract(epoch from created)*1000)::bigint,'editedAt',(extract(epoch from edited_at)*1000)::bigint) as m
           from messages where to_id is null or from_id=me.id or to_id=me.id order by created desc limit 200) sub),
   'chatReports',(select case when me.role='creator' then coalesce(jsonb_agg(jsonb_build_object('id',id,'msgId',msg_id,'reporter',reporter_id,'reported',reported_id,'snapshot',snapshot,'reason',reason,'status',status,'at',(extract(epoch from created)*1000)::bigint) order by created desc),'[]') else '[]'::jsonb end from chat_reports),
   'msgHistory',(select case when me.role='creator' then coalesce(jsonb_agg(jsonb_build_object('id',id,'msgId',msg_id,'uid',uid,'oldBody',old_body,'at',(extract(epoch from created)*1000)::bigint) order by created desc),'[]') else '[]'::jsonb end from (select * from message_history order by created desc limit 100) mh),
   'checkins',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',person_name,'uid',uid,'status',status,'note',note,'doneAt',(extract(epoch from done_at)*1000)::bigint) order by created),'[]') from checkins),
   'riddles',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'from',from_id,'to',to_id,'question',question,'answer',answer,'pts',pts,'status',status,'winner',winner_id,'at',(extract(epoch from created)*1000)::bigint) order by created desc),'[]')
           from riddles where me.role='creator' or from_id=me.id or to_id=me.id),
   'goodDeeds',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'uid',uid,'story',story,'media',media,'status',status,'pts',pts,'isPublic',is_public,'at',(extract(epoch from created)*1000)::bigint) order by created desc),'[]')
           from good_deeds where (status='approved' and is_public) or uid=me.id or staff),
   'treeGoal',coalesce((select nullif(val,'')::int from settings where key='tree_goal'),50),
   'announcement',coalesce((select val from settings where key='announcement'),''));
end $$;

-- Accept only files that the caller uploaded.
create function check_media(m jsonb) returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
  if m is null or jsonb_typeof(m)<>'array' or jsonb_array_length(m)>3 then raise exception 'Choose up to 3 files'; end if;
  if exists(select 1 from jsonb_array_elements(m) e where not exists(select 1 from storage.objects o where o.bucket_id='media' and o.name=e->>'id' and o.owner_id=auth.uid()::text))
    then raise exception 'Not allowed'; end if;
  return m;
end $$;

create function answer_task(run uuid, yes boolean) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('user','admin','creator');
  update runs set status=case when yes then 'active' else 'declined' end, due=case when yes then now()+make_interval(hours=>hours) end
   where id=run and uid=auth.uid() and status='offered';
end $$;
create function submit_proof(run uuid, p_note text, p_media jsonb, p_share boolean default true) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('user','admin','creator');
  if coalesce(trim(p_note),'')='' and p_media='[]' then raise exception 'Add a photo, a video or write what you did'; end if;
  update runs set status='submitted', note=left(p_note,1000), media=check_media(p_media), want_share=coalesce(p_share,true) where id=run and uid=auth.uid() and status='active' and due>=now();
  if not found then raise exception 'Time ran out'; end if;
end $$;
create function review_run(run uuid, verdict text) returns void language plpgsql security definer set search_path=public as $$
declare r runs;
begin
  perform need('admin','creator');
  select * into r from runs where id=run and status='submitted' for update;
  if r.id is null then return; end if;
  if verdict='back' then
    update runs set status='active', back=true, media='[]', note=null, due=greatest(due,now()+interval '1 hour') where id=run;
  elsif verdict in ('share','private') then
    update runs set status='done', done_at=now(), share=(verdict='share'),
      media=case when verdict='share' then media else '[]' end, note=case when verdict='share' then note end where id=run;
    update profiles set bal=bal+(select pts from rewards where id=r.rid) where id=r.uid;
  end if;
end $$;
create function add_task(p_title text, p_descr text, p_reward text, p_hours int, p_to uuid default null, p_all boolean default false) returns void language plpgsql security definer set search_path=public as $$
declare staff boolean; tid uuid; t_reward text; t_hours int;
begin
  perform need('user','admin','creator'); staff := my_role()<>'user';
  if trim(p_title)='' or trim(p_descr)='' then raise exception 'Fill in the title and description'; end if;
  if p_to is not null then
    if p_to=auth.uid() or not exists(select 1 from profiles where id=p_to) then raise exception 'Pick a valid scout'; end if;
  end if;
  t_reward := case when staff then p_reward else 'tree' end;
  t_hours := case when staff then greatest(1,least(720,coalesce(p_hours,24))) else 24 end;
  insert into tasks(title,descr,reward,hours,ok,by_user,for_user)
    values(left(trim(p_title),60),left(trim(p_descr),500),t_reward,t_hours,staff,auth.uid(),case when p_all then null else p_to end)
    returning id into tid;
  if staff and p_all then
    insert into runs(uid,task_id,title,descr,rid,hours,day,source,from_uid)
      select id,tid,left(trim(p_title),60),left(trim(p_descr),500),t_reward,t_hours,cairo_today(),'direct',auth.uid()
      from profiles;
  elsif staff and p_to is not null then
    insert into runs(uid,task_id,title,descr,rid,hours,day,source,from_uid)
      values(p_to,tid,left(trim(p_title),60),left(trim(p_descr),500),t_reward,t_hours,cairo_today(),'direct',auth.uid());
  end if;
end $$;
create function review_task(task uuid, yes boolean, p_reward text default null, p_hours int default null) returns void language plpgsql security definer set search_path=public as $$
declare t tasks;
begin
  perform need('admin','creator');
  if yes then
    update tasks set ok=true, reward=coalesce(p_reward,reward), hours=coalesce(p_hours,hours) where id=task returning * into t;
    if t.id is not null and t.for_user is not null then
      insert into runs(uid,task_id,title,descr,rid,hours,day,source,from_uid)
        values(t.for_user,t.id,t.title,t.descr,t.reward,t.hours,cairo_today(),'direct',t.by_user);
    end if;
  else update tasks set removed=true where id=task; end if;
end $$;
create function edit_task(task uuid, p_title text, p_descr text, p_reward text, p_hours int) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('admin','creator');
  if trim(coalesce(p_title,''))='' or trim(coalesce(p_descr,''))='' then raise exception 'Fill in the title and description'; end if;
  if not exists(select 1 from rewards where id=p_reward) then raise exception 'Not allowed'; end if;
  update tasks set
    title=left(trim(p_title),60),
    descr=left(trim(p_descr),500),
    reward=p_reward,
    hours=greatest(1,least(720,coalesce(p_hours,24)))
  where id=task and not removed;
  if not found then raise exception 'Task not found'; end if;
end $$;
create function set_reward(p_id text, p_pts int) returns void language plpgsql security definer set search_path=public as $$
begin perform need('admin','creator'); update rewards set pts=p_pts where id=p_id; end $$;

create function send_gift(p_to uuid, p_courier uuid, p_what text, p_amt int, p_media jsonb) returns void language plpgsql security definer set search_path=public as $$
declare c uuid := p_courier;
begin
  perform need('user','admin','creator');
  if trim(p_what)='' then raise exception 'Describe the gift'; end if;
  if p_to=auth.uid() or not exists(select 1 from profiles where id=p_to) then raise exception 'Not allowed'; end if;
  if c is null then select id into c from profiles where id not in (auth.uid(),p_to) order by random() limit 1; end if;
  if c is null or c in (auth.uid(),p_to) or not exists(select 1 from profiles where id=c) then raise exception 'Pick a different scout to deliver it'; end if;
  update profiles set bal=bal-p_amt where id=auth.uid() and p_amt>=0 and bal>=p_amt;
  if not found then raise exception 'You do not have that many Aurels'; end if;
  insert into gifts(from_id,to_id,courier,what,amt,media) values(auth.uid(),p_to,c,left(trim(p_what),100),p_amt,check_media(p_media));
  -- Remove the uploader from gift files so they cannot reveal the sender.
  update storage.objects set owner=null, owner_id=null where bucket_id='media' and name in (select e->>'id' from jsonb_array_elements(p_media) e);
end $$;
create function move_gift(gift uuid, p_media jsonb default '[]') returns void language plpgsql security definer set search_path=public as $$
declare g gifts; m jsonb;
begin
  perform need('user','admin','creator');
  select * into g from gifts where id=gift for update;
  if g.status='courier' and g.courier=auth.uid() then
    m := check_media(p_media);
    if jsonb_array_length(m)=0 then raise exception 'Add a photo proving the gift was delivered'; end if;
    update gifts set status='delivered', delivery_media=m where id=gift;
  elsif g.status='delivered' and g.to_id=auth.uid() then
    update gifts set status='received' where id=gift;
    update profiles set bal=bal+g.amt where id=g.to_id;
    update profiles set bal=bal+10 where id=g.courier;
  end if;
end $$;
create function draw_santa() returns void language plpgsql security definer set search_path=public as $$
declare ids uuid[]; n int;
begin
  perform need('admin','creator');
  select array_agg(id order by random()) into ids from profiles;
  n := coalesce(array_length(ids,1),0);
  if n<2 then raise exception 'You need at least 2 scouts'; end if;
  for i in 1..n loop update profiles set santa=ids[i % n + 1] where id=ids[i]; end loop;
end $$;
create function save_push(p_sub jsonb) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('user','admin','creator');
  insert into push_subs values(p_sub->>'endpoint',auth.uid(),p_sub) on conflict(endpoint) do update set uid=excluded.uid, sub=excluded.sub;
end $$;
create function drop_push(p_endpoint text) returns void language sql security definer set search_path=public as $$
  delete from push_subs where endpoint=p_endpoint and uid=auth.uid() $$;

create function toggle_reaction(run uuid, p_emoji text) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('user','admin','creator');
  if not exists(select 1 from runs where id=run and status='done') then raise exception 'Not allowed'; end if;
  if p_emoji not in ('🎄','❤️','🔥','👏','⭐','😂') then raise exception 'Not allowed'; end if;
  if exists(select 1 from reactions where run_id=run and uid=auth.uid() and emoji=p_emoji) then
    delete from reactions where run_id=run and uid=auth.uid() and emoji=p_emoji;
  else
    insert into reactions(run_id,uid,emoji) values(run,auth.uid(),p_emoji);
  end if;
end $$;

create function add_comment(run uuid, p_body text) returns void language plpgsql security definer set search_path=public as $$
declare txt text := left(trim(coalesce(p_body,'')),300);
begin
  perform need('user','admin','creator');
  if txt='' then raise exception 'Write a comment first'; end if;
  if not exists(select 1 from runs where id=run and status='done') then raise exception 'Not allowed'; end if;
  insert into comments(run_id,uid,body) values(run,auth.uid(),txt);
end $$;

create function delete_comment(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('user','admin','creator');
  delete from comments where id=p_id and (uid=auth.uid() or my_role() in ('admin','creator'));
end $$;

create function update_name(p_name text) returns void language plpgsql security definer set search_path=public as $$
declare clean text := left(trim(coalesce(p_name,'')),40);
begin
  perform need('user','admin','creator');
  if clean='' then raise exception 'Enter a valid name'; end if;
  update profiles set name=clean where id=auth.uid();
end $$;

create function update_avatar(p_path text) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('user','admin','creator');
  if p_path is null or trim(p_path)='' then
    update profiles set avatar=null where id=auth.uid();
    return;
  end if;
  if not exists(select 1 from storage.objects o where o.bucket_id='media' and o.name=p_path and o.owner_id=auth.uid()::text) then
    raise exception 'Not allowed';
  end if;
  update profiles set avatar=p_path where id=auth.uid();
end $$;

create function send_message(p_to uuid default null, p_body text default '') returns void language plpgsql security definer set search_path=public as $$
declare txt text := left(trim(coalesce(p_body,'')),500);
begin
  perform need('user','admin','creator');
  if txt='' then raise exception 'Write a message first'; end if;
  if p_to is not null then
    if p_to=auth.uid() or not exists(select 1 from profiles where id=p_to) then raise exception 'Not allowed'; end if;
  end if;
  insert into messages(from_id,to_id,body) values(auth.uid(),p_to,txt);
end $$;

create function delete_message(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('user','admin','creator');
  delete from messages where id=p_id and (from_id=auth.uid() or (to_id is null and my_role() in ('admin','creator')));
end $$;

create function edit_message(p_id uuid, p_body text) returns void language plpgsql security definer set search_path=public as $$
declare m messages; txt text := left(trim(coalesce(p_body,'')),500);
begin
  perform need('user','admin','creator');
  if txt='' then raise exception 'Write a message first'; end if;
  select * into m from messages where id=p_id for update;
  if m.id is null or m.from_id<>auth.uid() then raise exception 'Not allowed'; end if;
  if m.created < now() - interval '2 minutes' then raise exception 'You can only edit messages within 2 minutes'; end if;
  if m.body = txt then return; end if;
  insert into message_history(msg_id,uid,old_body) values(m.id,m.from_id,m.body);
  update messages set body=txt, edited_at=now() where id=m.id;
end $$;

create function report_message(p_msg uuid, p_reason text default '') returns void language plpgsql security definer set search_path=public as $$
declare m messages; r text := left(trim(coalesce(p_reason,'')),300);
begin
  perform need('user','admin','creator');
  select * into m from messages where id=p_msg;
  if m.id is null then raise exception 'Message not found'; end if;
  if m.from_id=auth.uid() then raise exception 'Not allowed'; end if;
  insert into chat_reports(msg_id,reporter_id,reported_id,snapshot,reason)
    values(m.id,auth.uid(),m.from_id,m.body,r);
end $$;

create function resolve_report(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('creator');
  update chat_reports set status='resolved' where id=p_id;
end $$;

create function delete_report(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('creator');
  delete from chat_reports where id=p_id;
end $$;

-- Check-in (افتقاد) — unique names so two scouts cannot claim the same person
create function add_or_claim_checkin(p_name text) returns void language plpgsql security definer set search_path=public as $$
declare nm text := left(trim(coalesce(p_name,'')),60); existing checkins;
begin
  perform need('user','admin','creator');
  if nm='' then raise exception 'Enter a name first'; end if;
  select * into existing from checkins where lower(trim(person_name))=lower(nm) for update;
  if existing.id is not null then
    if existing.status='open' then
      update checkins set uid=auth.uid(), status='claimed' where id=existing.id;
      return;
    end if;
    raise exception 'This name is already taken';
  end if;
  insert into checkins(person_name,uid,status) values(nm,auth.uid(),'claimed');
end $$;

create function add_checkin_name(p_name text) returns void language plpgsql security definer set search_path=public as $$
declare nm text := left(trim(coalesce(p_name,'')),60);
begin
  perform need('admin','creator');
  if nm='' then raise exception 'Enter a name first'; end if;
  if exists(select 1 from checkins where lower(trim(person_name))=lower(nm)) then
    raise exception 'This name is already taken';
  end if;
  insert into checkins(person_name,uid,status) values(nm,null,'open');
end $$;

create function claim_checkin(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('user','admin','creator');
  update checkins set uid=auth.uid(), status='claimed' where id=p_id and status='open';
  if not found then raise exception 'This name is already taken'; end if;
end $$;

create function complete_checkin(p_id uuid, p_note text default '') returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('user','admin','creator');
  update checkins set status='done', note=nullif(left(trim(coalesce(p_note,'')),300),''), done_at=now()
    where id=p_id and uid=auth.uid() and status='claimed';
  if not found then raise exception 'Not allowed'; end if;
end $$;

create function release_checkin(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('user','admin','creator');
  update checkins set uid=null, status='open', note=null, done_at=null
    where id=p_id and ((uid=auth.uid() and status='claimed') or my_role() in ('admin','creator'));
end $$;

create function delete_checkin(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('admin','creator');
  delete from checkins where id=p_id;
end $$;

-- Riddles (فزورة) — sender judges right/wrong, creator sees all & can override to prevent cheating
create function send_riddle(p_to uuid, p_question text, p_pts int default 10) returns void language plpgsql security definer set search_path=public as $$
declare q text := left(trim(coalesce(p_question,'')),400); pts_val int := greatest(1,least(500,coalesce(p_pts,10)));
begin
  perform need('user','admin','creator');
  if q='' then raise exception 'Write the riddle first'; end if;
  if p_to=auth.uid() or not exists(select 1 from profiles where id=p_to) then raise exception 'Pick a valid person'; end if;
  insert into riddles(from_id,to_id,question,pts) values(auth.uid(),p_to,q,pts_val);
end $$;

create function answer_riddle(p_id uuid, p_answer text) returns void language plpgsql security definer set search_path=public as $$
declare a text := left(trim(coalesce(p_answer,'')),400);
begin
  perform need('user','admin','creator');
  if a='' then raise exception 'Write your answer first'; end if;
  update riddles set answer=a, status='answered' where id=p_id and to_id=auth.uid() and status='open';
  if not found then raise exception 'Not allowed'; end if;
end $$;

create function judge_riddle(p_id uuid, p_right boolean) returns void language plpgsql security definer set search_path=public as $$
declare r riddles; new_winner uuid;
begin
  perform need('user','admin','creator');
  select * into r from riddles where id=p_id for update;
  if r.id is null then raise exception 'Not allowed'; end if;
  if r.status='answered' and (r.from_id=auth.uid() or my_role()='creator') then
    new_winner := case when p_right then r.to_id else r.from_id end;
    update riddles set status=case when p_right then 'won' else 'lost' end, winner_id=new_winner where id=r.id;
    update profiles set bal=bal+r.pts where id=new_winner;
  elsif r.status in ('won','lost') and my_role()='creator' then
    new_winner := case when p_right then r.to_id else r.from_id end;
    if r.winner_id is distinct from new_winner then
      if r.winner_id is not null then
        update profiles set bal=greatest(0,bal-r.pts) where id=r.winner_id;
      end if;
      update profiles set bal=bal+r.pts where id=new_winner;
      update riddles set status=case when p_right then 'won' else 'lost' end, winner_id=new_winner where id=r.id;
    end if;
  else
    raise exception 'Not allowed';
  end if;
end $$;

create function delete_riddle(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare r riddles;
begin
  perform need('user','admin','creator');
  select * into r from riddles where id=p_id for update;
  if r.id is null then return; end if;
  if my_role()='creator' then
    if r.winner_id is not null and r.status in ('won','lost') then
      update profiles set bal=greatest(0,bal-r.pts) where id=r.winner_id;
    end if;
    delete from riddles where id=r.id;
  elsif r.from_id=auth.uid() and r.status='open' then
    delete from riddles where id=r.id;
  else
    raise exception 'Not allowed';
  end if;
end $$;

-- Good Deeds (عمل خير في الكريسماس)
create function add_good_deed(p_story text, p_media jsonb default '[]', p_public boolean default true) returns void language plpgsql security definer set search_path=public as $$
declare txt text := left(trim(coalesce(p_story,'')),500);
begin
  perform need('user','admin','creator');
  if txt='' then raise exception 'Write what good deed you did'; end if;
  insert into good_deeds(uid,story,media,is_public) values(auth.uid(),txt,check_media(coalesce(p_media,'[]'::jsonb)),coalesce(p_public,true));
end $$;

create function review_good_deed(p_id uuid, p_approve boolean, p_pts int default 10) returns void language plpgsql security definer set search_path=public as $$
declare g good_deeds; pts_val int := greatest(0,least(500,coalesce(p_pts,10)));
begin
  perform need('admin','creator');
  select * into g from good_deeds where id=p_id and status='pending' for update;
  if g.id is null then return; end if;
  if p_approve then
    update good_deeds set status='approved', pts=pts_val where id=g.id;
    update profiles set bal=bal+pts_val where id=g.uid;
  else
    update good_deeds set status='rejected' where id=g.id;
  end if;
end $$;

-- Creator anti-cheat: edit any user's balance
create function set_balance(p_uid uuid, p_bal int) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('creator');
  if p_bal is null or p_bal < 0 then raise exception 'Points must be 0 or more'; end if;
  update profiles set bal=p_bal where id=p_uid;
  if not found then raise exception 'User not found'; end if;
end $$;

create function set_setting(p_key text, p_val text) returns void language plpgsql security definer set search_path=public as $$
begin
  if p_key='tree_goal' then
    perform need('admin','creator');
    insert into settings(key,val) values('tree_goal',greatest(5,least(500,coalesce(nullif(trim(p_val),'')::int,50)))::text)
      on conflict(key) do update set val=excluded.val;
  elsif p_key='announcement' then
    perform need('creator');
    insert into settings(key,val) values('announcement',left(trim(coalesce(p_val,'')),300))
      on conflict(key) do update set val=excluded.val;
  else
    raise exception 'Not allowed';
  end if;
end $$;

create function delete_good_deed(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('admin','creator');
  delete from good_deeds where id=p_id;
end $$;

create function save_game_score(p_score int) returns void language plpgsql security definer set search_path=public as $$
declare s int := greatest(0,least(100000,coalesce(p_score,0)));
begin
  perform need('user','admin','creator');
  update profiles set game_best=greatest(game_best,s) where id=auth.uid();
end $$;

create function toggle_deed_reaction(p_deed uuid, p_emoji text) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('user','admin','creator');
  if not exists(select 1 from good_deeds where id=p_deed and status='approved' and (is_public or uid=auth.uid() or my_role() in ('admin','creator'))) then raise exception 'Not allowed'; end if;
  if p_emoji not in ('🎄','❤️','🔥','👏','⭐','😂') then raise exception 'Not allowed'; end if;
  if exists(select 1 from deed_reactions where deed_id=p_deed and uid=auth.uid() and emoji=p_emoji) then
    delete from deed_reactions where deed_id=p_deed and uid=auth.uid() and emoji=p_emoji;
  else
    insert into deed_reactions(deed_id,uid,emoji) values(p_deed,auth.uid(),p_emoji);
  end if;
end $$;

create function add_deed_comment(p_deed uuid, p_body text) returns void language plpgsql security definer set search_path=public as $$
declare txt text := left(trim(coalesce(p_body,'')),300);
begin
  perform need('user','admin','creator');
  if txt='' then raise exception 'Write a comment first'; end if;
  if not exists(select 1 from good_deeds where id=p_deed and status='approved' and (is_public or uid=auth.uid() or my_role() in ('admin','creator'))) then raise exception 'Not allowed'; end if;
  insert into deed_comments(deed_id,uid,body) values(p_deed,auth.uid(),txt);
end $$;

create function delete_deed_comment(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  perform need('user','admin','creator');
  delete from deed_comments where id=p_id and (uid=auth.uid() or my_role() in ('admin','creator'));
end $$;

-- Lock down: signed-in users call the app functions; only the server key runs the daily job.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function get_state(), answer_task(uuid,boolean), submit_proof(uuid,text,jsonb,boolean), review_run(uuid,text), add_task(text,text,text,int,uuid,boolean),
  review_task(uuid,boolean,text,int), edit_task(uuid,text,text,text,int), set_reward(text,int), send_gift(uuid,uuid,text,int,jsonb), move_gift(uuid,jsonb), draw_santa(), save_push(jsonb), drop_push(text),
  toggle_reaction(uuid,text), add_comment(uuid,text), delete_comment(uuid), update_name(text), update_avatar(text), send_message(uuid,text), delete_message(uuid),
  edit_message(uuid,text), report_message(uuid,text), resolve_report(uuid), delete_report(uuid),
  add_or_claim_checkin(text), add_checkin_name(text), claim_checkin(uuid), complete_checkin(uuid,text), release_checkin(uuid), delete_checkin(uuid),
  send_riddle(uuid,text,int), answer_riddle(uuid,text), judge_riddle(uuid,boolean), delete_riddle(uuid),
  add_good_deed(text,jsonb,boolean), review_good_deed(uuid,boolean,int), set_balance(uuid,int), set_setting(text,text), delete_good_deed(uuid), save_game_score(int),
  toggle_deed_reaction(uuid,text), add_deed_comment(uuid,text), delete_deed_comment(uuid) to authenticated;
grant execute on function assign_daily() to service_role;

-- Private file storage.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('media','media',false,52428800,array['image/*','video/*']);
create function can_see(path text) returns boolean language sql stable security definer set search_path=public as $$
  select my_role() in ('admin','creator')
  or exists(select 1 from profiles p where p.avatar=path)
  or exists(select 1 from runs r, jsonb_array_elements(r.media) e where e->>'id'=path and (r.uid=auth.uid() or r.share))
  or exists(select 1 from good_deeds gd, jsonb_array_elements(gd.media) e where e->>'id'=path and (gd.uid=auth.uid() or (gd.status='approved' and gd.is_public)))
  or exists(select 1 from gifts g, jsonb_array_elements(g.media) e where e->>'id'=path and (g.from_id=auth.uid() or (g.to_id=auth.uid() and g.status<>'courier')))
  or exists(select 1 from gifts g, jsonb_array_elements(g.delivery_media) e where e->>'id'=path and (g.from_id=auth.uid() or g.courier=auth.uid() or (g.to_id=auth.uid() and g.status<>'courier'))) $$;
grant execute on function can_see(text), my_role() to authenticated;
create policy media_add on storage.objects for insert to authenticated with check (bucket_id='media' and my_role() is not null);
create policy media_read on storage.objects for select to authenticated using (bucket_id='media' and (owner_id=auth.uid()::text or can_see(name)));
create policy media_del on storage.objects for delete to authenticated using (bucket_id='media' and (owner_id=auth.uid()::text or my_role() in ('admin','creator')));
