-- LOCALFIT — Profile bootstrap policies for real Supabase Auth registration.
-- A newly signed-in user may create only their own profile and default user role.

CREATE POLICY "profiles_self_insert" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "user_roles_self_insert_user_only" ON public.user_roles
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND role = 'user'
    AND granted_by IS NULL
  );
