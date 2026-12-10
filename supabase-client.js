import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  DEFAULT_REQUEST_TIMEOUT_MS,
  fetchWithTimeout,
  fetchPublicRest
} from './supabase-public.js';

export { SUPABASE_URL, SUPABASE_ANON_KEY, fetchPublicRest };

const ADMIN_REQUEST_TIMEOUT_MS = 20000;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  global: {
    fetch: (input, init = {}) => fetchWithTimeout(input, init, ADMIN_REQUEST_TIMEOUT_MS)
  }
});

/**
 * Tests public read connectivity to the `categories` table under RLS with timeout protection.
 */
export async function testSupabaseConnection({ timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS } = {}) {
  const categories = await fetchPublicRest(
    'categories?select=id,name,name_en,slug,sort_order&order=sort_order.asc,name.asc',
    { timeoutMs }
  );

  return {
    ok: true,
    count: Array.isArray(categories) ? categories.length : 0,
    categories: Array.isArray(categories) ? categories : []
  };
}
