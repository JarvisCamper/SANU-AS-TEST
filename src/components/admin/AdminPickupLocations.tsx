import { useCallback, useEffect, useState } from "react";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Edit3, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

type PickupLocation = {
  id: string;
  name: string;
  address: string;
  postal_code: string;
  city: string;
  country: string;
  opening_hours: string | null;
  is_active: boolean;
  sort_order: number;
};

type LocationForm = Pick<PickupLocation, "name" | "address" | "postal_code" | "city" | "country"> & { opening_hours: string };

const emptyLocation: LocationForm = { name: "", address: "", postal_code: "", city: "", country: "Norway", opening_hours: "" };

const toForm = (location: PickupLocation): LocationForm => ({
  name: location.name,
  address: location.address,
  postal_code: location.postal_code,
  city: location.city,
  country: location.country,
  opening_hours: location.opening_hours ?? "",
});

const toPayload = (form: LocationForm) => ({
  name: form.name.trim(),
  address: form.address.trim(),
  postal_code: form.postal_code.trim(),
  city: form.city.trim(),
  country: form.country.trim() || "Norway",
  opening_hours: form.opening_hours.trim() || null,
});

const AdminPickupLocations = () => {
  const { t } = useTranslation();
  const [locations, setLocations] = useState<PickupLocation[]>([]);
  const [draft, setDraft] = useState<LocationForm>(emptyLocation);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<LocationForm>(emptyLocation);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("pickup_locations" as never).select("*").order("sort_order").order("name");
    if (error) toast.error(t("admin.pickupLocations.loadFailed"));
    else setLocations((data as PickupLocation[]) ?? []);
    setLoading(false);
  }, [t]);

  useEffect(() => { void load(); }, [load]);

  const validate = (form: LocationForm) => {
    if (!form.name.trim() || !form.address.trim() || !form.postal_code.trim() || !form.city.trim()) {
      toast.error(t("admin.pickupLocations.required"));
      return false;
    }
    return true;
  };

  const add = async () => {
    if (!validate(draft)) return;
    setSaving(true);
    const { error } = await supabase.from("pickup_locations" as never).insert({
      ...toPayload(draft),
      sort_order: locations.length,
    } as never);
    setSaving(false);
    if (error) { toast.error(t("admin.pickupLocations.saveFailed")); return; }
    setDraft(emptyLocation);
    toast.success(t("admin.pickupLocations.added"));
    void load();
  };

  const startEdit = (location: PickupLocation) => {
    setEditingId(location.id);
    setEditDraft(toForm(location));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDraft(emptyLocation);
  };

  const saveEdit = async (location: PickupLocation) => {
    if (!validate(editDraft)) return;
    setSaving(true);
    const { error } = await supabase.from("pickup_locations" as never).update(toPayload(editDraft) as never).eq("id", location.id);
    setSaving(false);
    if (error) { toast.error(t("admin.pickupLocations.saveFailed")); return; }
    toast.success(t("admin.pickupLocations.updated"));
    cancelEdit();
    void load();
  };

  const setActive = async (location: PickupLocation, is_active: boolean) => {
    const { error } = await supabase.from("pickup_locations" as never).update({ is_active } as never).eq("id", location.id);
    if (error) toast.error(t("admin.pickupLocations.saveFailed"));
    else setLocations((current) => current.map((item) => item.id === location.id ? { ...item, is_active } : item));
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("pickup_locations" as never).delete().eq("id", id);
    if (error) toast.error(t("admin.pickupLocations.deleteFailed"));
    else setLocations((current) => current.filter((item) => item.id !== id));
  };

  const renderFields = (form: LocationForm, onChange: (form: LocationForm) => void, prefix: string) => (
    <div className="grid gap-3 sm:grid-cols-2">
      <div><Label htmlFor={`${prefix}-name`}>{t("admin.pickupLocations.name")}</Label><Input id={`${prefix}-name`} value={form.name} onChange={(e) => onChange({ ...form, name: e.target.value })} /></div>
      <div><Label htmlFor={`${prefix}-address`}>{t("admin.pickupLocations.address")}</Label><Input id={`${prefix}-address`} value={form.address} onChange={(e) => onChange({ ...form, address: e.target.value })} /></div>
      <div><Label htmlFor={`${prefix}-postal`}>{t("admin.pickupLocations.postalCode")}</Label><Input id={`${prefix}-postal`} value={form.postal_code} onChange={(e) => onChange({ ...form, postal_code: e.target.value })} /></div>
      <div><Label htmlFor={`${prefix}-city`}>{t("admin.pickupLocations.city")}</Label><Input id={`${prefix}-city`} value={form.city} onChange={(e) => onChange({ ...form, city: e.target.value })} /></div>
      <div><Label htmlFor={`${prefix}-country`}>{t("admin.pickupLocations.country")}</Label><Input id={`${prefix}-country`} value={form.country} onChange={(e) => onChange({ ...form, country: e.target.value })} /></div>
      <div><Label htmlFor={`${prefix}-opening-hours`}>{t("admin.pickupLocations.openingHours")}</Label><Input id={`${prefix}-opening-hours`} value={form.opening_hours} onChange={(e) => onChange({ ...form, opening_hours: e.target.value })} placeholder={t("admin.pickupLocations.openingHoursPlaceholder")} /></div>
    </div>
  );

  return <Card>
    <CardHeader><CardTitle>{t("admin.pickupLocations.title")}</CardTitle></CardHeader>
    <CardContent className="space-y-5">
      <p className="text-sm text-muted-foreground">{t("admin.pickupLocations.help")}</p>
      {loading ? <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin" /></div> : <div className="space-y-3">
        {locations.length === 0 && <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{t("admin.pickupLocations.empty")}</p>}
        {locations.map((location) => (
          <div key={location.id} className="rounded-lg border p-4">
            {editingId === location.id ? (
              <div className="space-y-4">
                {renderFields(editDraft, setEditDraft, `pickup-edit-${location.id}`)}
                <div className="flex flex-wrap justify-end gap-2">
                  <Button type="button" variant="outline" onClick={cancelEdit}><X className="mr-2 h-4 w-4" />{t("admin.pickupLocations.cancel")}</Button>
                  <Button type="button" onClick={() => void saveEdit(location)} disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}{t("admin.pickupLocations.save")}</Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="font-semibold">{location.name}</p><p className="text-sm text-muted-foreground">{location.address}, {location.postal_code} {location.city}, {location.country}</p>{location.opening_hours && <p className="text-sm text-muted-foreground">{t("admin.pickupLocations.openingHours")}: {location.opening_hours}</p>}</div>
                <div className="flex items-center gap-3"><Label htmlFor={`pickup-active-${location.id}`} className="text-sm">{t("admin.pickupLocations.active")}</Label><Switch id={`pickup-active-${location.id}`} checked={location.is_active} onCheckedChange={(checked) => void setActive(location, checked)} /><Button type="button" variant="ghost" size="icon" onClick={() => startEdit(location)} aria-label={t("admin.pickupLocations.edit")}><Edit3 className="h-4 w-4" /></Button><Button type="button" variant="ghost" size="icon" onClick={() => void remove(location.id)} aria-label={t("admin.pickupLocations.delete")}><Trash2 className="h-4 w-4 text-destructive" /></Button></div>
              </div>
            )}
          </div>
        ))}
      </div>}
      <div className="space-y-3 border-t pt-5">
        {renderFields(draft, setDraft, "pickup")}
        <div className="flex items-end"><Button type="button" onClick={() => void add()} disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}{t("admin.pickupLocations.add")}</Button></div>
      </div>
    </CardContent>
  </Card>;
};

export default AdminPickupLocations;