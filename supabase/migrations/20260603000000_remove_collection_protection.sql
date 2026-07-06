-- Drop the trigger and function that prevent editing/deleting protected collections
DROP TRIGGER IF EXISTS collections_protect_system ON public.collections;
DROP FUNCTION IF EXISTS public.protect_system_collections();

-- Unprotect all existing collections so they can be freely edited or deleted
UPDATE public.collections SET is_protected = false WHERE is_protected = true;
