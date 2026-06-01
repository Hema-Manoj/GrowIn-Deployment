// @ts-expect-error - Supabase edge runtime resolves npm imports during bundling
import { createClient as createSupabaseClient } from 'npm:@supabase/supabase-js@2.39.0'

export function createAdminClient() {
	// @ts-expect-error - Deno globals
	const supabaseUrl = Deno.env.get('SUPABASE_URL')
	// @ts-expect-error - Deno globals
	const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

	if (!supabaseUrl || !supabaseServiceRoleKey) {
		throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable')
	}

	return createSupabaseClient(supabaseUrl, supabaseServiceRoleKey)
}
