import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTranslation } from "react-i18next";
import type { Json } from "@/integrations/supabase/types";

type SiteSettingKey =
  | "banner_intro_en"
  | "banner_intro_no"
  | "banner_body_en"
  | "banner_body_no"
  | "banner_deal_en"
  | "banner_deal_no"
  | "featured_product_id";

type SiteSettings = Partial<Record<SiteSettingKey, string>>;

const jsonToString = (value: Json | undefined): string | undefined =>
  typeof value === "string" ? value : undefined;

export const useSiteSettings = () => {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["site-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("app_settings").select("key,value");
      if (error) throw error;

      return ((data ?? []) as { key: SiteSettingKey; value: Json }[]).reduce<SiteSettings>(
        (acc, row) => {
          acc[row.key] = jsonToString(row.value);
          return acc;
        },
        {},
      );
    },
    staleTime: 1000 * 60 * 5,
  });

  useEffect(() => {
    const handleSettingsUpdated = () => {
      void queryClient.invalidateQueries({ queryKey: ["site-settings"] });
    };
    window.addEventListener("sanu-settings-updated", handleSettingsUpdated);
    return () => window.removeEventListener("sanu-settings-updated", handleSettingsUpdated);
  }, [queryClient]);

  return query;
};

export const useLocalizedSiteSetting = (
  settings: SiteSettings | undefined,
  baseKey: "banner_intro" | "banner_body" | "banner_deal",
  _fallbackKey?: string,
) => {
  const { i18n } = useTranslation();
  const lang = i18n.language?.startsWith("no") ? "no" : "en";
  const localized = settings?.[`${baseKey}_${lang}` as SiteSettingKey];
  const englishFallback = settings?.[`${baseKey}_en` as SiteSettingKey];
  const norwegianFallback = settings?.[`${baseKey}_no` as SiteSettingKey];

  // An absent setting intentionally means "do not show this text". Falling
  // back to translation strings here made a cleared admin value reappear on
  // the storefront as the old default banner copy.
  return localized ?? englishFallback ?? norwegianFallback;
};
