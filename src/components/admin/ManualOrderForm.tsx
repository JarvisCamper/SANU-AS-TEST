import { useState } from "react";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Loader2, Minus } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { Product } from "@/lib/types";
import { getProductPrice } from "@/lib/pricing";

interface ManualOrderFormProps {
  onOrderCreated: () => void;
}

interface OrderLine {
  product_id: string;
  product_name: string;
  product_color: string | null;
  product_image_url: string | null;
  quantity: number;
  price: number;
}

const ManualOrderForm = ({ onOrderCreated }: ManualOrderFormProps) => {
  const { t } = useTranslation();
  //this many state is highly inefficinet, it can cause un neccary rerenders => shift it into zustand/ useReducer

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [lines, setLines] = useState<OrderLine[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerZip, setCustomerZip] = useState("");
  const [customerCity, setCustomerCity] = useState("");

  const openDialog = async () => {
    setOpen(true);
    setLines([]);
    setCustomerName("");
    setCustomerEmail("");
    setCustomerPhone("");
    setCustomerAddress("");
    setCustomerZip("");
    setCustomerCity("");

    const { data } = await supabase.from("products").select("*").order("name");
    if (data) setProducts(data as unknown as Product[]);
  };

  const addLine = (productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    const existing = lines.find((l) => l.product_id === productId);
    if (existing) {
      setLines(lines.map((l) => (l.product_id === productId ? { ...l, quantity: l.quantity + 1 } : l)));
    } else {
      setLines([
        ...lines,
        {
          product_id: product.id,
          product_name: product.name,
          product_color: product.color ?? null,
          product_image_url: product.image_url ?? null,
          quantity: 1,
          price: getProductPrice(product),
        },
      ]);
    }
  };

  const updateQuantity = (productId: string, delta: number) => {
    setLines(
      lines
        .map((l) => (l.product_id === productId ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0),
    );
  };

  const updatePrice = (productId: string, newPrice: number) => {
    setLines(lines.map((l) => (l.product_id === productId ? { ...l, price: newPrice } : l)));
  };

  const total = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);

  const handleSave = async () => {
    if (!customerName || !customerEmail || lines.length === 0) {
      toast.error(t("admin.manualOrder.validationRequired"));
      return;
    }

    setSaving(true);
    try {
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .insert({
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone,
          customer_address: customerAddress,
          customer_zip: customerZip,
          customer_city: customerCity,
          total,
          status: "pending",
        })
        .select("id")
        .single();

      if (orderError) throw orderError;

      const orderItems = lines.map((l) => ({
        order_id: order.id,
        product_id: l.product_id,
        product_name: l.product_name,
        product_color: l.product_color,
        product_image_url: l.product_image_url,
        quantity: l.quantity,
        price: l.price,
      }));

      const { error: itemsError } = await supabase.from("order_items").insert(orderItems);
      if (itemsError) throw itemsError;

      const { error: paidError } = await supabase.from("orders").update({ status: "paid" }).eq("id", order.id);
      if (paidError) throw paidError;

      // Send receipt email to customer + Fiken
      supabase.functions
        .invoke("send-order-confirmation", {
          body: { order_id: order.id },
        })
        .catch((err) => console.error("Email send error:", err));

      toast.success(t("admin.manualOrder.created"));
      setOpen(false);
      onOrderCreated();
    } catch (err) {
      console.error(err);
      toast.error(t("admin.manualOrder.createFailed"));
    }
    setSaving(false);
  };

  return (
    <>
      <Button size="sm" variant="outline" onClick={openDialog}>
        <Plus className="mr-1 h-4 w-4" /> {t("admin.manualOrder.button")}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("admin.manualOrder.title")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{t("admin.manualOrder.customerName")} *</Label>
                <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
              </div>
              <div>
                <Label>{t("admin.manualOrder.email")} *</Label>
                <Input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>{t("admin.manualOrder.phone")}</Label>
              <Input
                type="tel"
                placeholder="12345678"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
              />
            </div>
            <div>
              <Label>{t("admin.manualOrder.address")}</Label>
              <Input value={customerAddress} onChange={(e) => setCustomerAddress(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{t("admin.manualOrder.zip")}</Label>
                <Input value={customerZip} onChange={(e) => setCustomerZip(e.target.value)} />
              </div>
              <div>
                <Label>{t("admin.manualOrder.city")}</Label>
                <Input value={customerCity} onChange={(e) => setCustomerCity(e.target.value)} />
              </div>
            </div>

            <div>
              <Label>{t("admin.manualOrder.addProduct")}</Label>
              <Select onValueChange={addLine}>
                <SelectTrigger>
                  <SelectValue placeholder={t("admin.manualOrder.selectProduct")} />
                </SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} — {getProductPrice(p)} kr
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {lines.length > 0 && (
              <div className="rounded-md border p-3 space-y-2">
                {lines.map((line) => (
                  <div key={line.product_id} className="flex items-center justify-between text-sm gap-2">
                    <span className="font-medium flex-1 min-w-0 truncate">{line.product_name}</span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-6 w-6"
                        onClick={() => updateQuantity(line.product_id, -1)}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-6 text-center">{line.quantity}</span>
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-6 w-6"
                        onClick={() => updateQuantity(line.product_id, 1)}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                      <div className="flex items-center gap-1">
                        <Input
                          type="number"
                          min={0}
                          className="h-7 w-20 text-right text-sm"
                          value={line.price}
                          onChange={(e) => updatePrice(line.product_id, Math.max(0, Number(e.target.value)))}
                        />
                        <span className="text-xs text-muted-foreground">{t("admin.manualOrder.priceEach")}</span>
                      </div>
                      <span className="w-20 text-right font-medium">{line.price * line.quantity} kr</span>
                    </div>
                  </div>
                ))}
                <div className="border-t pt-2 flex justify-between font-bold">
                  <span>{t("admin.orders.total")}</span>
                  <span>{total} kr</span>
                </div>
              </div>
            )}

            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("admin.manualOrder.createPaid")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ManualOrderForm;
