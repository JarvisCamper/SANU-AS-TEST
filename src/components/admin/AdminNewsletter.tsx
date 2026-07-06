import { useEffect, useMemo, useState } from "react";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Download, Loader2, Mail, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

type Subscriber = {
  id: string;
  email: string;
  source: string;
  subscribed_at: string;
  unsubscribed_at: string | null;
};

const AdminNewsletter = () => {
  const { t } = useTranslation();
  const [subs, setSubs] = useState<Subscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("newsletter_subscribers")
      .select("id, email, source, subscribed_at, unsubscribed_at")
      .order("subscribed_at", { ascending: false });
    if (error) {
      console.error(error);
      toast.error(t("admin.newsletter.loadFailed"));
    } else {
      setSubs((data as Subscriber[]) ?? []);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return subs;
    return subs.filter(
      (s) => s.email.toLowerCase().includes(q) || s.source.toLowerCase().includes(q),
    );
  }, [subs, query]);

  const active = subs.filter((s) => !s.unsubscribed_at).length;

  const exportCsv = () => {
    const rows = [
      ["email", "source", "subscribed_at", "unsubscribed_at"],
      ...filtered.map((s) => [
        s.email,
        s.source,
        s.subscribed_at,
        s.unsubscribed_at ?? "",
      ]),
    ];
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const remove = async (id: string) => {
    if (!confirm(t("admin.newsletter.deleteConfirm"))) return;
    const { error } = await supabase.from("newsletter_subscribers").delete().eq("id", id);
    if (error) {
      toast.error(t("admin.newsletter.deleteFailed"));
      return;
    }
    toast.success(t("admin.newsletter.deleted"));
    setSubs((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="h-5 w-5" /> {t("admin.newsletter.titleWithCounts", { active, total: subs.length })}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("admin.newsletter.searchPlaceholder")}
              className="h-10 pl-9"
            />
          </div>
          <Button variant="outline" onClick={exportCsv} disabled={!filtered.length} className="gap-2">
            <Download className="h-4 w-4" /> {t("admin.newsletter.exportCsv")}
          </Button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> {t("admin.newsletter.loading")}
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {t("admin.newsletter.empty")}
          </p>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("admin.newsletter.email")}</TableHead>
                  <TableHead>{t("admin.newsletter.source")}</TableHead>
                  <TableHead>{t("admin.newsletter.subscribedAt")}</TableHead>
                  <TableHead>{t("admin.newsletter.status")}</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.email}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{s.source}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(s.subscribed_at).toLocaleString("nb-NO")}
                    </TableCell>
                    <TableCell>
                      {s.unsubscribed_at ? (
                        <Badge variant="outline">{t("admin.newsletter.unsubscribed")}</Badge>
                      ) : (
                        <Badge>{t("admin.newsletter.active")}</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => remove(s.id)}
                        aria-label={t("admin.newsletter.delete")}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default AdminNewsletter;
