// @ts-expect-error - Supabase edge runtime resolves npm imports during bundling
import { createClient as createSupabaseClient } from 'npm:@supabase/supabase-js@2.39.0'

export function createClient() {
	// @ts-expect-error - Deno globals
	const supabaseUrl = Deno.env.get('SUPABASE_URL')
	// @ts-expect-error - Deno globals
	const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')

	if (!supabaseUrl || !supabaseAnonKey) {
		throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variable')
	}

	return createSupabaseClient(supabaseUrl, supabaseAnonKey)
}
