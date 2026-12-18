-- Restrict the admin-check RPC to authenticated users only.
-- Preserve public access to published projects and admin visibility of drafts.
BEGIN;

DROP POLICY IF EXISTS "Public can view published web projects" ON public.web_projects;
CREATE POLICY "Public can view published web projects"
  ON public.web_projects
  FOR SELECT
  TO anon, authenticated
  USING (status = 'published');

DROP POLICY IF EXISTS "Admins can view all web projects" ON public.web_projects;
CREATE POLICY "Admins can view all web projects"
  ON public.web_projects
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

REVOKE ALL ON FUNCTION public.is_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

COMMIT;
