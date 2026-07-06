import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Product } from "@/lib/types";
import { ProductGroup } from "@/lib/interface";


export const useProducts = () => {
  return useQuery({
    queryKey: ["products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("published", true)
        .order("is_bestseller", { ascending: false });
      if (error) throw error;
      return data as Product[];
    },
  });
};

/** Group products by product_family (falls back to id for ungrouped) */
export const groupProducts = (products: Product[]): ProductGroup[] => {
  const map = new Map<string, Product[]>();

  for (const p of products) {
    const key = p.product_family || p.id;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(p);
  }

  const groups: ProductGroup[] = [];
  for (const [key, variants] of map) {
    variants.sort((a, b) => a.created_at.localeCompare(b.created_at));
    const first = variants[0];
    groups.push({
      groupKey: key,
      name: first.name,
      collection: first.collection,
      variants,
    });
  }

  groups.sort((a, b) => {
    const aBS = a.variants.some((v) => v.is_bestseller) ? 0 : 1;
    const bBS = b.variants.some((v) => v.is_bestseller) ? 0 : 1;
    return aBS - bBS;
  });

  return groups;
};

/** Group ProductGroups by collection. Pass collection metadata for label/order. */
export const groupByCollection = (
  groups: ProductGroup[],
  meta?: Array<{ slug: string; label: string; label_en?: string; sort_order?: number; icon?: string }>,
  lang: string = "no",
): { collection: string; label: string; icon?: string; groups: ProductGroup[] }[] => {
  const collectionMap = new Map<string, ProductGroup[]>();
  for (const g of groups) {
    const key = String(g.collection);
    if (!collectionMap.has(key)) collectionMap.set(key, []);
    collectionMap.get(key)!.push(g);
  }

  const metaBySlug = new Map((meta ?? []).map((m) => [m.slug, m]));

  const humanizeSlug = (slug: string) =>
    slug
      .split(/[-_]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");

  const getMetaLabel = (m: { slug: string; label: string; label_en?: string }) =>
    (lang.startsWith("en") && m.label_en ? m.label_en : m.label).trim() ||
    humanizeSlug(m.slug);

  const labelCounts = new Map<string, number>();
  for (const m of meta ?? []) {
    const key = getMetaLabel(m).toLowerCase();
    labelCounts.set(key, (labelCounts.get(key) ?? 0) + 1);
  }

  const result = (meta ?? []).map((m) => {
    const label = getMetaLabel(m);
    const hasDuplicateLabel = (labelCounts.get(label.toLowerCase()) ?? 0) > 1;
    return {
      collection: m.slug,
      label: hasDuplicateLabel ? humanizeSlug(m.slug) : label,
      icon: m.icon,
      groups: collectionMap.get(m.slug) ?? [],
      _order: m.sort_order ?? 999,
    };
  });

  for (const [slug, gs] of collectionMap.entries()) {
    if (metaBySlug.has(slug)) continue;
    const m = metaBySlug.get(slug);
    const label = m ? getMetaLabel(m) : humanizeSlug(slug);
    result.push({ collection: slug, label, icon: m?.icon, groups: gs, _order: m?.sort_order ?? 999 });
  }

  result.sort((a, b) => a._order - b._order);
  return result.map(({ _order, ...rest }) => rest);
};

export type { Product, ProductGroup };
