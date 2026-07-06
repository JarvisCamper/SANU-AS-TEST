import { useCallback, useEffect, useState } from "react";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Plus, Trash2, Upload, ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

interface PageSection {
  id: string;
  key: string;
  title_no: string;
  title_en: string;
  sort: number;
}

interface PageSectionItem {
  id: string;
  section_id: string;
  image_url: string;
  link_url: string | null;
  alt: string;
  sort: number;
}

const AdminPageSections = () => {
  const { t } = useTranslation();
  const [sections, setSections] = useState<PageSection[]>([]);
  const [items, setItems] = useState<PageSectionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const [{ data: secs }, { data: its }] = await Promise.all([
      supabase.from("page_sections").select("*").order("sort"),
      supabase.from("page_section_items").select("*").order("sort"),
    ]);
    setSections((secs ?? []) as PageSection[]);
    setItems((its ?? []) as PageSectionItem[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const addSection = async () => {
    const key = `section_${Date.now()}`;
    const { data, error } = await supabase
      .from("page_sections")
      .insert({ key, title_no: "Ny seksjon", title_en: "New section", sort: sections.length })
      .select()
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setSections((s) => [...s, data as PageSection]);
  };

  const updateSection = (id: string, patch: Partial<PageSection>) => {
    setSections((s) => s.map((sec) => (sec.id === id ? { ...sec, ...patch } : sec)));
  };

  const saveSection = async (section: PageSection) => {
    setSavingId(section.id);
    const { error } = await supabase
      .from("page_sections")
      .update({ title_no: section.title_no, title_en: section.title_en, sort: section.sort })
      .eq("id", section.id);
    setSavingId(null);
    if (error) toast.error(error.message);
    else toast.success(t("admin.pageSections.saved", { defaultValue: "Saved" }));
  };

  const deleteSection = async (id: string) => {
    if (!confirm(t("admin.pageSections.confirmDeleteSection", { defaultValue: "Delete this section and all its logos?" }))) return;
    const { error } = await supabase.from("page_sections").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSections((s) => s.filter((x) => x.id !== id));
    setItems((it) => it.filter((x) => x.section_id !== id));
  };

  const addItem = async (sectionId: string) => {
    const count = items.filter((it) => it.section_id === sectionId).length;
    const { data, error } = await supabase
      .from("page_section_items")
      .insert({ section_id: sectionId, image_url: "", link_url: null, alt: "", sort: count })
      .select()
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setItems((it) => [...it, data as PageSectionItem]);
  };

  const updateItem = (id: string, patch: Partial<PageSectionItem>) => {
    setItems((it) => it.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  };

  const saveItem = async (item: PageSectionItem) => {
    setSavingId(item.id);
    const { error } = await supabase
      .from("page_section_items")
      .update({
        image_url: item.image_url,
        link_url: item.link_url || null,
        alt: item.alt,
        sort: item.sort,
      })
      .eq("id", item.id);
    setSavingId(null);
    if (error) toast.error(error.message);
    else toast.success(t("admin.pageSections.saved", { defaultValue: "Saved" }));
  };

  const deleteItem = async (id: string) => {
    const { error } = await supabase.from("page_section_items").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setItems((it) => it.filter((x) => x.id !== id));
  };

  const uploadImage = async (itemId: string, file: File) => {
    setUploadingId(itemId);
    try {
      const ext = file.name.split(".").pop();
      const fileName = `page-sections/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("product-images").upload(fileName, file);
      if (error) throw error;
      const { data } = supabase.storage.from("product-images").getPublicUrl(fileName);
      const url = data.publicUrl;
      const { error: upErr } = await supabase
        .from("page_section_items")
        .update({ image_url: url })
        .eq("id", itemId);
      if (upErr) throw upErr;
      updateItem(itemId, { image_url: url });
      toast.success(t("admin.pageSections.uploaded", { defaultValue: "Image uploaded" }));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploadingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black">{t("admin.pageSections.title", { defaultValue: "Page settings" })}</h2>
          <p className="text-sm text-muted-foreground">
            {t("admin.pageSections.description", {
              defaultValue: "Manage the logo groups shown at the bottom of the home page.",
            })}
          </p>
        </div>
        <Button onClick={addSection} className="gap-2">
          <Plus className="h-4 w-4" /> {t("admin.pageSections.addGroup", { defaultValue: "Add group" })}
        </Button>
      </div>

      {sections.map((section) => {
        const sectionItems = items
          .filter((it) => it.section_id === section.id)
          .sort((a, b) => a.sort - b.sort);
        const isFindUsSection = section.key === "find_us";
        return (
          <Card key={section.id}>
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <CardTitle className="text-base">
                {section.title_no || section.title_en || section.key}
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => deleteSection(section.id)}
                className="text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {t("admin.pageSections.deleteGroup", { defaultValue: "Delete group" })}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t("admin.pageSections.titleNo", { defaultValue: "Title (Norwegian)" })}</Label>
                  <Input
                    value={section.title_no}
                    onChange={(e) => updateSection(section.id, { title_no: e.target.value })}
                    onBlur={() => saveSection(section)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("admin.pageSections.titleEn", { defaultValue: "Title (English)" })}</Label>
                  <Input
                    value={section.title_en}
                    onChange={(e) => updateSection(section.id, { title_en: e.target.value })}
                    onBlur={() => saveSection(section)}
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>
                    {t("admin.pageSections.containers", { defaultValue: "Containers" })} ({sectionItems.length})
                  </Label>
                  <Button size="sm" variant="outline" onClick={() => addItem(section.id)} className="gap-2">
                    <Plus className="h-4 w-4" />
                    {t("admin.pageSections.addContainer", { defaultValue: isFindUsSection ? "Add link" : "Add container" })}
                  </Button>
                </div>

                <div className={isFindUsSection ? "space-y-3" : "grid gap-3 sm:grid-cols-2 lg:grid-cols-3"}>
                  {sectionItems.map((item) => (
                    <div key={item.id} className="rounded-lg border p-3 space-y-2">
                      {!isFindUsSection && (
                        <>
                      <div className="flex aspect-square w-full items-center justify-center rounded-md bg-muted overflow-hidden">
                        {item.image_url ? (
                          <img src={item.image_url} alt={item.alt} className="max-h-full max-w-full object-contain" />
                        ) : (
                          <ImageIcon className="h-10 w-10 text-muted-foreground/50" />
                        )}
                      </div>
                      <Label className="block">
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void uploadImage(item.id, f);
                          }}
                        />
                        <span className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border bg-background px-3 py-1.5 text-sm hover:bg-accent">
                          {uploadingId === item.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Upload className="h-4 w-4" />
                          )}
                          {t("admin.pageSections.upload", { defaultValue: "Upload image" })}
                        </span>
                      </Label>
                        </>
                      )}
                      <Input
                        placeholder={isFindUsSection ? "Company name" : t("admin.pageSections.altPlaceholder", { defaultValue: "Alt text" })}
                        value={item.alt}
                        onChange={(e) => updateItem(item.id, { alt: e.target.value })}
                        onBlur={() => saveItem(item)}
                      />
                      <Input
                        placeholder={isFindUsSection ? "Website link" : t("admin.pageSections.linkPlaceholder", { defaultValue: "Link URL (optional)" })}
                        value={item.link_url ?? ""}
                        onChange={(e) => updateItem(item.id, { link_url: e.target.value })}
                        onBlur={() => saveItem(item)}
                      />
                      <div className="flex items-center justify-between gap-2">
                        <Input
                          type="number"
                          className="w-20"
                          value={item.sort}
                          onChange={(e) => updateItem(item.id, { sort: parseInt(e.target.value) || 0 })}
                          onBlur={() => saveItem(item)}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() => deleteItem(item.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}

      {sections.length === 0 && (
        <p className="text-center text-muted-foreground py-12">
          {t("admin.pageSections.empty", { defaultValue: "No groups yet. Click 'Add group' to start." })}
        </p>
      )}
    </div>
  );
};

export default AdminPageSections;
