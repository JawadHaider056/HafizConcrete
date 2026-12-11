export type Category = "slab" | "girder";

export interface OrderItemInput {
  category: Category;
  product_id?: number | null;
  size: string;
  quantity: number;
}

export interface PublicProduct {
  id: number;
  category: Category;
  size: string;
  group: string | null;
  sort: number;
}

export interface SiteInfo {
  factory_name: string;
  factory_phone: string;
  factory_address: string;
  whatsapp_number: string;
  contact_email: string;
  maps_embed_url: string;
}

export interface StockItem {
  id: number;
  category: Category;
  size: string;
  group: string | null;
  physical: number;
  reserved: number;
  available: number;
  unit_price: number | null;
  low_threshold: number;
  critical_threshold: number;
  level: "healthy" | "low" | "critical";
  updated_at: string;
}

export interface Order {
  id: number;
  ref: string;
  status: string;
  category: Category;
  size: string;
  product_id: number | null;
  quantity: number;
  items?: OrderItemInput[];
  customer: { id: number; name: string; phone: string; whatsapp: string | null; address: string | null };
  delivery_address: string | null;
  notes: string | null;
  admin_remarks: string | null;
  cancel_reason: string | null;
  unit_price: number | null;
  total_amount: number | null;
  paid: number;
  balance: number;
  stock_reserved: boolean;
  stock_deducted: boolean;
  seen: boolean;
  source: string;
  financial_year: string;
  created_at: string;
  updated_at?: string;
  confirmed_at: string | null;
  delivered_at: string | null;
  
  events?: { from: string | null; to: string; remark: string | null; by: string; at: string }[];
  payments?: Payment[];
}

export interface Payment {
  id: number;
  receipt_no: string;
  customer_id: number;
  customer_name: string;
  order_id: number | null;
  order_ref: string | null;
  amount: number;
  method: string;
  paid_on: string;
  notes: string | null;
  voided: boolean;
  void_reason: string | null;
  admin: string;
  created_at: string;
}

export interface Page<T> {
  total: number;
  page: number;
  page_size: number;
  items: T[];
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  whatsapp: string | null;
  address: string | null;
  notes: string | null;
  created_at: string;
  total_orders: number;
  total_purchases: number;
  received: number;
  balance: number;
}

export interface Txn {
  id: number;
  code: string;
  category: Category;
  size: string;
  type: string;
  physical_delta: number;
  reserved_delta: number;
  physical_after: number;
  reserved_after: number;
  admin: string;
  notes: string | null;
  created_at: string;
  order_id: number | null;
}