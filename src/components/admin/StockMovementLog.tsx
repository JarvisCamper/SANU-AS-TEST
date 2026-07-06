import { useEffect, useState } from "react";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";

interface StockMovement {
  id: string;
  old_stock: number;
  new_stock: number;
  change_reason: string;
  source: string;
  created_at: string;
}

interface Props {
  productId: string | null;
  productName: string;
  onClose: () => void;
}

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleString("nb-NO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const StockMovementLog = ({ productId, productName, onClose }: Props) => {
  const { t } = useTranslation();
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!productId) return;
    setLoading(true);
    supabase
      .from("stock_movements")
      .select("id, old_stock, new_stock, change_reason, source, created_at")
      .eq("product_id", productId)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => {
        setMovements((data as unknown as StockMovement[]) || []);
        setLoading(false);
      });
  }, [productId]);

  return (
    <Dialog open={!!productId} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("admin.stockLog.title", { product: productName })}</DialogTitle>
        </DialogHeader>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : movements.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            {t("admin.stockLog.empty")}
          </p>
        ) : (
          <div className="max-h-80 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("admin.stockLog.time")}</TableHead>
                  <TableHead>{t("admin.stockLog.change")}</TableHead>
                  <TableHead>{t("admin.stockLog.reason")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.map((m) => {
                  const diff = m.new_stock - m.old_stock;
                  return (
                    <TableRow key={m.id}>
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatDate(m.created_at)}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-muted-foreground">{m.old_stock}</span>
                        <span className="mx-1">→</span>
                        <span className="font-medium">{m.new_stock}</span>
                        <Badge
                          variant="outline"
                          className={`ml-2 text-xs ${diff > 0 ? "border-green-400 text-green-600" : "border-red-400 text-red-600"}`}
                        >
                          {diff > 0 ? `+${diff}` : diff}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">{m.change_reason || "—"}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default StockMovementLog;
