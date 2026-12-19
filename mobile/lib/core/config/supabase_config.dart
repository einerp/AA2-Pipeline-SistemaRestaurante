class SupabaseConfig {
  static const String url = String.fromEnvironment(
    'SUPABASE_URL',
    defaultValue: 'https://mlhvjrucqlrbvyhqdxyj.supabase.co',
  );

  static const String anonKey = String.fromEnvironment(
    'SUPABASE_ANON_KEY',
    defaultValue: 'sb_publishable_AQWtMf30-OsIRSmTNTJv5g_4W4gmkWG',
  );
}
