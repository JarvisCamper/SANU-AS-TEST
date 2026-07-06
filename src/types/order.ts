export interface OrderItem {
  id: string;
  product_id: string | null;
  quantity: number;
  price: number;
  product_name?: string | null;
  product_color?: string | null;
  product_image_url?: string | null;
  products: { name: string; color: string } | null;
}

export interface Order {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_address: string;
  customer_zip: string;
  customer_city: string;
  shipping_name: string | null;
  shipping_address: string | null;
  shipping_zip: string | null;
  shipping_city: string | null;
  delivery_method?: string;
  pickup_location?: Record<string, unknown> | null;
  billing_same_as_shipping?: boolean;
  billing_name?: string | null;
  billing_address?: string | null;
  billing_zip?: string | null;
  billing_city?: string | null;
  billing_phone?: string | null;
  total: number;
  promo_code?: string | null;
  discount_amount?: number;
  status: string;
  created_at: string;
  payment_provider?: string | null;
  stripe_session_id: string | null;
  vipps_order_id?: string | null;
  vipps_transaction_id?: string | null;
  vipps_status?: string | null;
  order_number: string | null;
  sale_number: number | null;
  shipping_label_url?: string | null;
  tracking_url?: string | null;
  is_gift?: boolean;
  gift_message?: string | null;
  gift_fee?: number;
  order_items: OrderItem[];
}
