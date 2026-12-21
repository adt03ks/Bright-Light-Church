// Match the existing Bright Light Church website Supabase client exactly.
export const config = {
  supabaseUrl: 'REPLACE_WITH_CHURCH_SUPABASE_URL',
  publishableKey: 'REPLACE_WITH_CHURCH_PUBLISHABLE_OR_ANON_KEY',
  // Use your existing approved, pinned Supabase JS v2 UMD script URL, or local copy.
  sdkUrl: 'REPLACE_WITH_EXISTING_SUPABASE_V2_UMD_SCRIPT_URL',
  // If the existing site explicitly sets auth.storageKey, copy it here. Otherwise leave blank.
  storageKey: '',
  loginUrl: '/portal.html'
};
