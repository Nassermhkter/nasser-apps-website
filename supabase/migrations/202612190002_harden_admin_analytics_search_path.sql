-- Keep the SECURITY DEFINER analytics RPC on an empty search_path.
-- All application tables and auth functions in the body are schema-qualified.
ALTER FUNCTION public.get_admin_analytics_summary(timestamptz, timestamptz)
  SET search_path = '';
