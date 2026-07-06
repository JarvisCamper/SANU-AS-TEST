import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Download, Loader2, ShoppingCart, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import type { Json } from "@/integrations/supabase/types";

interface ProfileRow {
  user_id: string;
  full_name: string;
  phone: string;
  email: string | null;
  created_at: string;
}

interface OrderRow {
  id: string;
  order_number: string | null;
  user_id: string | null;
  customer_email: string;
  customer_name: string;
  customer_phone: string;
  total: number;
  status: string;
  created_at: string;
}

interface CartRow {
  user_id: string;
  items: CartItem[];
  updated_at: string;
}

interface HiddenGuestCustomerRow {
  email: string;
}

interface SupabaseTableError {
  code?: string;
  message?: string;
}

interface OrderItemRow {
  order_id: string;
  product_id: string | null;
  product_name: string | null;
  quantity: number;
  price: number;
  products: { name: string } | { name: string }[] | null;
}

interface CartItem {
  product_id: string;
  name?: string;
  price?: number;
  quantity: number;
}

interface CustomerCart {
  id: string;
  label: string;
  items: CartItem[];
  updated_at: string;
  total: number;
}

interface ProductLite {
  id: string;
  name: string;
  price: number;
}

interface CustomerRow {
  id: string;
  user_id: string | null;
  full_name: string;
  phone: string;
  created_at: string;
  email: string;
  orderCount: number;
  lifetimeSpend: number;
  type: "registered" | "guest";
}

const normalizeEmail = (email: string | null | undefined) => email?.trim().toLowerCase() ?? "";

const csvCell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;

const isMissingHiddenGuestTableError = (error: SupabaseTableError | null | undefined) =>
  error?.code === "PGRST205" && error.message?.includes("admin_hidden_guest_customers");

const parseCartItems = (items: Json): CartItem[] => {
  if (!Array.isArray(items)) return [];

  return items
    .map((item): CartItem | null => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const productId = typeof item.product_id === "string" ? item.product_id : "";
      const quantity = Number(item.quantity);
      if (!productId || !Number.isFinite(quantity) || quantity <= 0) return null;
      return {
        product_id: productId,
        name: typeof item.name === "string" ? item.name : undefined,
        price: typeof item.price === "number" ? item.price : undefined,
        quantity,
      };
    })
    .filter((item): item is CartItem => Boolean(item));
};

