import {writeFile} from 'node:fs/promises';

const supabaseUrl = process.env.SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY ?? '';

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY (publishable key) are required for the Android bundle.');
}

const content = `// Generated during CI. Contains only the public Supabase publishable/anon key.
export const BUILD_CONFIG = ${JSON.stringify({
  supabaseUrl,
  supabaseAnonKey,
}, null, 2)} as const;
`;

await writeFile(new URL('../apps/android/src/lib/buildConfig.ts', import.meta.url), content, 'utf8');
