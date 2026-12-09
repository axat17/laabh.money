-- Supabase creates public.rls_auto_enable() (event-trigger helper) on new projects; event triggers don't need EXECUTE grants,
-- so remove API access to silence the security advisor (it cannot be called usefully via RPC anyway).
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
