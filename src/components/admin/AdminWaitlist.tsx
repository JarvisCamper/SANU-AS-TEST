import { useState, useEffect } from "react";
import { getColorHex } from "@/lib/colors";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Mail, CheckCircle, Copy, Check, X } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

interface WaitlistEntry {
  id: string;
  email: string;
  created_at: string;
  notified: boolean;
  notified_at: string | null;
  status: string; // waiting | notified | sold | no_purchase
  product_id: string;
  product_name: string;
  product_color: string;
  product_stock: number;
}

const EmailComposer = ({
  entry,
  onClose,
  onMarkNotified,
}: {
  entry: WaitlistEntry;
  onClose: () => void;
  onMarkNotified: (id: string) => void;
}) => {
  const { t } = useTranslation();
  const [text, setText] = useState(t("admin.waitlist.emailTemplate", { product: entry.product_name }));
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);
  const inStock = entry.product_stock > 0;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success(t("admin.waitlist.copied"));
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendEmail = async () => {
    if (!inStock) return;

    setSending(true);
    try {
      const { error: emailError } = await supabase.functions.invoke<{ queued: boolean }>("send-waitlist-notification", {
        body: { email: entry.email, productName: entry.product_name, waitlistId: entry.id, message: text },
      });

      if (emailError) throw emailError;

      onMarkNotified(entry.id);
      toast.success(t("admin.waitlist.emailSent", { email: entry.email }));
    } catch (error) {
      console.error("Waitlist notification failed:", error);
      toast.error(t("admin.waitlist.emailSendFailed"));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-3 rounded-lg border border-border bg-muted/30 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">
          {t("admin.waitlist.emailTo")} <span className="font-bold">{entry.email}</span>
        </p>
        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} className="text-sm" />
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={handleCopy}>
          {copied ? <Check className="mr-1 h-3 w-3" /> : <Copy className="mr-1 h-3 w-3" />}
          {copied ? t("admin.waitlist.copiedShort") : t("admin.waitlist.copyText")}
        </Button>
        {inStock ? (
          <Button size="sm" onClick={handleSendEmail} disabled={sending}>
            {sending ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Mail className="mr-1 h-3 w-3" />}
            {t("admin.waitlist.sendEmail")}
          </Button>
        ) : (
          <p className="text-xs text-muted-foreground">{t("admin.waitlist.emailRequiresStock")}</p>
        )}
      </div>
    </div>
  );
};

