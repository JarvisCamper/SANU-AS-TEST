import type { Tables } from "@/integrations/supabase/types";

//hooks/useProducts
export type Product = Tables<"products">;

//components/BrandStrip
export type Card = {
  key: "promise" | "story" | "ourCraft";
  to: string;
};

