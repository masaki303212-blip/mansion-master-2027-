create table public.mm2027_questions (
  id text primary key,
  content jsonb not null,
  constraint mm2027_question_content check (
    jsonb_typeof(content) = 'object' and content ? 'id' and content->>'id' = id
  )
);

alter table public.mm2027_questions enable row level security;
revoke all on public.mm2027_questions from public, anon, authenticated;
grant select on public.mm2027_questions to anon, authenticated;

create policy "Read published study questions" on public.mm2027_questions
  for select to anon, authenticated using (true);
