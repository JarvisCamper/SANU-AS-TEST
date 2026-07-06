import React, { useState, useEffect } from "react";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import * as LucideIcons from "lucide-react";
import { Loader2, AlertTriangle, PackageCheck, PackageX, History, Package, Tag } from "lucide-react";
import { toast } from "sonner";
import { getColorHex } from "@/lib/colors";
import OptimizedImage from "@/components/ui/OptimizedImage";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import StockMovementLog from "./StockMovementLog";
import { useTranslation } from "react-i18next";
import { useCollections } from "@/hooks/useCollections";
import { getProductPrice } from "@/lib/pricing";
import { isComingSoon } from "@/lib/productStatus";

const renderColIcon = (name?: string, className = "inline h-4 w-4") => {
  const Icon =
    (name && (LucideIcons as unknown as Record<string, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>>)[name]) || Package;
  return <Icon className={className} aria-hidden />;
};

interface Product {
  id: string;
  name: string;
  price: number;
  discount_percent: number;
  stock: number;
  public_status: string;
  published: boolean;
  image_url: string;
  collection: string;
  color: string;
  product_family: string;
  stock_updated_at: string | null;
}

const CHANGE_REASONS = ["restock", "correction", "return", "damaged", "other"] as const;

const formatNorwegianDate = (dateStr: string | null) => {
  if (!dateStr) return "Aldri";
  return new Date(dateStr).toLocaleString("nb-NO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const AdminInventory = () => {
  const { t } = useTranslation();
  const { data: dbCollections } = useCollections();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editValue, setEditValue] = useState("");
  const [changeReason, setChangeReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [logProductId, setLogProductId] = useState<string | null>(null);

  useEffect(() => {
    fetchProducts();

    const handleProductsUpdated = () => fetchProducts();
    window.addEventListener("sanu-products-updated", handleProductsUpdated);
    return () => window.removeEventListener("sanu-products-updated", handleProductsUpdated);
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("products")
      .select("id, name, price, discount_percent, stock, public_status, published, image_url, collection, color, product_family, stock_updated_at")
      .order("name", { ascending: true })
      .order("color", { ascending: true });

    if (error) {
      toast.error(t("admin.inventory.loadFailed"));
    } else {
      setProducts((data as unknown as Product[]) || []);
    }
    setLoading(false);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setEditValue(String(product.stock));
    setChangeReason("");
  };

  const closeEdit = () => {
    setEditingProduct(null);
    setEditValue("");
    setChangeReason("");
  };

  const saveStock = async () => {
    if (!editingProduct) return;
    const newStock = parseInt(editValue);
    if (isNaN(newStock) || newStock < 0) {
      toast.error(t("admin.inventory.invalidQuantity"));
      return;
    }
    if (!changeReason) {
      toast.error(t("admin.inventory.selectReason"));
      return;
    }
    if (newStock === editingProduct.stock) {
      closeEdit();
      return;
    }

    setSaving(true);
    const now = new Date().toISOString();

    // Get current user
    const { data: { user } } = await supabase.auth.getUser();

    // Update stock and timestamp
    const { error: updateError } = await supabase
      .from("products")
      .update({ stock: newStock, stock_updated_at: now })
      .eq("id", editingProduct.id);

    if (updateError) {
      toast.error(t("admin.inventory.updateFailed"));
      setSaving(false);
      return;
    }

    // Log the movement
    const { error: logError } = await supabase
      .from("stock_movements")
      .insert({
        product_id: editingProduct.id,
        old_stock: editingProduct.stock,
        new_stock: newStock,
        change_reason: t(`admin.inventory.reasons.${changeReason}`, changeReason),
        changed_by: user?.id || null,
        source: "manual",
      });

    if (logError) {
      console.error("Could not log stock movement:", logError);
    }

    toast.success(t("admin.inventory.updated"));
    setProducts((prev) =>
      prev.map((p) =>
        p.id === editingProduct.id
          ? { ...p, stock: newStock, stock_updated_at: now }
          : p
      )
    );
    setSaving(false);
    closeEdit();
    window.dispatchEvent(new CustomEvent("sanu-products-updated"));
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const comingSoon = products.filter((p) => isComingSoon(p));
  const outOfStock = products.filter((p) => !isComingSoon(p) && p.stock === 0);
  const lowStock = products.filter((p) => !isComingSoon(p) && p.stock > 0 && p.stock < 5);
  const inStock = products.filter((p) => !isComingSoon(p) && p.stock >= 5);

  const collections: Array<{ key: string; label: string; icon: React.ReactNode }> =
    (dbCollections ?? []).map((c) => ({
      key: c.slug,
      label: c.label,
      icon: renderColIcon(c.icon),
    }));

  const renderProductRow = (product: Product, isChild = false) => (
    <TableRow key={product.id} className={isChild ? "bg-muted/20" : ""}>
      <TableCell>
        <div className="flex items-center gap-3">
          {isChild && <span className="text-muted-foreground ml-4">↳</span>}
            <OptimizedImage
              src={product.image_url}
              alt={product.name}
              className="h-10 w-10 rounded-md object-cover"
              loading="lazy"
              width={80}
              height={80}
              sizes="40px"
            />
          <div>
            <span className="font-medium">{product.name}</span>
            {product.color && (
              <span className="ml-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
                <span
                  className="inline-block h-3 w-3 rounded-full border border-border"
                  style={{ backgroundColor: getColorHex(product.color) }}
                />
              </span>
            )}
          </div>
        </div>
      </TableCell>
      <TableCell>
        {product.discount_percent ? (
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground line-through">{product.price} kr</span>
            <span>{getProductPrice(product)} kr</span>
          </div>
        ) : (
          <span>{product.price} kr</span>
        )}
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <span className="font-bold">{product.stock} {t("admin.inventory.pieces")}</span>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openEdit(product)}>
            {t("admin.inventory.edit")}
          </Button>
        </div>
      </TableCell>
      <TableCell>
        {isComingSoon(product) ? (
          <Badge variant="outline" className="border-orange-300 text-orange-600 dark:border-orange-700 dark:text-orange-400">{t("admin.inventory.comingSoon")}</Badge>
        ) : product.stock === 0 ? (
          <Badge variant="outline" className="border-orange-300 text-orange-600 dark:border-orange-700 dark:text-orange-400">{t("admin.inventory.outOfStock")}</Badge>
        ) : product.stock < 5 ? (
          <Badge className="border-2 border-orange-400 bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400">{t("admin.inventory.lowStockBadge")}</Badge>
        ) : (
          <Badge variant="default">{t("admin.inventory.inStock")}</Badge>
        )}
      </TableCell>
      <TableCell>
        <span className="text-xs text-muted-foreground">
          {formatNorwegianDate(product.stock_updated_at)}
        </span>
      </TableCell>
      <TableCell>
        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7"
          title={t("admin.inventory.showLog")}
          onClick={() => setLogProductId(product.id)}
        >
          <History className="h-4 w-4" />
        </Button>
      </TableCell>
    </TableRow>
  );

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 pt-6">
            <PackageX className="h-8 w-8 text-destructive" />
            <div>
              <p className="text-2xl font-black">{outOfStock.length}</p>
              <p className="text-sm text-muted-foreground">{t("admin.inventory.outOfStock")}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 pt-6">
            <Package className="h-8 w-8 text-orange-500" />
            <div>
              <p className="text-2xl font-black">{comingSoon.length}</p>
              <p className="text-sm text-muted-foreground">{t("admin.inventory.comingSoon")}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 pt-6">
            <AlertTriangle className="h-8 w-8 text-orange-500" />
            <div>
              <p className="text-2xl font-black">{lowStock.length}</p>
              <p className="text-sm text-muted-foreground">{t("admin.inventory.lowStock")}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 pt-6">
            <PackageCheck className="h-8 w-8 text-primary" />
            <div>
              <p className="text-2xl font-black">{inStock.length}</p>
              <p className="text-sm text-muted-foreground">{t("admin.inventory.inStock")}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Full table */}
      <Card>
        <CardHeader>
          <CardTitle>{t("admin.inventory.stockStatus")} ({t("admin.inventory.productCount", { count: products.length })})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("admin.packingSlip.product")}</TableHead>
                <TableHead>{t("admin.packingSlip.price")}</TableHead>
                <TableHead>{t("admin.inventory.stock")}</TableHead>
                <TableHead>{t("admin.orders.status")}</TableHead>
                <TableHead>{t("admin.inventory.lastUpdated")}</TableHead>
                <TableHead className="w-10">{t("admin.inventory.log")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {collections.map((col) => {
                const colProducts = products.filter((p) => p.collection === col.key);
                if (colProducts.length === 0) return null;

                const familyMap = new Map<string, Product[]>();
                const ungrouped: Product[] = [];
                for (const p of colProducts) {
                  if (p.product_family) {
                    if (!familyMap.has(p.product_family)) familyMap.set(p.product_family, []);
                    familyMap.get(p.product_family)!.push(p);
                  } else {
                    ungrouped.push(p);
                  }
                }

                return (
                  <React.Fragment key={col.key}>
                    <TableRow className="bg-muted/50 border-t-2 border-border">
                      <TableCell colSpan={6} className="py-2 pl-4">
                        <span className="font-semibold text-sm inline-flex items-center gap-1.5">{col.icon} {col.label}</span>
                        <span className="ml-2 text-xs text-muted-foreground">
                          ({colProducts.length})
                        </span>
                      </TableCell>
                    </TableRow>

                    {Array.from(familyMap.entries()).map(([family, members]) => (
                      <React.Fragment key={family}>
                        <TableRow className="bg-muted/25">
                          <TableCell colSpan={6} className="py-1.5 pl-10">
                            <span className="font-medium text-sm inline-flex items-center gap-1"><Tag className="h-3.5 w-3.5" aria-hidden="true" /> {family}</span>
                            <span className="ml-2 text-xs text-muted-foreground">
                              ({t("admin.inventory.variantCount", { count: members.length })})
                            </span>
                          </TableCell>
                        </TableRow>
                        {members.map((p) => renderProductRow(p, true))}
                      </React.Fragment>
                    ))}
                    {ungrouped.map((p) => renderProductRow(p, false))}
                  </React.Fragment>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Edit stock dialog */}
      <Dialog open={!!editingProduct} onOpenChange={(open) => !open && closeEdit()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("admin.inventory.updateStock")}</DialogTitle>
          </DialogHeader>
          {editingProduct && (
            <div className="space-y-4">
                 <div className="flex items-center gap-3">
                   <OptimizedImage
                     src={editingProduct.image_url}
                     alt={editingProduct.name}
                     className="h-12 w-12 rounded-md object-cover"
                     loading="lazy"
                     width={96}
                     height={96}
                     sizes="48px"
                   />
                   <div>
                  <p className="font-medium">{editingProduct.name}</p>
                  <p className="text-sm text-muted-foreground">{t("admin.inventory.currentStock", { count: editingProduct.stock })}</p>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">{t("admin.inventory.newQuantity")}</label>
                <Input
                  type="number"
                  min="0"
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveStock();
                    if (e.key === "Escape") closeEdit();
                  }}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">{t("admin.inventory.reason")} *</label>
                <Select value={changeReason} onValueChange={setChangeReason}>
                  <SelectTrigger>
                    <SelectValue placeholder={t("admin.inventory.selectReasonPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {CHANGE_REASONS.map((r) => (
                      <SelectItem key={r} value={r}>{t(`admin.inventory.reasons.${r}`)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {editValue && changeReason && parseInt(editValue) !== editingProduct.stock && (
                <p className="text-sm text-muted-foreground">
                  {t("admin.stockLog.change")}: {parseInt(editValue) - editingProduct.stock > 0 ? "+" : ""}{parseInt(editValue) - editingProduct.stock} {t("admin.inventory.pieces")} ({t(`admin.inventory.reasons.${changeReason}`, changeReason)})
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={closeEdit}>{t("admin.common.cancel")}</Button>
            <Button onClick={saveStock} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              {t("admin.inventory.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Stock movement log dialog */}
      <StockMovementLog
        productId={logProductId}
        productName={products.find(p => p.id === logProductId)?.name || ""}
        onClose={() => setLogProductId(null)}
      />
    </div>
  );
};

export default AdminInventory;
