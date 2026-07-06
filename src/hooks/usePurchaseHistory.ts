import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { Order } from "@/types/order";

export const usePurchaseHistory = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    supabase
      .from("orders")
      .select("*, order_items(*, products(name, color))")
      .in("status", ["paid", "shipped", "delivered", "completed"])
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          console.error(error);
          setError(error.message);
        } else {
          setOrders((data as unknown as Order[]) ?? []);
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  return { orders, loading, error };
};