const AdminCustomers = () => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [orderItems, setOrderItems] = useState<OrderItemRow[]>([]);
  const [carts, setCarts] = useState<CartRow[]>([]);
  const [products, setProducts] = useState<Map<string, ProductLite>>(new Map());
  const [selected, setSelected] = useState<CustomerRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CustomerRow | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);

  const getCartTotal = useCallback((items: CartItem[]) =>
    items.reduce((sum, item) => {
      const price = item.price ?? products.get(item.product_id)?.price ?? 0;
      return sum + price * item.quantity;
    }, 0), [products]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [profilesRes, ordersRes, orderItemsRes, cartsRes, hiddenGuestsRes, productsRes] = await Promise.all([
        supabase.from("profiles").select("user_id, full_name, phone, email, created_at"),
        supabase
          .from("orders")
          .select("id, order_number, user_id, customer_email, customer_name, customer_phone, total, status, created_at")
          .order("created_at", { ascending: false }),
        supabase
          .from("order_items")
          .select("order_id, product_id, product_name, quantity, price, products(name)"),
        supabase.from("user_carts").select("user_id, items, updated_at"),
        (supabase.from as unknown as (table: string) => {
          select: (cols: string) => Promise<{ data: HiddenGuestCustomerRow[] | null; error: SupabaseTableError | null }>;
        })("admin_hidden_guest_customers").select("email"),
        supabase.from("products").select("id, name, price"),
      ]);

      const profiles: ProfileRow[] = (profilesRes.data as ProfileRow[]) ?? [];
      const allOrders: OrderRow[] = (ordersRes.data as OrderRow[]) ?? [];
      const allOrderItems: OrderItemRow[] = (orderItemsRes.data as OrderItemRow[]) ?? [];
      const allCarts: CartRow[] = ((cartsRes.data as { user_id: string; items: Json; updated_at: string }[]) ?? []).map(
        (cart) => ({
          user_id: cart.user_id,
          items: parseCartItems(cart.items),
          updated_at: cart.updated_at,
        }),
      );
      if (hiddenGuestsRes.error && !isMissingHiddenGuestTableError(hiddenGuestsRes.error)) {
        console.error("Load hidden guest customers failed:", hiddenGuestsRes.error);
      }

      const hiddenGuestEmails = new Set(
        hiddenGuestsRes.error ? [] : (hiddenGuestsRes.data ?? []).map((row) => normalizeEmail(row.email)),
      );
      const allProducts: ProductLite[] = (productsRes.data as ProductLite[]) ?? [];

      const byId = new Map<string, CustomerRow>();
      const userToId = new Map<string, string>();
      const emailToId = new Map<string, string>();

      const upsertCustomer = (input: {
        user_id?: string | null;
        email?: string | null;
        full_name?: string | null;
        phone?: string | null;
        created_at: string;
        type?: "registered" | "guest";
      }) => {
        const email = normalizeEmail(input.email);
        const existingId = (input.user_id && userToId.get(input.user_id)) || (email && emailToId.get(email));
        const id = existingId || (email ? `email:${email}` : `user:${input.user_id}`);
        if (!id) return null;

        const existing = byId.get(id);
        const next: CustomerRow = {
          id,
          user_id: existing?.user_id ?? input.user_id ?? null,
          email: existing?.email || email,
          full_name: existing?.full_name || input.full_name?.trim() || "",
          phone: existing?.phone || input.phone?.trim() || "",
          created_at:
            existing && new Date(existing.created_at) < new Date(input.created_at)
              ? existing.created_at
              : input.created_at,
          orderCount: existing?.orderCount ?? 0,
          lifetimeSpend: existing?.lifetimeSpend ?? 0,
          type: existing?.type === "registered" || input.type === "registered" ? "registered" : "guest",
        };

        byId.set(id, next);
        if (next.user_id) userToId.set(next.user_id, id);
        if (next.email) emailToId.set(next.email, id);
        return next;
      };

      for (const profile of profiles) {
        upsertCustomer({
          user_id: profile.user_id,
          email: profile.email,
          full_name: profile.full_name,
          phone: profile.phone,
          created_at: profile.created_at,
          type: "registered",
        });
      }

      for (const order of allOrders) {
        const orderEmail = normalizeEmail(order.customer_email);
        if (!order.user_id && hiddenGuestEmails.has(orderEmail)) continue;

        const customer = upsertCustomer({
          user_id: order.user_id,
          email: orderEmail,
          full_name: order.customer_name,
          phone: order.customer_phone,
          created_at: order.created_at,
          type: order.user_id ? "registered" : "guest",
        });
        if (!customer) continue;
        customer.orderCount += 1;
        if (order.status === "paid" || order.status === "shipped") {
          customer.lifetimeSpend += order.total;
        }
      }

      const customers = Array.from(byId.values()).sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );

      setRows(customers);
      setOrders(allOrders);
      setOrderItems(allOrderItems);
      setCarts(allCarts);
      setProducts(new Map(allProducts.map((p) => [p.id, p])));
      setLoading(false);
    })();
  }, []);

  const selectedOrders = useMemo(
    () =>
      selected
        ? orders.filter(
            (o) =>
              (selected.user_id != null && o.user_id === selected.user_id) ||
              normalizeEmail(o.customer_email) === selected.email,
          )
        : [],
    [selected, orders],
  );
  const orderItemsByOrder = useMemo(() => {
    const map = new Map<string, OrderItemRow[]>();
    for (const item of orderItems) {
      const list = map.get(item.order_id) ?? [];
      list.push(item);
      map.set(item.order_id, list);
    }
    return map;
  }, [orderItems]);
  const selectedCarts = useMemo<CustomerCart[]>(() => {
    if (!selected || !selected.user_id) return [];

    return carts
      .filter((cart) => cart.user_id === selected.user_id && cart.items.length > 0)
      .map((cart) => ({
        id: `cart:${cart.user_id}`,
        label: t("admin.customers.activeCart", "Aktiv handlekurv"),
        items: cart.items,
        updated_at: cart.updated_at,
        total: getCartTotal(cart.items),
      }));
  }, [selected, carts, getCartTotal, t]);

  const deleteCustomer = async () => {
    if (!deleteTarget) return;

    if (!deleteTarget.user_id) {
      const email = normalizeEmail(deleteTarget.email);
      if (!email) return;

      setDeletingUserId(deleteTarget.id);
      const { error } = await (supabase.from as unknown as (table: string) => {
        upsert: (values: { email: string }, options: { onConflict: string }) => Promise<{ error: SupabaseTableError | null }>;
      })("admin_hidden_guest_customers")
        .upsert({ email }, { onConflict: "email" });
      setDeletingUserId(null);

      if (error) {
        console.error("Hide guest customer failed:", error);
        if (isMissingHiddenGuestTableError(error)) {
          toast.error(t("admin.customers.hiddenGuestTableMissing", "Guest customer delete setup is missing. Apply the latest Supabase migration."));
          return;
        }
        toast.error(t("admin.customers.deleteFailed"));
        return;
      }

      toast.success(t("admin.customers.deleted"));
      setRows((prev) => prev.filter((row) => row.id !== deleteTarget.id));
      setSelected((current) => current?.id === deleteTarget.id ? null : current);
      setDeleteTarget(null);
      return;
    }

    setDeletingUserId(deleteTarget.user_id);
    const { data, error } = await supabase.functions.invoke("delete-customer-account", {
      body: { user_id: deleteTarget.user_id },
    });
    setDeletingUserId(null);

    if (error || data?.error) {
      console.error("Delete customer failed:", error || data?.error);
      toast.error(t("admin.customers.deleteFailed"));
      return;
    }

    toast.success(t("admin.customers.deleted"));
    setRows((prev) => prev.filter((row) => row.user_id !== deleteTarget.user_id));
    setCarts((prev) => prev.filter((cart) => cart.user_id !== deleteTarget.user_id));
    setSelected((current) => current?.user_id === deleteTarget.user_id ? null : current);
    setDeleteTarget(null);
  };

  const exportCustomersCsv = () => {
    const csvRows = [
      ["name", "email", "phone", "joined", "type", "orders", "lifetime_spend"],
      ...rows.map((customer) => [
        customer.full_name,
        customer.email,
        customer.phone,
        new Date(customer.created_at).toISOString(),
        customer.type,
        customer.orderCount,
        customer.lifetimeSpend,
      ]),
    ];
    const csv = csvRows.map((row) => row.map(csvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>{t("admin.customers.title", "Kunder")} ({rows.length})</CardTitle>
          <Button variant="outline" onClick={exportCustomersCsv} disabled={!rows.length} className="gap-2">
            <Download className="h-4 w-4" />
            {t("admin.customers.exportCsv", "Eksporter CSV")}
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto px-2 sm:px-4">
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              {t("admin.customers.empty", "Ingen registrerte kunder ennå.")}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("admin.customers.name", "Navn")}</TableHead>
                  <TableHead>{t("admin.customers.email", "E-post")}</TableHead>
                  <TableHead>{t("admin.customers.phone", "Telefon")}</TableHead>
                  <TableHead>{t("admin.customers.joined", "Registrert")}</TableHead>
                  <TableHead className="text-right">{t("admin.customers.orders", "Bestillinger")}</TableHead>
                  <TableHead className="text-right">{t("admin.customers.spend", "Sum")}</TableHead>
                  <TableHead className="text-right">{t("admin.common.actions", "Handlinger")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((c) => {
                  const hasCart = !!c.user_id && carts.some((ct) => ct.user_id === c.user_id && ct.items.length > 0);
                  const isDeleting = !!c.user_id && deletingUserId === c.user_id;
                  return (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <span>{c.full_name || "—"}</span>
                          {c.type === "guest" && (
                            <Badge variant="secondary" className="text-[10px]">
                              {t("admin.customers.guest", "Gjest")}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{c.email || "—"}</TableCell>
                      <TableCell className="text-sm">{c.phone || "—"}</TableCell>
                      <TableCell className="text-sm whitespace-nowrap">
                        {new Date(c.created_at).toLocaleDateString("nb-NO")}
                      </TableCell>
                      <TableCell className="text-right">{c.orderCount}</TableCell>
                      <TableCell className="text-right font-bold">{c.lifetimeSpend} kr</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => setSelected(c)}>
                            {hasCart && <ShoppingCart className="mr-1 h-3 w-3" />}
                            {t("admin.customers.view", "Vis")}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-9 w-9 text-destructive"
                            disabled={isDeleting}
                            onClick={() => setDeleteTarget(c)}
                            title={t("admin.customers.delete", "Slett konto")}
                          >
                            {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Sheet open={!!selected} onOpenChange={(v) => !v && setSelected(null)}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle>{selected.full_name || selected.email}</SheetTitle>
              </SheetHeader>
              <div className="mt-6 space-y-6">
                {selected.user_id && (
                  <section>
                    <h3 className="text-sm font-semibold mb-2">
                      {t("admin.customers.cart", "Handlekurv")}
                    </h3>
                    {selectedCarts.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        {t("admin.customers.cartEmpty", "Tom.")}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {selectedCarts.map((cart) => (
                          <div key={cart.id} className="rounded-lg border p-3 space-y-1">
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <Badge variant="outline">{cart.label}</Badge>
                              <span className="text-xs text-muted-foreground">
                                {new Date(cart.updated_at).toLocaleString("nb-NO")}
                              </span>
                            </div>
                            {cart.items.map((it) => {
                              const p = products.get(it.product_id);
                              const price = it.price ?? p?.price ?? 0;
                              return (
                                <div key={`${cart.id}:${it.product_id}`} className="flex justify-between gap-3 text-sm">
                                  <span>
                                    {it.name ?? p?.name ?? it.product_id.slice(0, 8)} ×{it.quantity}
                                  </span>
                                  <span className="text-muted-foreground">
                                    {price * it.quantity} kr
                                  </span>
                                </div>
                              );
                            })}
                            <div className="mt-2 pt-2 border-t flex justify-between text-sm font-bold">
                              <span>{t("admin.customers.cartTotal", "Sum")}</span>
                              <span>{cart.total} kr</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                <section>
                  <h3 className="text-sm font-semibold mb-2">
                    {t("admin.customers.orderHistory", "Bestillinger")}
                  </h3>
                  {selectedOrders.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t("admin.customers.noOrders", "Ingen bestillinger.")}
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {selectedOrders.map((o) => (
                        <li key={o.id} className="rounded-lg border p-3 text-sm">
                          <div className="flex justify-between gap-3">
                            <div>
                              <p className="font-medium">
                                {o.order_number || o.id}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {new Date(o.created_at).toLocaleDateString("nb-NO")}
                              </p>
                              <Badge variant="secondary" className="mt-1">
                                {t(`admin.status.${o.status}`, o.status)}
                              </Badge>
                            </div>
                            <p className="font-bold">{o.total} kr</p>
                          </div>
                          {(orderItemsByOrder.get(o.id)?.length ?? 0) > 0 && (
                            <div className="mt-3 space-y-1 border-t pt-2">
                              {orderItemsByOrder.get(o.id)?.map((item) => {
                                const product = item.product_id ? products.get(item.product_id) : undefined;
                                const relationName = Array.isArray(item.products) ? item.products[0]?.name : item.products?.name;
                                return (
                                  <div key={`${o.id}:${item.product_id ?? item.product_name ?? "item"}`} className="flex justify-between gap-3 text-xs">
                                    <span>{relationName ?? item.product_name ?? product?.name ?? item.product_id?.slice(0, 8)} ×{item.quantity}</span>
                                    <span className="text-muted-foreground">{item.price * item.quantity} kr</span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("admin.customers.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("admin.customers.deleteDescription", {
                name: deleteTarget?.full_name || deleteTarget?.email || deleteTarget?.user_id,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("admin.common.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={deleteCustomer}>
              {t("admin.customers.deleteAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default AdminCustomers;
