import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Collection {
  id: string;
  slug: string;
  label: string;
  label_en: string;
  icon: string;
  sort_order: number;
  is_protected: boolean;
}

export const useCollections = () => {
  return useQuery({
    queryKey: ["collections"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("collections")
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data || []) as Collection[];
    },
    staleTime: 5 * 60 * 1000,
  });
};

export const getCollectionLabel = (
  c: Pick<Collection, "label" | "label_en">,
  lang: string,
) => (lang?.startsWith("en") && c.label_en ? c.label_en : c.label);
