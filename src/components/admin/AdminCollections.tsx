import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import * as LucideIcons from "lucide-react";
import { Package, Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

interface Collection {
  id: string;
  slug: string;
  label: string;
  label_en: string;
  icon: string;
  sort_order: number;
  is_protected: boolean;
}

const renderIcon = (name?: string, className = "inline h-4 w-4") => {
  const Icon =
    (name && (LucideIcons as unknown as Record<string, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>>)[name]) || Package;
  return <Icon className={className} aria-hidden />;
};

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const emptyForm = { slug: "", label: "", label_en: "", icon: "Package", sort_order: 100 };

const AdminCollections = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [items, setItems] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Collection | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("collections")
      .select("*")
      .order("sort_order", { ascending: true });
    if (error) toast.error(t("admin.collections.loadFailed"));
    else setItems((data || []) as Collection[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (c: Collection) => {
    setEditing(c);
    setForm({ slug: c.slug, label: c.label, label_en: c.label_en, icon: c.icon, sort_order: c.sort_order });
    setOpen(true);
  };

  const save = async () => {
    if (!form.label.trim()) {
      toast.error(t("admin.collections.nameRequired"));
      return;
    }
    const slug = slugify(form.slug || form.label);
    if (!slug) {
      toast.error(t("admin.collections.invalidSlug"));
      return;
    }
    setSaving(true);
    if (editing) {
      const payload: Partial<Collection> = {
        label: form.label,
        label_en: form.label_en,
        icon: form.icon || "Package",
        sort_order: Number(form.sort_order) || 100,
      };
      payload.slug = slug;
      const { error } = await supabase.from("collections").update(payload).eq("id", editing.id);
      if (error) toast.error(error.message);
      else toast.success(t("admin.collections.updated"));
    } else {
      const { error } = await supabase.from("collections").insert({
        slug,
        label: form.label,
        label_en: form.label_en,
        icon: form.icon || "Package",
        sort_order: Number(form.sort_order) || 100,
        is_protected: false,
      });
      if (error) toast.error(error.message);
      else toast.success(t("admin.collections.created"));
    }
    setSaving(false);
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["collections"] });
    load();
  };

  const remove = async (c: Collection) => {
    if (!confirm(t("admin.collections.deleteConfirm", { label: c.label }))) return;
    const { error } = await supabase.from("collections").delete().eq("id", c.id);
    if (error) toast.error(error.message);
    else {
      toast.success(t("admin.collections.deleted"));
      qc.invalidateQueries({ queryKey: ["collections"] });
      load();
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{t("admin.collections.title")}</CardTitle>
        <Button onClick={openNew} size="sm">
          <Plus className="h-4 w-4 mr-1" /> {t("admin.collections.newCollection")}
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("admin.collections.icon")}</TableHead>
                <TableHead>{t("admin.collections.nameNo")}</TableHead>
                <TableHead>{t("admin.collections.nameEn")}</TableHead>
                <TableHead>{t("admin.collections.slug")}</TableHead>
                <TableHead>{t("admin.collections.sortOrder")}</TableHead>
                <TableHead></TableHead>
                <TableHead className="text-right">{t("admin.collections.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>{renderIcon(c.icon)}</TableCell>
                  <TableCell className="font-medium">{c.label}</TableCell>
                  <TableCell>{c.label_en || "—"}</TableCell>
                  <TableCell><code className="text-xs">{c.slug}</code></TableCell>
                  <TableCell>{c.sort_order}</TableCell>
                  <TableCell></TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => openEdit(c)}>
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => remove(c)}
                        title={t("admin.collections.tooltipDelete")}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? t("admin.collections.edit") : t("admin.collections.newCollection")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div>
              <Label>{t("admin.collections.fieldNameNo")}</Label>
              <Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
            </div>
            <div>
              <Label>{t("admin.collections.fieldNameEn")}</Label>
              <Input value={form.label_en} onChange={(e) => setForm({ ...form, label_en: e.target.value })} />
            </div>
            <div>
              <Label>{t("admin.collections.slug")}</Label>
              <Input
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder={t("admin.collections.slugAutoPlaceholder")}
              />
            </div>
            <div>
              <Label>{t("admin.collections.iconHelp")}</Label>
              <div className="flex gap-2 items-center">
                <Input value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} />
                <span className="rounded-md border border-border p-2">{renderIcon(form.icon, "h-5 w-5")}</span>
              </div>
            </div>
            <div>
              <Label>{t("admin.collections.sortLabel")}</Label>
              <Input
                type="number"
                value={form.sort_order}
                onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{t("admin.collections.cancel")}</Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {t("admin.collections.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default AdminCollections;
