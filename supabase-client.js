import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

export const SUPABASE_URL = 'https://tulspmhqitxaabtpifpx.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_t5ITCAe6Wg6nvRW22YuRHQ_HQXsQoay';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/**
 * Tests public read connectivity to the `categories` table under RLS.
 */
export async function testSupabaseConnection() {
  const { data, error, count } = await supabase
    .from('categories')
    .select('id, name, name_en, slug, sort_order', { count: 'exact' })
    .order('sort_order', { ascending: true });

  if (error) {
    throw error;
  }

  return {
    ok: true,
    count: count ?? (data ? data.length : 0),
    categories: data ?? []
  };
}
