import React, { useState, useEffect } from "react";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import * as LucideIcons from "lucide-react";
import { Plus, Pencil, Trash2, Loader2, ImageIcon, Copy, Package, Tag } from "lucide-react";
import { toast } from "sonner";
import { getColorHex } from "@/lib/colors";
import { getProductPrice } from "@/lib/pricing";
import { PRODUCT_PUBLIC_STATUS, type ProductPublicStatus, getProductPublicStatus } from "@/lib/productStatus";
import OptimizedImage from "@/components/ui/OptimizedImage";
import { useTranslation } from "react-i18next";
import { useCollections } from "@/hooks/useCollections";

const renderColIcon = (name?: string, className = "inline h-4 w-4") => {
  const Icon =
    (name && (LucideIcons as unknown as Record<string, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>>)[name]) || Package;
  return <Icon className={className} aria-hidden />;
};

interface Product {
  id: string;
  name: string;
  name_en: string;
  description: string;
  description_en: string;
  tagline: string;
  tagline_en: string;
  long_description: string;
  long_description_en: string;
  price: number;
  discount_percent: number;
  stock: number;
  public_status: ProductPublicStatus;
  image_url: string;
  is_bestseller: boolean;
  published: boolean;
  collection: string;
  color: string;
  color_en: string;
  product_family: string;
  created_at: string;
  stock_updated_at: string | null;
  dimensions: string;
  dimensions_en: string;
  care_instructions: string[];
  care_instructions_en: string[];
}

interface ProductForm {
  name: string;
  name_en: string;
  description: string;
  description_en: string;
  tagline: string;
  tagline_en: string;
  long_description: string;
  long_description_en: string;
  price: string;
  discount_percent: string;
  stock: string;
  public_status: ProductPublicStatus;
  is_bestseller: boolean;
  published: boolean;
  collection: string;
  color: string;
  color_en: string;
  product_family: string;
  dimensions: string;
  dimensions_en: string;
  care_instructions: string;
  care_instructions_en: string;
}

const emptyForm: ProductForm = {
  name: "",
  name_en: "",
  description: "",
  description_en: "",
  tagline: "",
  tagline_en: "",
  long_description: "",
  long_description_en: "",
  price: "",
  discount_percent: "",
  stock: "0",
  public_status: "available",
  is_bestseller: false,
  published: true,
  collection: "safari",
  color: "",
  color_en: "",
  product_family: "",
  dimensions: "",
  dimensions_en: "",
  care_instructions: "",
  care_instructions_en: "",
};

