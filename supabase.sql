-- "어디가?" 백엔드: 숫자 카운터(조회·응원·갈게요)와 일정 제보함
-- Supabase 프로젝트에 한 번 적용한 뒤 config.js 에 URL 과 공개 키를 넣으면 됩니다.

create table if not exists public.counters (
  key text primary key,
  n bigint not null default 0
);
alter table public.counters enable row level security;
create policy "counters are readable by everyone" on public.counters for select using (true);
-- 쓰기는 아래 함수로만 가능 (직접 insert/update 정책 없음)

create or replace function public.bump(k text, d int default 1)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare v bigint;
begin
  -- 허용하는 키 형식: view:아이디 / cheer:아이디 / go:아이디:YYYY-MM-DD
  if k !~ '^(view|cheer):[a-z0-9_-]{1,40}$' and k !~ '^go:[a-z0-9_-]{1,40}:\d{4}-\d{2}-\d{2}$' then
    raise exception 'invalid key';
  end if;
  if d not in (1, -1) or (d = -1 and k !~ '^go:') then
    raise exception 'invalid delta';
  end if;
  insert into public.counters as c (key, n) values (k, greatest(d, 0))
  on conflict (key) do update set n = greatest(c.n + d, 0)
  returning n into v;
  return v;
end $$;
revoke all on function public.bump(text, int) from public;
grant execute on function public.bump(text, int) to anon, authenticated;

create table if not exists public.submissions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  influencer text not null check (char_length(influencer) between 1 and 60),
  title text not null check (char_length(title) between 1 and 120),
  date date not null,
  time text check (char_length(time) <= 40),
  place text not null check (char_length(place) between 1 and 160),
  link text check (char_length(link) <= 400),
  contact text check (char_length(contact) <= 120),
  note text check (char_length(note) <= 600)
);
alter table public.submissions enable row level security;
-- 누구나 제보(추가)만 가능. 읽기·수정·삭제는 관리자(대시보드)만.
create policy "anyone can submit" on public.submissions for insert to anon, authenticated with check (true);