const AdminWaitlist = () => {
  const { t } = useTranslation();
  const [entries, setEntries] = useState<WaitlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [composingId, setComposingId] = useState<string | null>(null);

  useEffect(() => {
    fetchWaitlist();
  }, []);

  const fetchWaitlist = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("waitlist")
      .select("id, email, created_at, notified, notified_at, status, product_id, products(name, color, stock)")
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(t("admin.waitlist.loadFailed"));
    } else {
      const mapped = (data || []).map((e: { id: string; email: string; created_at: string; notified: boolean; notified_at: string | null; status?: string; product_id: string; products?: { name?: string; color?: string; stock?: number } }) => ({
        id: e.id,
        email: e.email,
        created_at: e.created_at,
        notified: e.notified,
        notified_at: e.notified_at,
        status: e.status || "waiting",
        product_id: e.product_id,
        product_name: e.products?.name || t("admin.packingSlip.unknown"),
        product_color: e.products?.color || "",
        product_stock: e.products?.stock ?? 0,
      }));
      setEntries(mapped);
    }
    setLoading(false);
  };

  const markNotified = (id: string) => {
    setEntries((prev) =>
      prev.map((e) =>
        e.id === id ? { ...e, notified: true, status: "notified", notified_at: new Date().toISOString() } : e
      )
    );
  };

  const moveToWaiting = async (id: string) => {
    const { error } = await supabase
      .from("waitlist")
      .update({ notified: false, status: "waiting", notified_at: null })
      .eq("id", id);

    if (error) {
      console.error("Waitlist move to waiting failed:", error);
      toast.error(t("admin.waitlist.moveToWaitingFailed"));
      return;
    }

    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, notified: false, status: "waiting", notified_at: null } : e))
    );
    toast.success(t("admin.waitlist.movedToWaiting"));
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="flex justify-center py-20">
        <p className="text-muted-foreground">{t("admin.waitlist.empty")}</p>
      </div>
    );
  }

  const waitingEntries = entries.filter((e) => e.status === "waiting");
  const notifiedEntries = entries.filter((e) => e.status === "notified");

  const renderTable = (list: WaitlistEntry[], tab: "waiting" | "notified") => (
    <Card>
      <CardContent className="overflow-x-auto pt-6">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("admin.orders.email")}</TableHead>
              <TableHead>{t("admin.packingSlip.product")}</TableHead>
              <TableHead>{t("admin.waitlist.stockStatus")}</TableHead>
              <TableHead>{t("admin.waitlist.registered")}</TableHead>
              {tab === "notified" && <TableHead>{t("admin.waitlist.notified")}</TableHead>}
              <TableHead>{t("admin.orders.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((entry) => {
              const inStock = entry.product_stock > 0;
              return (
                <TableRow
                  key={entry.id}
                  className={inStock && tab === "waiting" ? "bg-green-50 dark:bg-green-950/20" : ""}
                >
                  <TableCell>{entry.email}</TableCell>
                  <TableCell className="font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      {entry.product_color && (
                        <span className="inline-block h-3 w-3 rounded-full border border-border flex-shrink-0" style={{ backgroundColor: getColorHex(entry.product_color) }} />
                      )}
                      {entry.product_name}
                    </span>
                  </TableCell>
                  <TableCell>
                    {inStock ? (
                      <Badge variant="default">{t("admin.inventory.inStock")} ({entry.product_stock})</Badge>
                    ) : (
                      <Badge variant="outline" className="border-orange-300 text-orange-600 dark:border-orange-700 dark:text-orange-400">
                        {t("admin.inventory.comingSoon")}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {new Date(entry.created_at).toLocaleDateString("nb-NO")}
                  </TableCell>

                  {tab === "notified" && (
                    <TableCell className="whitespace-nowrap">
                      {entry.notified_at
                        ? new Date(entry.notified_at).toLocaleDateString("nb-NO")
                        : "—"}
                    </TableCell>
                  )}

                  <TableCell>
                    {tab === "waiting" ? (
                      <>
                      <Button
                        size="sm"
                        variant={inStock ? "default" : "outline"}
                        onClick={() => setComposingId(composingId === entry.id ? null : entry.id)}
                      >
                        <Mail className="mr-1 h-3 w-3" />
                        {inStock ? t("admin.waitlist.sendNotification") : t("admin.waitlist.writeMessage")}
                      </Button>
                      {composingId === entry.id && (
                        <EmailComposer
                          entry={entry}
                          onClose={() => setComposingId(null)}
                          onMarkNotified={markNotified}
                        />
                      )}
                      </>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => moveToWaiting(entry.id)}>
                        {t("admin.waitlist.moveToWaiting")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-3 pt-6">
            <Mail className="h-8 w-8 text-primary" />
            <div>
              <p className="text-2xl font-black">{waitingEntries.length}</p>
              <p className="text-sm text-muted-foreground">{t("admin.waitlist.waiting")}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 pt-6">
            <CheckCircle className="h-8 w-8 text-primary" />
            <div>
              <p className="text-2xl font-black">{notifiedEntries.length}</p>
              <p className="text-sm text-muted-foreground">{t("admin.waitlist.notified")}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 pt-6">
            <Mail className="h-8 w-8 text-muted-foreground" />
            <div>
              <p className="text-2xl font-black">{waitingEntries.filter((e) => e.product_stock > 0).length}</p>
              <p className="text-sm text-muted-foreground">{t("admin.waitlist.readyToNotify")}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabbed view */}
      <Tabs defaultValue="waiting">
        <TabsList>
          <TabsTrigger value="waiting">{t("admin.waitlist.waiting")} ({waitingEntries.length})</TabsTrigger>
          <TabsTrigger value="notified">{t("admin.waitlist.notified")} ({notifiedEntries.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="waiting" className="mt-4">
          {waitingEntries.length === 0 ? (
            <p className="py-10 text-center text-muted-foreground">{t("admin.waitlist.noneWaiting")}</p>
          ) : (
            renderTable(waitingEntries, "waiting")
          )}
        </TabsContent>

        <TabsContent value="notified" className="mt-4">
          {notifiedEntries.length === 0 ? (
            <p className="py-10 text-center text-muted-foreground">{t("admin.waitlist.noneNotified")}</p>
          ) : (
            renderTable(notifiedEntries, "notified")
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminWaitlist;