const copyFamilySharedFields = (form: ProductForm, product: Product): ProductForm => ({
  ...form,
  name: product.name,
  name_en: product.name_en ?? "",
  description: product.description,
  description_en: product.description_en ?? "",
  tagline: product.tagline ?? "",
  tagline_en: product.tagline_en ?? "",
  long_description: product.long_description,
  long_description_en: product.long_description_en ?? "",
  price: String(product.price),
  discount_percent: product.discount_percent ? String(product.discount_percent) : "",
  stock: String(product.stock),
  public_status: getProductPublicStatus(product),
  is_bestseller: product.is_bestseller,
  published: product.published,
  collection: product.collection,
  product_family: product.product_family,
  dimensions: product.dimensions ?? "",
  dimensions_en: product.dimensions_en ?? "",
  care_instructions: (product.care_instructions ?? []).join("\n"),
  care_instructions_en: (product.care_instructions_en ?? []).join("\n"),
});
const AdminProductManager = () => {
  const { t } = useTranslation();
  const { data: dbCollections } = useCollections();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [newFamilyMode, setNewFamilyMode] = useState(false);

  // Derive unique product families from loaded products
  const existingFamilies = Array.from(
    new Set(products.map((p) => p.product_family).filter(Boolean))
  ).sort();
  const getFamilyTemplate = (family: string, excludeId?: string | null) => {
    const trimmedFamily = family.trim();
    if (!trimmedFamily) return null;
    return (
      products.find((p) => p.product_family === trimmedFamily && p.id !== excludeId) ??
      products.find((p) => p.product_family === trimmedFamily) ??
      null
    );
  };

  const applyFamilySelection = (family: string) => {
    const template = getFamilyTemplate(family, editingId);
    setForm((current) => {
      const next = { ...current, product_family: family };
      return template ? copyFamilySharedFields(next, template) : next;
    });
  };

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
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(t("admin.product.loadFailed"));
    } else {
      setProducts((data as unknown as Product[]) || []);
    }
    setLoading(false);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setImageFile(null);
    setImagePreview(null);
    setNewFamilyMode(existingFamilies.length === 0);
    setDialogOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      name_en: product.name_en ?? "",
      description: product.description,
      description_en: product.description_en ?? "",
      tagline: product.tagline ?? "",
      tagline_en: product.tagline_en ?? "",
      long_description: product.long_description,
      long_description_en: product.long_description_en ?? "",
      price: String(product.price),
      discount_percent: product.discount_percent ? String(product.discount_percent) : "",
      stock: String(product.stock),
      is_bestseller: product.is_bestseller,
      published: product.published,
      collection: product.collection,
      color: product.color,
      color_en: product.color_en ?? "",
      product_family: product.product_family,
      dimensions: product.dimensions ?? "",
      dimensions_en: product.dimensions_en ?? "",
      care_instructions: (product.care_instructions ?? []).join("\n"),
      care_instructions_en: (product.care_instructions_en ?? []).join("\n"),
      public_status: getProductPublicStatus(product),
    });
    setImageFile(null);
    setImagePreview(product.image_url);
    setDialogOpen(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const uploadImage = async (file: File): Promise<string> => {
    const ext = file.name.split(".").pop();
    const fileName = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage
      .from("product-images")
      .upload(fileName, file);

    if (error) throw error;

    const { data } = supabase.storage
      .from("product-images")
      .getPublicUrl(fileName);

    return data.publicUrl;
  };

  const handleSave = async () => {
    const family = form.product_family.trim();
    const familyTemplate = !editingId ? getFamilyTemplate(family) : null;
    const saveForm = familyTemplate ? copyFamilySharedFields({ ...form, product_family: family }, familyTemplate) : { ...form, product_family: family };

    if (!saveForm.name || !saveForm.price) {
      toast.error(t("admin.product.namePriceRequired"));
      return;
    }

    const parsedPrice = parseInt(saveForm.price);
    const parsedDiscount = saveForm.discount_percent.trim() === "" ? 0 : parseInt(saveForm.discount_percent);
    const parsedStock = parseInt(saveForm.stock);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      toast.error(t("admin.product.namePriceRequired"));
      return;
    }
    if (isNaN(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 100) {
      toast.error(t("admin.product.invalidDiscount", "Discount must be between 0 and 100."));
      return;
    }
    if (isNaN(parsedStock) || parsedStock < 0) {
      toast.error(t("admin.inventory.invalidQuantity"));
      return;
    }

    setSaving(true);
    try {
      let imageUrl: string | undefined;
      const existingProduct = editingId ? products.find((p) => p.id === editingId) : null;
      const stockChanged = !!existingProduct && parsedStock !== existingProduct.stock;

      if (imageFile) {
        imageUrl = await uploadImage(imageFile);
      }

      const sharedProductData = {
        name: saveForm.name,
        name_en: saveForm.name_en,
        description: saveForm.description,
        description_en: saveForm.description_en,
        tagline: saveForm.tagline,
        tagline_en: saveForm.tagline_en,
        long_description: saveForm.long_description,
        long_description_en: saveForm.long_description_en,
        price: parsedPrice,
        discount_percent: parsedDiscount,
        stock: parsedStock,
        public_status: saveForm.public_status,
        ...((stockChanged || !editingId) && { stock_updated_at: new Date().toISOString() }),
        is_bestseller: saveForm.is_bestseller,
        published: saveForm.published,
        collection: saveForm.collection,
        product_family: saveForm.product_family,
        dimensions: saveForm.dimensions,
        dimensions_en: saveForm.dimensions_en,
        care_instructions: saveForm.care_instructions
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        care_instructions_en: saveForm.care_instructions_en
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
      };

      const productData = {
        ...sharedProductData,
        color: saveForm.color,
        color_en: saveForm.color_en,
        ...(imageUrl && { image_url: imageUrl }),
      };

      if (editingId) {
        const { error } = await supabase
          .from("products")
          .update(productData)
          .eq("id", editingId);
        if (error) throw error;

        if (family) {
          const { error: familySyncError } = await supabase
            .from("products")
            .update(sharedProductData)
            .eq("product_family", family);

          if (familySyncError) throw familySyncError;
        }

        if (stockChanged && existingProduct) {
          const {
            data: { user },
          } = await supabase.auth.getUser();

          const { error: logError } = await supabase.from("stock_movements").insert({
            product_id: editingId,
            old_stock: existingProduct.stock,
            new_stock: parsedStock,
            change_reason: t("admin.inventory.reasons.correction", "Correction"),
            changed_by: user?.id || null,
            source: "product_manager",
          });

          if (logError) {
            console.error("Could not log product manager stock movement:", logError);
          }
        }

        toast.success(t("admin.product.updated"));
      } else {
        if (!imageUrl) {
          toast.error(t("admin.product.imageRequired"));
          setSaving(false);
          return;
        }
        const { error } = await supabase
          .from("products")
          .insert({ ...productData, image_url: imageUrl });
        if (error) throw error;
        toast.success(t("admin.product.created"));
      }

      setDialogOpen(false);
      fetchProducts();
      window.dispatchEvent(new CustomEvent("sanu-products-updated"));
    } catch (err) {
      console.error(err);
      toast.error(t("admin.product.genericError"));
    }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) {
      console.error("Delete product failed", error);
      toast.error(error.message || t("admin.product.deleteFailed"));
    } else {
      toast.success(t("admin.product.deleted"));
      setDeleteConfirm(null);
      fetchProducts();
      window.dispatchEvent(new CustomEvent("sanu-products-updated"));
    }
  };

  const togglePublished = async (product: Product, nextPublished: boolean) => {
    // Optimistic update
    setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, published: nextPublished } : p)));
    const { error } = await supabase
      .from("products")
      .update({ published: nextPublished })
      .eq("id", product.id);
    if (error) {
      // revert
      setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, published: product.published } : p)));
      toast.error(t("admin.product.genericError"));
    } else {
      toast.success(
        nextPublished ? t("admin.product.published") : t("admin.product.hidden")
      );
      window.dispatchEvent(new CustomEvent("sanu-products-updated"));
    }
  };

  const handleDuplicate = (product: Product) => {
    setEditingId(null);
    setForm({
      name: product.name,
      name_en: product.name_en ?? "",
      description: product.description,
      description_en: product.description_en ?? "",
      tagline: product.tagline ?? "",
      tagline_en: product.tagline_en ?? "",
      long_description: product.long_description,
      long_description_en: product.long_description_en ?? "",
      price: String(product.price),
      discount_percent: product.discount_percent ? String(product.discount_percent) : "",
      stock: String(product.stock),
      public_status: getProductPublicStatus(product),
      is_bestseller: product.is_bestseller,
      published: false,
      collection: product.collection,
      color: "",
      color_en: "",
      product_family: product.product_family,
      dimensions: product.dimensions ?? "",
      dimensions_en: product.dimensions_en ?? "",
      care_instructions: (product.care_instructions ?? []).join("\n"),
      care_instructions_en: (product.care_instructions_en ?? []).join("\n"),
    });
    setImageFile(null);
    setImagePreview(product.image_url);
    setDialogOpen(true);
    toast.info(t("admin.product.duplicated"));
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
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{t("admin.tabs.products")} ({products.length})</CardTitle>
          <Button onClick={openCreate} size="sm">
            <Plus className="mr-1 h-4 w-4" /> {t("admin.product.newProduct")}
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("admin.product.image")}</TableHead>
                <TableHead>{t("admin.product.name")}</TableHead>
                <TableHead>{t("admin.product.collection")}</TableHead>
                <TableHead>{t("admin.packingSlip.price")}</TableHead>
                <TableHead>{t("admin.orders.status")}</TableHead>
                <TableHead>{t("admin.orders.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(() => {
                const renderProductRow = (product: Product, isChild = false) => (
                  <TableRow key={product.id} className={isChild ? "bg-muted/20" : ""}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {isChild && <span className="text-muted-foreground ml-4">↳</span>}
                        <OptimizedImage
                          src={product.image_url}
                          alt={product.name}
                          className="h-12 w-12 rounded-md object-cover"
                          loading="lazy"
                          width={96}
                          height={96}
                          sizes="48px"
                        />
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">
                      {product.name}
                      {product.color && (
                        <span className="ml-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <span
                            className="inline-block h-3 w-3 rounded-full border border-border"
                            style={{ backgroundColor: getColorHex(product.color) }}
                          />
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const c = (dbCollections ?? []).find((x) => x.slug === product.collection);
                        return (
                          <Badge variant="outline" className="text-xs inline-flex items-center gap-1">
                            {renderColIcon(c?.icon, "inline h-3 w-3")}
                            {c?.label ?? product.collection}
                          </Badge>
                        );
                      })()}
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
                        <Switch
                          checked={product.published}
                          onCheckedChange={(v) => togglePublished(product, v)}
                          aria-label={product.published ? t("admin.product.published") : t("admin.product.hidden")}
                        />
                        <Badge variant={product.published ? "default" : "secondary"} className="text-xs">
                          {product.published ? t("admin.product.published") : t("admin.product.hidden")}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => openEdit(product)} title={t("admin.product.edit")}>
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleDuplicate(product)} title={t("admin.product.duplicate")}>
                          <Copy className="h-3 w-3" />
                        </Button>
                        {deleteConfirm === product.id ? (
                          <div className="flex gap-1">
                            <Button size="sm" variant="destructive" onClick={() => handleDelete(product.id)}>
                              {t("admin.product.confirm")}
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setDeleteConfirm(null)}>
                              {t("admin.common.cancel")}
                            </Button>
                          </div>
                        ) : (
                          <Button size="sm" variant="outline" onClick={() => setDeleteConfirm(product.id)}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );

                // Hierarchy: Collection → Product Family
                const collections: Array<{ key: string; label: string; icon: React.ReactNode }> =
                  (dbCollections ?? []).map((c) => ({
                    key: c.slug,
                    label: c.label,
                    icon: renderColIcon(c.icon),
                  }));

                return collections.map((col) => {
                  const colProducts = products.filter((p) => p.collection === col.key);
                  if (colProducts.length === 0) return null;

                  // Group by family within collection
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
                });
              })()}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? t("admin.product.editProduct") : t("admin.product.newProduct")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div>
              <Label>{t("admin.product.image")}</Label>
              <div className="mt-2 flex items-center gap-4">
                {imagePreview ? (
                  <OptimizedImage
                    src={imagePreview}
                    alt="Preview"
                    className="h-24 w-24 rounded-lg object-cover"
                    loading="lazy"
                    width={192}
                    height={192}
                    sizes="96px"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-lg bg-muted">
                    <ImageIcon className="h-8 w-8 text-muted-foreground" />
                  </div>
                )}
                <Input type="file" accept="image/*" onChange={handleImageChange} />
              </div>
            </div>
            <div>
              <Label>{t("admin.product.family")}</Label>
              {newFamilyMode || existingFamilies.length === 0 ? (
                <div className="flex gap-2">
                  <Input
                    value={form.product_family}
                    onChange={(e) => setForm({ ...form, product_family: e.target.value })}
                    placeholder={t("admin.product.familyPlaceholder")}
                  />
                  {existingFamilies.length > 0 && (
                    <Button type="button" variant="outline" size="sm" onClick={() => setNewFamilyMode(false)}>
                      {t("admin.product.chooseExisting")}
                    </Button>
                  )}
                </div>
              ) : (
                <div className="flex gap-2">
                  <Select
                    value={form.product_family}
                    onValueChange={applyFamilySelection}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("admin.product.chooseFamily")} />
                    </SelectTrigger>
                    <SelectContent>
                      {existingFamilies.map((f) => (
                        <SelectItem key={f} value={f}>{f}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" size="sm" onClick={() => {
                    setNewFamilyMode(true);
                    setForm({ ...form, product_family: "" });
                  }}>
                    {t("admin.product.newFamily")}
                  </Button>
                </div>
              )}
              <p className="mt-1 text-xs text-muted-foreground">
                {t("admin.product.familyHelp")}
              </p>
            </div>
            <div className="rounded-md border border-border p-3 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">🇳🇴 Norsk</p>
              <div>
                <Label>{t("admin.product.name")} (NO)</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={t("admin.product.namePlaceholder")}
                />
              </div>
              <div>
                <Label>Tagline / undertekst (NO)</Label>
                <Input
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  placeholder="Møt Lilly 🐘"
                />
                <p className="mt-1 text-xs text-muted-foreground">Vises på produktkort og øverst i produktmodalen.</p>
              </div>
              <div>
                <Label>{t("admin.product.shortDescription")} (NO)</Label>
                <Input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder={t("admin.product.shortDescriptionPlaceholder")}
                />
              </div>
              <div>
                <Label>{t("admin.product.longDescription")} (NO)</Label>
                <Textarea
                  value={form.long_description}
                  onChange={(e) => setForm({ ...form, long_description: e.target.value })}
                  placeholder={t("admin.product.longDescriptionPlaceholder")}
                  rows={4}
                />
              </div>
              <div>
                <Label>Mål (NO)</Label>
                <Input
                  value={form.dimensions}
                  onChange={(e) => setForm({ ...form, dimensions: e.target.value })}
                  placeholder="15 × 20 × 9 cm"
                />
              </div>
              <div>
                <Label>Pleie (én per linje, NO)</Label>
                <Textarea
                  value={form.care_instructions}
                  onChange={(e) => setForm({ ...form, care_instructions: e.target.value })}
                  placeholder={"Vask på 30°C\nSkal ikke tørketrommles"}
                  rows={4}
                />
              </div>
            </div>

            <div className="rounded-md border border-border p-3 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">🇬🇧 English (optional — falls back to Norwegian)</p>
              <div>
                <Label>Name (EN)</Label>
                <Input
                  value={form.name_en}
                  onChange={(e) => setForm({ ...form, name_en: e.target.value })}
                  placeholder="Lilly the Elephant"
                />
              </div>
              <div>
                <Label>Tagline (EN)</Label>
                <Input
                  value={form.tagline_en}
                  onChange={(e) => setForm({ ...form, tagline_en: e.target.value })}
                  placeholder="Meet Elephant Lilly 🐘"
                />
              </div>
              <div>
                <Label>Short description (EN)</Label>
                <Input
                  value={form.description_en}
                  onChange={(e) => setForm({ ...form, description_en: e.target.value })}
                  placeholder="A little elephant with a big heart"
                />
              </div>
              <div>
                <Label>Long description (EN)</Label>
                <Textarea
                  value={form.long_description_en}
                  onChange={(e) => setForm({ ...form, long_description_en: e.target.value })}
                  placeholder="Handcrafted in Nepal from 100% cotton…"
                  rows={4}
                />
              </div>
              <div>
                <Label>Dimensions (EN)</Label>
                <Input
                  value={form.dimensions_en}
                  onChange={(e) => setForm({ ...form, dimensions_en: e.target.value })}
                  placeholder="15 × 20 × 9 cm"
                />
              </div>
              <div>
                <Label>Care instructions (one per line, EN)</Label>
                <Textarea
                  value={form.care_instructions_en}
                  onChange={(e) => setForm({ ...form, care_instructions_en: e.target.value })}
                  placeholder={"Wash at 30°C\nDo not tumble dry\nAir dry is best"}
                  rows={4}
                />
              </div>
            </div>
            <div>
              <Label>{t("admin.product.priceKr")}</Label>
              <Input
                type="number"
                min="3"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </div>
            <div>
              <Label>{t("admin.product.discountPercent", "Discount (%)")}</Label>
              <Input
                type="number"
                min="0"
                max="100"
                placeholder="0"
                value={form.discount_percent}
                onChange={(e) => setForm({ ...form, discount_percent: e.target.value })}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {t("admin.product.discountHelp", "Leave empty or 0 for normal price. Example: 20 shows the original price cut and charges 20% less.")}
              </p>
            </div>
            <div>
              <Label>{t("admin.product.collection")}</Label>
              <Select
                value={form.collection}
                onValueChange={(v) => setForm({ ...form, collection: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(dbCollections ?? []).map((c) => (
                    <SelectItem key={c.slug} value={c.slug}>
                      <span className="inline-flex items-center gap-1.5">
                        {renderColIcon(c.icon, "h-3.5 w-3.5")} {c.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>{t("admin.product.color")} (NO)</Label>
                <Input
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  placeholder={t("admin.product.colorPlaceholder")}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("admin.product.colorHelp")}
                </p>
              </div>
              <div>
                <Label>{t("admin.product.color")} (EN)</Label>
                <Input
                  value={form.color_en}
                  onChange={(e) => setForm({ ...form, color_en: e.target.value })}
                  placeholder={t("admin.product.colorEnPlaceholder")}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("admin.product.colorEnHelp")}
                </p>
              </div>
            </div>
            <div>
              <Label>{t("admin.product.publicStatus")}</Label>
              <Select value={form.public_status} onValueChange={(v) => setForm({ ...form, public_status: v as ProductPublicStatus })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRODUCT_PUBLIC_STATUS.map((status) => (
                    <SelectItem key={status} value={status}>
                      {t(`admin.product.publicStatuses.${status}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">{t("admin.product.publicStatusHelp")}</p>
            </div>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Switch
                  checked={form.is_bestseller}
                  onCheckedChange={(v) => setForm({ ...form, is_bestseller: v })}
                />
                <Label>Bestseller</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={form.published}
                  onCheckedChange={(v) => setForm({ ...form, published: v })}
                />
                <Label>{t("admin.product.published")}</Label>
              </div>
            </div>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingId ? t("admin.product.saveChanges") : t("admin.product.createProduct")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default AdminProductManager;
