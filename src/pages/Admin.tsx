import { useCallback, useEffect, useState } from "react";
import { getColorHex } from "@/lib/colors";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { LogOut, FileText, Loader2, Package, ShoppingCart, Warehouse, Archive, ArchiveRestore, Bell, Printer, Mail, Tag, Gift, SlidersHorizontal, Users, Trash2, Download, Store } from "lucide-react";
import { toast } from "sonner";
import OrderReceipt from "@/components/OrderReceipt";
import AdminProductManager from "@/components/admin/AdminProductManager";
import AdminInventory from "@/components/admin/AdminInventory";
import AdminWaitlist from "@/components/admin/AdminWaitlist";
import ManualOrderForm from "@/components/admin/ManualOrderForm";
import AdminContactMessages from "@/components/admin/AdminContactMessages";
import AdminPromoCodes from "@/components/admin/AdminPromoCodes";
import AdminNewsletter from "@/components/admin/AdminNewsletter";
import AdminStorefrontSettings from "@/components/admin/AdminStorefrontSettings";
import AdminCollections from "@/components/admin/AdminCollections";
import AdminCustomers from "@/components/admin/AdminCustomers";
import AdminPickupLocations from "@/components/admin/AdminPickupLocations";
import AdminPageSections from "@/components/admin/AdminPageSections";
import LanguageToggle from "@/components/LanguageToggle";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import type { Order } from "@/types/order";
import SEO from "@/components/SEO";

// Filter chips inside Bestillinger tab. Orders only exist once payment succeeds.
const STATUS_OPTIONS = ["paid", "shipped", "refunded"] as const;

// Statuses admin can manually set.
const MANUAL_STATUS_OPTIONS = ["paid", "shipped", "refunded"] as const;

const formatPickupLocation = (pickupLocation: unknown) => {
  if (!pickupLocation || typeof pickupLocation !== "object") return "";
  const location = pickupLocation as Record<string, unknown>;
  return [
    location.name,
    location.address,
    [location.postal_code, location.city].filter(Boolean).join(" "),
    location.country,
  ]
    .filter(Boolean)
    .map(String)
    .join(", ");
};
const csvCell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;

