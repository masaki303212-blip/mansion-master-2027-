import { writeFile } from 'node:fs/promises';
import { questions } from './questions.mjs';

if (new Set(questions.map(q => q.id)).size !== questions.length ||
    questions.some(q => q.options.length !== 4 || !q.options[q.answer] || !q.explanation)) {
  throw new Error('Invalid question bank');
}
await writeFile(new URL('../public/questions.json', import.meta.url), JSON.stringify(questions, null, 2) + '\n');
if (process.argv.includes('--seed')) {
  const values = questions.map(q => "('" + q.id + "', '" + JSON.stringify(q).replaceAll("'", "''") + "'::jsonb)").join(',\n');
  await writeFile(new URL('../supabase/seed.sql', import.meta.url),
    'insert into public.mm2027_questions (id, content) values\n' + values +
    '\non conflict (id) do update set content = excluded.content;\n');
}
