// Two-way sync between localStorage cart and `user_carts` row when logged in.
// Pure side-effect hook; does NOT replace CartContext logic — it only mirrors it.
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { CartItem } from "@/contexts/CartContext";

interface PersistedItem {
  product_id: string;
  quantity: number;
}

interface Args {
  items: CartItem[];
  setItems: (items: CartItem[]) => void;
}

const STORAGE_KEY = "sanu-cart";

export const useCartSync = ({ items, setItems }: Args) => {
  const { user } = useAuth();
  const hydratedForUser = useRef<string | null>(null);
  const lastPushedHash = useRef<string>("");
  // Bumped on every user change so in-flight async hydration from a previous
  // user is ignored if it resolves after a new login.
  const activeRunId = useRef<number>(0);
  // Keep latest `items` available to the hydration effect WITHOUT making it
  // re-run on every cart change. The effect depends only on `user?.id`.
  const itemsRef = useRef<CartItem[]>(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // On login: merge local + remote, push merged back, then keep local in sync.
  // On logout: reset bookkeeping so the next login starts clean.
  useEffect(() => {
    activeRunId.current += 1;
    const runId = activeRunId.current;

    if (!user) {
      hydratedForUser.current = null;
      lastPushedHash.current = "";
      return;
    }
    if (hydratedForUser.current === user.id) return;

    (async () => {
      const { data, error } = await supabase
        .from("user_carts")
        .select("items")
        .eq("user_id", user.id)
        .maybeSingle();

      // Discard if user switched while we were awaiting.
      if (runId !== activeRunId.current) return;
      if (error) {
        console.warn("user_carts read failed", error);
        hydratedForUser.current = user.id;
        return;
      }

      const remote: PersistedItem[] = Array.isArray(data?.items)
        ? (data!.items as unknown as PersistedItem[])
        : [];

      // Merge: max quantity per product across remote + current local items.
      const localNow = itemsRef.current;
      const merged = new Map<string, number>();
      for (const r of remote) merged.set(r.product_id, r.quantity);
      for (const li of localNow) {
        const cur = merged.get(li.product.id) ?? 0;
        merged.set(li.product.id, Math.max(cur, li.quantity));
      }

      const ids = Array.from(merged.keys());
      if (ids.length === 0) {
        hydratedForUser.current = user.id;
        return;
      }
      const { data: prods } = await supabase
        .from("products")
        .select("*")
        .in("id", ids);

      if (runId !== activeRunId.current) return;
      const byId = new Map((prods ?? []).map((p) => [p.id, p]));
      const newItems: CartItem[] = [];
      for (const [pid, qty] of merged) {
        const product = byId.get(pid);
        if (!product) continue;
        newItems.push({ product: product as unknown as CartItem["product"], quantity: qty });
      }
      setItems(newItems);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newItems));
      } catch {
        /* ignore */
      }
      hydratedForUser.current = user.id;
    })();
  }, [user?.id, setItems]);

  // Push local cart changes up to user_carts.
  useEffect(() => {
    if (!user) return;
    if (hydratedForUser.current !== user.id) return;

    const payload: PersistedItem[] = items.map((i) => ({
      product_id: i.product.id,
      quantity: i.quantity,
    }));
    const hash = JSON.stringify(payload);
    if (hash === lastPushedHash.current) return;
    lastPushedHash.current = hash;

    const t = setTimeout(() => {
      supabase
        .from("user_carts")
        .upsert([
          { user_id: user.id, items: payload as unknown as never, updated_at: new Date().toISOString() },
        ])
        .then(({ error }) => {
          if (error) console.warn("user_carts upsert failed", error);
        });
    }, 600);

    return () => clearTimeout(t);
  }, [items, user]);
};