const Admin = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isAdmin, loading: authLoading } = useAdminAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("paid");
  const [confirmAction, setConfirmAction] = useState<{ orderId: string; action: "refunded" | "archived" | "restore" | "shipped" | "delete" } | null>(null);
  const [refundingOrderId, setRefundingOrderId] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*, products(name, color))")
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(t("admin.orders.loadFailed"));
      console.error(error);
    } else {
      setOrders((data as unknown as Order[]) || []);
    }
    setLoading(false);
  }, [t]);

  useEffect(() => {
    if (isAdmin) fetchOrders();
  }, [isAdmin, fetchOrders]);

  const handleStatusChange = (orderId: string, newStatus: string) => {
    if (newStatus === "refunded" || newStatus === "shipped") {
      setConfirmAction({ orderId, action: newStatus });
    } else {
      updateOrderStatus(orderId, newStatus);
    }
  };

  const sendShippedNotification = async (orderId: string): Promise<boolean> => {
    const order = orders.find((o) => o.id === orderId);
    const { data, error } = await supabase.functions.invoke("send-shipped-notification", {
      body: { orderId },
    });

    if (error || data?.error) {
      console.error("Shipment email failed:", error || data?.error);
      toast.error(t("admin.orders.shipmentEmailFailed"));
      return false;
    }

    toast.success(t("admin.orders.shipmentEmailSent", { email: order?.customer_email ?? "" }));
    return true;
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    const order = orders.find((o) => o.id === orderId);

    if (newStatus === "refunded" && order?.vipps_order_id) {
      await refundVippsOrder(orderId);
      return;
    }

    const { error } = await supabase
      .from("orders")
      .update({ status: newStatus })
      .eq("id", orderId);

    if (error) {
      toast.error(t("admin.orders.updateFailed"));
      console.error(error);
    } else {
      toast.success(t("admin.orders.statusUpdated", { status: t(`admin.status.${newStatus}`, newStatus) }));
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
      if (newStatus === "shipped") {
        await sendShippedNotification(orderId);
      }
    }
  };

  const refundVippsOrder = async (orderId: string) => {
    setRefundingOrderId(orderId);
    const { data, error } = await supabase.functions.invoke("refund-vipps-payment", {
      body: { order_id: orderId },
    });
    setRefundingOrderId(null);

    if (error || data?.error) {
      console.error("Vipps refund failed:", error || data?.error);
      toast.error(t("admin.orders.refundFailed", "Could not refund Vipps payment"));
      return;
    }

    toast.success(t("admin.orders.refundSucceeded", "Vipps payment refunded"));
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: "refunded", vipps_status: data?.vipps_status ?? o.vipps_status } : o));
  };

  const archiveOrder = (orderId: string) => {
    setConfirmAction({ orderId, action: "archived" });
  };

  const restoreOrder = (orderId: string) => {
    setConfirmAction({ orderId, action: "restore" });
  };

  const deleteArchivedOrder = (orderId: string) => {
    setConfirmAction({ orderId, action: "delete" });
  };

  const openPackingSlip = (orderId: string) => {
    const packingSlipWindow = window.open("", "_blank");

    if (!packingSlipWindow) {
      toast.error(t("admin.orders.packingSlipPopupBlocked"));
      return;
    }

    try {
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (!key) continue;

        const value = sessionStorage.getItem(key);
        if (value !== null) {
          packingSlipWindow.sessionStorage.setItem(key, value);
        }
      }
    } catch (error) {
      console.warn("Could not copy admin session into packing slip tab", error);
    }

    packingSlipWindow.location.href = `${window.location.origin}/packing-slip/${orderId}`;
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    if (confirmAction.action === "delete") {
      const { error } = await supabase
        .from("orders")
        .delete()
        .eq("id", confirmAction.orderId)
        .eq("status", "archived");

      if (error) {
        console.error(error);
        toast.error(t("admin.orders.deleteFailed"));
      } else {
        toast.success(t("admin.orders.deleted"));
        setOrders((prev) => prev.filter((order) => order.id !== confirmAction.orderId));
      }
      setConfirmAction(null);
      return;
    }

    const status = confirmAction.action === "restore" ? "paid" : confirmAction.action;
    await updateOrderStatus(confirmAction.orderId, status);
    setConfirmAction(null);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/admin-login");
  };

  const shortId = (order: Order) => order.sale_number ? `SALG-${order.sale_number}` : "SALG-UNASSIGNED";
  const getItemName = (item: Order["order_items"][number]) =>
    item.products?.name ?? item.product_name ?? item.product_id?.slice(0, 8) ?? "Deleted product";
  const getItemColor = (item: Order["order_items"][number]) => item.products?.color ?? item.product_color;

  const activeOrders = orders.filter(o => o.status !== "archived");
  const archivedOrders = orders.filter(o => o.status === "archived");

  const filteredOrders = statusFilter === "all"
    ? activeOrders
    : activeOrders.filter(o => o.status === statusFilter);

  const statusCounts = activeOrders.reduce((acc, o) => {
    acc[o.status] = (acc[o.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const exportOrdersCsv = () => {
    const rows = [
      [
        "Sales document number", "Customer name", "Email", "Phone", "Customer address",
        "Items", "Quantity", "Total amount (NOK)", "Order status", "Payment status",
        "Delivery/pickup type", "Pickup location", "Created date",
      ],
      ...filteredOrders.map((order) => [
        order.sale_number ? `SALG-${order.sale_number}` : "SALG-UNASSIGNED",
        order.customer_name,
        order.customer_email,
        order.customer_phone,
        [order.customer_address, `${order.customer_zip || ""} ${order.customer_city || ""}`.trim()].filter(Boolean).join(", "),
        order.order_items.map((item) => `${getItemName(item)} x${item.quantity}`).join("; "),
        order.order_items.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
        order.total,
        order.status,
        order.status === "paid" || order.status === "shipped" ? "paid" : order.status,
        order.delivery_method === "pickup" ? "pickup" : "delivery",
        formatPickupLocation(order.pickup_location),
        new Date(order.created_at).toISOString(),
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sanu-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  if (authLoading || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (selectedOrder) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b bg-card">
          <div className="container flex items-center justify-between py-4">
            <h1 className="text-lg font-black">{t("admin.orders.receipt")}</h1>
            <Button variant="outline" onClick={() => setSelectedOrder(null)}>{t("admin.common.back")}</Button>
          </div>
        </header>
        <main className="container py-8">
          <OrderReceipt order={selectedOrder} />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={t("admin.seo.title")}
        description={t("admin.seo.description")}
        path="/admin"
        noindex
      />
      <header className="border-b bg-card">
        <div className="container flex items-center justify-between py-4">
          <h1 className="text-lg font-black">Sanu Admin</h1>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" /> {t("admin.common.logout")}
            </Button>
          </div>
        </div>
      </header>

      <main className="container py-8">
        <Tabs defaultValue="orders">
          <div className="mb-6 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <TabsList className="inline-flex h-auto w-auto justify-start gap-1 whitespace-nowrap">
            <TabsTrigger value="orders" className="gap-2">
              <ShoppingCart className="h-4 w-4" /> {t("admin.tabs.orders")}
            </TabsTrigger>
            <TabsTrigger value="products" className="gap-2">
              <Package className="h-4 w-4" /> {t("admin.tabs.products")}
            </TabsTrigger>
            <TabsTrigger value="collections" className="gap-2">
              <Tag className="h-4 w-4" /> {t("admin.tabs.collections")}
            </TabsTrigger>
            <TabsTrigger value="storefront" className="gap-2">
              <SlidersHorizontal className="h-4 w-4" /> {t("admin.tabs.storefront")}
            </TabsTrigger>
            <TabsTrigger value="pickup" className="gap-2">
              <Store className="h-4 w-4" /> {t("admin.tabs.pickup")}
            </TabsTrigger>
            <TabsTrigger value="inventory" className="gap-2">
              <Warehouse className="h-4 w-4" /> {t("admin.tabs.inventory")}
            </TabsTrigger>
            <TabsTrigger value="archive" className="gap-2">
              <Archive className="h-4 w-4" /> {t("admin.tabs.archive")} {archivedOrders.length > 0 && `(${archivedOrders.length})`}
            </TabsTrigger>
            <TabsTrigger value="waitlist" className="gap-2">
              <Bell className="h-4 w-4" /> {t("admin.tabs.waitlist")}
            </TabsTrigger>
            <TabsTrigger value="messages" className="gap-2">
              <Mail className="h-4 w-4" /> {t("admin.tabs.messages")}
            </TabsTrigger>
            <TabsTrigger value="newsletter" className="gap-2">
              <Mail className="h-4 w-4" /> {t("admin.tabs.newsletter")}
            </TabsTrigger>
            <TabsTrigger value="promo" className="gap-2">
              <Tag className="h-4 w-4" /> {t("admin.tabs.promo")}
            </TabsTrigger>
            <TabsTrigger value="customers" className="gap-2">
              <Users className="h-4 w-4" /> {t("admin.tabs.customers")}
            </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="orders">
            {loading ? (
              <div className="flex justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : activeOrders.length === 0 ? (
              <div className="flex items-center justify-center gap-4 py-20">
                <p className="text-muted-foreground">{t("admin.orders.noActive")}</p>
                <ManualOrderForm onOrderCreated={fetchOrders} />
              </div>
            ) : (
              <>
                {/* Status filter bar + manual order */}
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant={statusFilter === "all" ? "default" : "outline"}
                    onClick={() => setStatusFilter("all")}
                   >
                    {t("admin.orders.all")} ({activeOrders.length})
                  </Button>
                  {STATUS_OPTIONS.map(s => (
                    <Button
                      key={s}
                      size="sm"
                      variant={statusFilter === s ? "default" : "outline"}
                      onClick={() => setStatusFilter(s)}
                    >
                      {t(`admin.status.${s}`)} ({statusCounts[s] || 0})
                    </Button>
                  ))}
                  <div className="ml-auto flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={exportOrdersCsv} disabled={!filteredOrders.length} className="gap-2">
                      <Download className="h-4 w-4" /> Export CSV
                    </Button>
                    <ManualOrderForm onOrderCreated={fetchOrders} />
                  </div>
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle>
                      {statusFilter === "all" ? t("admin.orders.allOrders") : t(`admin.status.${statusFilter}`, statusFilter)} ({filteredOrders.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="overflow-x-auto px-2 sm:px-4">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="py-4">{t("admin.orders.date")}</TableHead>
                          <TableHead className="py-4">Ordre-ID</TableHead>
                          <TableHead className="py-4">{t("admin.orders.customer")}</TableHead>
                          <TableHead className="py-4">{t("admin.orders.contact")}</TableHead>
                          <TableHead className="py-4">{t("admin.orders.products")}</TableHead>
                          <TableHead className="py-4">{t("admin.orders.total")}</TableHead>
                          <TableHead className="py-4">{t("admin.orders.status")}</TableHead>
                          <TableHead className="py-4 text-right">{t("admin.orders.actions")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredOrders.map((order) => (
                          <TableRow key={order.id}>
                            <TableCell className="whitespace-nowrap py-4 align-top text-sm">
                              {new Date(order.created_at).toLocaleDateString("nb-NO")}
                            </TableCell>
                            <TableCell className="py-4 align-top">
                              <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">{shortId(order)}</span>
                            </TableCell>
                            <TableCell className="py-4 align-top">
                              <div className="space-y-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <p className="font-medium leading-tight">{order.customer_name}</p>
                                  {order.is_gift && (
                                    <Badge variant="secondary" className="gap-1 text-[10px] py-0 px-1.5 h-5">
                                      <Gift className="h-3 w-3" /> {t("admin.orders.gift")}
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground leading-tight">
                                  {order.delivery_method === "pickup"
                                    ? formatPickupLocation(order.pickup_location) || t("admin.receipt.pickup")
                                    : <>{order.customer_address && `${order.customer_address}, `}{order.customer_zip} {order.customer_city}</>}
                                </p>
                                {order.is_gift && order.gift_message && (
                                  <p className="text-xs italic text-foreground/80 leading-snug max-w-[260px] line-clamp-2 border-l-2 border-primary/40 pl-2 mt-1">
                                    "{order.gift_message}"
                                  </p>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="py-4 align-top">
                              <div className="space-y-1">
                                <p className="text-xs leading-tight">{order.customer_email}</p>
                                <p className="text-xs text-muted-foreground leading-tight">{order.customer_phone || "—"}</p>
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[220px] py-4 align-top">
                              <div className="space-y-1">
                                {order.order_items.map((item) => {
                                  const color = getItemColor(item);
                                  return (
                                    <p key={item.id} className="text-xs flex items-center gap-1.5">
                                      {color && (
                                        <span className="inline-block h-2.5 w-2.5 rounded-full border border-border flex-shrink-0" style={{ backgroundColor: getColorHex(color) }} />
                                      )}
                                      {getItemName(item)}{item.quantity > 1 ? ` ×${item.quantity}` : ""}
                                    </p>
                                  );
                                })}
                              </div>
                            </TableCell>
                            <TableCell className="py-4 align-top font-bold whitespace-nowrap">{order.total} kr</TableCell>
                            <TableCell className="py-4 align-top">
                              <Select
                                value={order.status}
                                onValueChange={(val) => handleStatusChange(order.id, val)}
                                disabled={refundingOrderId === order.id}
                              >
                                <SelectTrigger className="w-[120px]">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value={order.status} disabled>
                                    {t(`admin.status.${order.status}`, order.status)}
                                  </SelectItem>
                                  {MANUAL_STATUS_OPTIONS
                                    .filter(s => s !== order.status)
                                    .filter(s => s !== "refunded" || ["paid", "shipped", "payment_review"].includes(order.status))
                                    .map(s => (
                                      <SelectItem key={s} value={s}>
                                        {t(`admin.status.${s}`)}
                                      </SelectItem>
                                    ))}
                                </SelectContent>
                              </Select>
                            </TableCell>
                            <TableCell className="py-4 align-top">
                              <div className="flex items-center justify-end gap-1">
                                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setSelectedOrder(order)} title={t("admin.orders.receipt")}>
                                  {refundingOrderId === order.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                                </Button>
                                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openPackingSlip(order.id)} title={t("admin.orders.packingSlip")}>
                                  <Printer className="h-4 w-4" />
                                </Button>
                                <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground" onClick={() => archiveOrder(order.id)} title={t("admin.orders.archive")}>
                                  <Archive className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          <TabsContent value="products">
            <AdminProductManager />
          </TabsContent>

          <TabsContent value="collections">
            <AdminCollections />
          </TabsContent>

          <TabsContent value="storefront">
            <div className="space-y-8">
              <AdminStorefrontSettings />
              <AdminPageSections />
            </div>
          </TabsContent>

          <TabsContent value="pickup">
            <AdminPickupLocations />
          </TabsContent>

          <TabsContent value="inventory">
            <AdminInventory />
          </TabsContent>

          <TabsContent value="waitlist">
            <AdminWaitlist />
          </TabsContent>

          <TabsContent value="messages">
            <AdminContactMessages />
          </TabsContent>

          <TabsContent value="newsletter">
            <AdminNewsletter />
          </TabsContent>

          <TabsContent value="promo">
            <AdminPromoCodes />
          </TabsContent>

          <TabsContent value="customers">
            <AdminCustomers />
          </TabsContent>


          <TabsContent value="archive">
            {archivedOrders.length === 0 ? (
              <div className="flex justify-center py-20">
                <p className="text-muted-foreground">{t("admin.orders.noArchived")}</p>
              </div>
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>{t("admin.orders.archivedOrders")} ({archivedOrders.length})</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto px-2 sm:px-4">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="py-4">{t("admin.orders.date")}</TableHead>
                        <TableHead className="py-4">Ordre-ID</TableHead>
                        <TableHead className="py-4">{t("admin.orders.customer")}</TableHead>
                        <TableHead className="py-4">{t("admin.orders.email")}</TableHead>
                        <TableHead className="py-4">{t("admin.orders.products")}</TableHead>
                        <TableHead className="py-4">{t("admin.orders.total")}</TableHead>
                        <TableHead className="py-4 text-right">{t("admin.orders.actions")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {archivedOrders.map((order) => (
                        <TableRow key={order.id} className="opacity-70">
                          <TableCell className="whitespace-nowrap py-4 align-top text-sm">
                            {new Date(order.created_at).toLocaleDateString("nb-NO")}
                          </TableCell>
                          <TableCell className="py-4 align-top">
                            <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">{shortId(order)}</span>
                          </TableCell>
                          <TableCell className="py-4 align-top">{order.customer_name}</TableCell>
                          <TableCell className="py-4 align-top text-xs">{order.customer_email}</TableCell>
                          <TableCell className="max-w-[220px] py-4 align-top">
                            <div className="space-y-1">
                              {order.order_items.map((item) => {
                                const color = getItemColor(item);
                                return (
                                  <p key={item.id} className="text-xs flex items-center gap-1.5">
                                    {color && (
                                      <span className="inline-block h-2.5 w-2.5 rounded-full border border-border flex-shrink-0" style={{ backgroundColor: getColorHex(color) }} />
                                    )}
                                    {getItemName(item)}{item.quantity > 1 ? ` ×${item.quantity}` : ""}
                                  </p>
                                );
                              })}
                            </div>
                          </TableCell>
                          <TableCell className="py-4 align-top font-bold whitespace-nowrap">{order.total} kr</TableCell>
                          <TableCell className="py-4 align-top">
                            <div className="flex items-center justify-end gap-1">
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setSelectedOrder(order)} title={t("admin.orders.receipt")}>
                                <FileText className="h-4 w-4" />
                              </Button>
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => restoreOrder(order.id)} title={t("admin.orders.restore")}>
                                <ArchiveRestore className="h-4 w-4" />
                              </Button>
                              <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => deleteArchivedOrder(order.id)} title={t("admin.orders.delete")}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </main>

      <AlertDialog open={!!confirmAction} onOpenChange={(open) => !open && setConfirmAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.action === "refunded" && t("admin.confirm.refundTitle")}
              {confirmAction?.action === "archived" && t("admin.confirm.archiveTitle")}
              {confirmAction?.action === "restore" && t("admin.confirm.restoreTitle")}
              {confirmAction?.action === "shipped" && t("admin.confirm.shippedTitle")}
              {confirmAction?.action === "delete" && t("admin.confirm.deleteTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.action === "refunded" && t("admin.confirm.refundDescription")}
              {confirmAction?.action === "archived" && t("admin.confirm.archiveDescription")}
              {confirmAction?.action === "restore" && t("admin.confirm.restoreDescription")}
              {confirmAction?.action === "shipped" && t("admin.confirm.shippedDescription")}
              {confirmAction?.action === "delete" && t("admin.confirm.deleteDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("admin.common.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={executeConfirmedAction}>
              {confirmAction?.action === "refunded" ? t("admin.confirm.refundAction") :
               confirmAction?.action === "archived" ? t("admin.confirm.archiveAction") :
               confirmAction?.action === "shipped" ? t("admin.confirm.shippedAction") :
               confirmAction?.action === "delete" ? t("admin.confirm.deleteAction") :
               t("admin.confirm.restoreAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Admin;
