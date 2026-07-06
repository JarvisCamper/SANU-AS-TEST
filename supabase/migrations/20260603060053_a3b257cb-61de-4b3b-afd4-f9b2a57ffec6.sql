DROP TRIGGER IF EXISTS collections_protect_system ON public.collections;
DROP FUNCTION IF EXISTS public.protect_system_collections();
UPDATE public.collections SET is_protected = false WHERE is_protected = true;