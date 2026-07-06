export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_hidden_guest_customers: {
        Row: {
          email: string
          hidden_at: string
          hidden_by: string | null
        }
        Insert: {
          email: string
          hidden_at?: string
          hidden_by?: string | null
        }
        Update: {
          email?: string
          hidden_at?: string
          hidden_by?: string | null
        }
        Relationships: []
      }
      app_config: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      checkout_intents: {
        Row: {
          billing: Json | null
          cart: Json
          created_at: string
          customer: Json
          delivery_method: string
          discount_amount: number
          expires_at: string
          gift_fee: number
          gift_message: string | null
          id: string
          is_gift: boolean
          pickup_location: Json | null
          promo_code: string | null
          shipping: Json | null
          stripe_session_id: string | null
          total: number
          user_id: string | null
        }
        Insert: {
          billing?: Json | null
          cart: Json
          created_at?: string
          customer: Json
          delivery_method?: string
          discount_amount?: number
          expires_at?: string
          gift_fee?: number
          gift_message?: string | null
          id?: string
          is_gift?: boolean
          pickup_location?: Json | null
          promo_code?: string | null
          shipping?: Json | null
          stripe_session_id?: string | null
          total: number
          user_id?: string | null
        }
        Update: {
          billing?: Json | null
          cart?: Json
          created_at?: string
          customer?: Json
          delivery_method?: string
          discount_amount?: number
          expires_at?: string
          gift_fee?: number
          gift_message?: string | null
          id?: string
          is_gift?: boolean
          pickup_location?: Json | null
          promo_code?: string | null
          shipping?: Json | null
          stripe_session_id?: string | null
          total?: number
          user_id?: string | null
        }
        Relationships: []
      }
      collections: {
        Row: {
          created_at: string
          icon: string
          id: string
          is_protected: boolean
          label: string
          label_en: string
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          is_protected?: boolean
          label: string
          label_en?: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          is_protected?: boolean
          label?: string
          label_en?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          read: boolean
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          read?: boolean
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          read?: boolean
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          created_at: string
          email: string
          id: string
          source: string
          subscribed_at: string
          unsubscribed_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          source?: string
          subscribed_at?: string
          unsubscribed_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          source?: string
          subscribed_at?: string
          unsubscribed_at?: string | null
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          price: number
          product_color: string | null
          product_id: string | null
          product_image_url: string | null
          product_name: string | null
          quantity: number
        }
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          price: number
          product_color?: string | null
          product_id?: string | null
          product_image_url?: string | null
          product_name?: string | null
          quantity?: number
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          price?: number
          product_color?: string | null
          product_id?: string | null
          product_image_url?: string | null
          product_name?: string | null
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          billing_address: string | null
          billing_city: string | null
          billing_name: string | null
          billing_phone: string | null
          billing_same_as_shipping: boolean
          billing_zip: string | null
          created_at: string
          customer_address: string
          customer_city: string
          customer_email: string
          customer_name: string
          customer_phone: string
          customer_zip: string
          delivery_method: string
          discount_amount: number
          gift_fee: number
          gift_message: string | null
          id: string
          is_gift: boolean
          order_number: string
          payment_provider: string
          pickup_location: Json | null
          promo_code: string | null
          sale_number: number | null
          shipping_address: string | null
          shipping_city: string | null
          shipping_label_url: string | null
          shipping_name: string | null
          shipping_zip: string | null
          status: string
          stripe_session_id: string | null
          total: number
          tracking_url: string | null
          updated_at: string
          user_id: string | null
          vipps_callback_payload: Json | null
          vipps_order_id: string | null
          vipps_status: string | null
          vipps_transaction_id: string | null
        }
        Insert: {
          billing_address?: string | null
          billing_city?: string | null
          billing_name?: string | null
          billing_phone?: string | null
          billing_same_as_shipping?: boolean
          billing_zip?: string | null
          created_at?: string
          customer_address?: string
          customer_city?: string
          customer_email: string
          customer_name: string
          customer_phone?: string
          customer_zip?: string
          delivery_method?: string
          discount_amount?: number
          gift_fee?: number
          gift_message?: string | null
          id?: string
          is_gift?: boolean
          order_number?: string
          payment_provider?: string
          pickup_location?: Json | null
          promo_code?: string | null
          sale_number?: number | null
          shipping_address?: string | null
          shipping_city?: string | null
          shipping_label_url?: string | null
          shipping_name?: string | null
          shipping_zip?: string | null
          status?: string
          stripe_session_id?: string | null
          total: number
          tracking_url?: string | null
          updated_at?: string
          user_id?: string | null
          vipps_callback_payload?: Json | null
          vipps_order_id?: string | null
          vipps_status?: string | null
          vipps_transaction_id?: string | null
        }
        Update: {
          billing_address?: string | null
          billing_city?: string | null
          billing_name?: string | null
          billing_phone?: string | null
          billing_same_as_shipping?: boolean
          billing_zip?: string | null
          created_at?: string
          customer_address?: string
          customer_city?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string
          customer_zip?: string
          delivery_method?: string
          discount_amount?: number
          gift_fee?: number
          gift_message?: string | null
          id?: string
          is_gift?: boolean
          order_number?: string
          payment_provider?: string
          pickup_location?: Json | null
          promo_code?: string | null
          sale_number?: number | null
          shipping_address?: string | null
          shipping_city?: string | null
          shipping_label_url?: string | null
          shipping_name?: string | null
          shipping_zip?: string | null
          status?: string
          stripe_session_id?: string | null
          total?: number
          tracking_url?: string | null
          updated_at?: string
          user_id?: string | null
          vipps_callback_payload?: Json | null
          vipps_order_id?: string | null
          vipps_status?: string | null
          vipps_transaction_id?: string | null
        }
        Relationships: []
      }
      page_section_items: {
        Row: {
          alt: string
          created_at: string
          id: string
          image_url: string
          link_url: string | null
          section_id: string
          sort: number
          updated_at: string
        }
        Insert: {
          alt?: string
          created_at?: string
          id?: string
          image_url?: string
          link_url?: string | null
          section_id: string
          sort?: number
          updated_at?: string
        }
        Update: {
          alt?: string
          created_at?: string
          id?: string
          image_url?: string
          link_url?: string | null
          section_id?: string
          sort?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "page_section_items_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "page_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      page_sections: {
        Row: {
          created_at: string
          id: string
          key: string
          sort: number
          title_en: string
          title_no: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          key: string
          sort?: number
          title_en?: string
          title_no?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          sort?: number
          title_en?: string
          title_no?: string
          updated_at?: string
        }
        Relationships: []
      }
      pickup_locations: {
        Row: {
          address: string
          city: string
          country: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          opening_hours: string | null
          postal_code: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          address: string
          city: string
          country?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          opening_hours?: string | null
          postal_code: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          address?: string
          city?: string
          country?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          opening_hours?: string | null
          postal_code?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          care_instructions: string[]
          care_instructions_en: string[]
          collection: string
          color: string
          color_en: string | null
          created_at: string
          description: string
          description_en: string
          dimensions: string
          dimensions_en: string
          discount_percent: number
          id: string
          image_url: string
          in_stock: boolean | null
          is_bestseller: boolean
          long_description: string
          long_description_en: string
          name: string
          name_en: string
          price: number
          product_family: string
          public_status: string
          published: boolean
          slug: string | null
          stock: number
          stock_updated_at: string | null
          tagline: string
          tagline_en: string
          updated_at: string
        }
        Insert: {
          care_instructions?: string[]
          care_instructions_en?: string[]
          collection?: string
          color?: string
          color_en?: string | null
          created_at?: string
          description?: string
          description_en?: string
          dimensions?: string
          dimensions_en?: string
          discount_percent?: number
          id?: string
          image_url?: string
          in_stock?: boolean | null
          is_bestseller?: boolean
          long_description?: string
          long_description_en?: string
          name: string
          name_en?: string
          price: number
          product_family?: string
          public_status?: string
          published?: boolean
          slug?: string | null
          stock?: number
          stock_updated_at?: string | null
          tagline?: string
          tagline_en?: string
          updated_at?: string
        }
        Update: {
          care_instructions?: string[]
          care_instructions_en?: string[]
          collection?: string
          color?: string
          color_en?: string | null
          created_at?: string
          description?: string
          description_en?: string
          dimensions?: string
          dimensions_en?: string
          discount_percent?: number
          id?: string
          image_url?: string
          in_stock?: boolean | null
          is_bestseller?: boolean
          long_description?: string
          long_description_en?: string
          name?: string
          name_en?: string
          price?: number
          product_family?: string
          public_status?: string
          published?: boolean
          slug?: string | null
          stock?: number
          stock_updated_at?: string | null
          tagline?: string
          tagline_en?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_collection_fkey"
            columns: ["collection"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["slug"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string
          id: string
          phone: string
          signup_discount_code: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          phone?: string
          signup_discount_code?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          phone?: string
          signup_discount_code?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      promo_code_usages: {
        Row: {
          customer_email: string
          id: string
          order_id: string
          promo_code_id: string
          used_at: string
        }
        Insert: {
          customer_email: string
          id?: string
          order_id: string
          promo_code_id: string
          used_at?: string
        }
        Update: {
          customer_email?: string
          id?: string
          order_id?: string
          promo_code_id?: string
          used_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "promo_code_usages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promo_code_usages_promo_code_id_fkey"
            columns: ["promo_code_id"]
            isOneToOne: false
            referencedRelation: "promo_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_codes: {
        Row: {
          active: boolean
          code: string
          created_at: string
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          expires_at: string | null
          id: string
          min_order_amount: number | null
          owner_email: string | null
          updated_at: string
          usage_limit: number | null
          used_count: number
        }
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          discount_type?: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          expires_at?: string | null
          id?: string
          min_order_amount?: number | null
          owner_email?: string | null
          updated_at?: string
          usage_limit?: number | null
          used_count?: number
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          discount_type?: Database["public"]["Enums"]["discount_type"]
          discount_value?: number
          expires_at?: string | null
          id?: string
          min_order_amount?: number | null
          owner_email?: string | null
          updated_at?: string
          usage_limit?: number | null
          used_count?: number
        }
        Relationships: []
      }
      public_form_rate_limit: {
        Row: {
          endpoint: string
          id: string
          ip_hash: string
          request_count: number
          window_started_at: string
        }
        Insert: {
          endpoint: string
          id?: string
          ip_hash: string
          request_count?: number
          window_started_at?: string
        }
        Update: {
          endpoint?: string
          id?: string
          ip_hash?: string
          request_count?: number
          window_started_at?: string
        }
        Relationships: []
      }
      sales_documents: {
        Row: {
          created_at: string
          document_number: number
          document_snapshot: Json
          id: string
          issued_at: string
          order_id: string
        }
        Insert: {
          created_at?: string
          document_number: number
          document_snapshot: Json
          id?: string
          issued_at?: string
          order_id: string
        }
        Update: {
          created_at?: string
          document_number?: number
          document_snapshot?: Json
          id?: string
          issued_at?: string
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_documents_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          change_reason: string
          changed_by: string | null
          created_at: string
          id: string
          new_stock: number
          old_stock: number
          product_id: string
          source: string
        }
        Insert: {
          change_reason?: string
          changed_by?: string | null
          created_at?: string
          id?: string
          new_stock: number
          old_stock: number
          product_id: string
          source?: string
        }
        Update: {
          change_reason?: string
          changed_by?: string | null
          created_at?: string
          id?: string
          new_stock?: number
          old_stock?: number
          product_id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      user_carts: {
        Row: {
          items: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          items?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          items?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      waitlist: {
        Row: {
          created_at: string
          email: string
          id: string
          notified: boolean
          notified_at: string | null
          product_id: string
          status: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          notified?: boolean
          notified_at?: string | null
          product_id: string
          status?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          notified?: boolean
          notified_at?: string | null
          product_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: { Args: never; Returns: undefined }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      generate_signup_discount_code: { Args: never; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_promo_used_count: { Args: { _code: string }; Returns: boolean }
      list_my_trusted_devices: {
        Args: never
        Returns: {
          created_at: string
          expires_at: string
          id: string
          last_used_at: string
          user_agent: string
        }[]
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      refresh_monthly_bestsellers: { Args: never; Returns: number }
      revoke_other_trusted_devices: {
        Args: { _current_device_token_hash: string }
        Returns: number
      }
      revoke_trusted_device: { Args: { _device_id: string }; Returns: boolean }
      slugify: { Args: { input: string }; Returns: string }
      validate_promo_code: {
        Args: { _code: string; _email?: string; _subtotal: number }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "user"
      discount_type: "percent" | "fixed"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
      discount_type: ["percent", "fixed"],
    },
  },
} as const
