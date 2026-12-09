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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      booking_actions: {
        Row: {
          action: string
          actor_id: string | null
          actor_name: string
          booking_id: string
          created_at: string
          from_value: string | null
          id: string
          source: string
          to_value: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_name: string
          booking_id: string
          created_at?: string
          from_value?: string | null
          id?: string
          source?: string
          to_value?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string
          booking_id?: string
          created_at?: string
          from_value?: string | null
          id?: string
          source?: string
          to_value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_actions_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          address: string | null
          booking_date: string
          booking_time: string
          client_name: string
          client_phone: string
          comment: string | null
          created_at: string
          deposit_amount: number | null
          duration_minutes: number
          expires_at: string | null
          id: string
          is_home: boolean
          pay_token: string
          receipt_path: string | null
          service_items: NonNullable<Json>
          service_name: string
          status: string
          tg_new_notified_at: string | null
          tg_receipt_notified_at: string | null
          total_price: number | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          booking_date: string
          booking_time: string
          client_name: string
          client_phone: string
          comment?: string | null
          created_at?: string
          deposit_amount?: number | null
          duration_minutes?: number
          expires_at?: string | null
          id?: string
          is_home?: boolean
          pay_token?: string
          receipt_path?: string | null
          service_items?: NonNullable<Json>
          service_name: string
          status?: string
          tg_new_notified_at?: string | null
          tg_receipt_notified_at?: string | null
          total_price?: number | null
        }
        Update: {
          address?: string | null
          booking_date?: string
          booking_time?: string
          client_name?: string
          client_phone?: string
          comment?: string | null
          created_at?: string
          deposit_amount?: number | null
          duration_minutes?: number
          expires_at?: string | null
          id?: string
          is_home?: boolean
          pay_token?: string
          receipt_path?: string | null
          service_items?: NonNullable<Json>
          service_name?: string
          status?: string
          tg_new_notified_at?: string | null
          tg_receipt_notified_at?: string | null
          total_price?: number | null
        }
        Relationships: []
      }
      client_reminders: {
        Row: {
          chat_id: number
          created_at: string | null
          lang: string
          opted_in: boolean
          phone: string
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          created_at?: string | null
          lang?: string
          opted_in?: boolean
          phone: string
        }
        Update: {
          chat_id?: number
          created_at?: string | null
          lang?: string
          opted_in?: boolean
          phone?: string
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          deposit_amount: number
          home_extra_minutes: number
          id: number
          requisites: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          deposit_amount?: number
          home_extra_minutes?: number
          id?: number
          requisites?: string
          updated_at?: string
        }
        Update: {
          deposit_amount?: number
          home_extra_minutes?: number
          id?: number
          requisites?: string
          updated_at?: string
        }
        Relationships: []
      }
      personal_tools: {
        Row: {
          active: boolean
          description_ru: string
          description_tg: string
          id: string
          image_url: string | null
          name_ru: string
          name_tg: string
          price: number | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          description_ru?: string
          description_tg?: string
          id?: string
          image_url?: string | null
          name_ru: string
          name_tg: string
          price?: number | null
          sort_order?: number
        }
        Update: {
          active?: boolean
          description_ru?: string
          description_tg?: string
          id?: string
          image_url?: string | null
          name_ru?: string
          name_tg?: string
          price?: number | null
          sort_order?: number
        }
        Relationships: []
      }
      reminder_sent: {
        Row: {
          booking_id: string
          kind: string
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          kind: string
          sent_at?: string | null
        }
        Update: {
          booking_id?: string
          kind?: string
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reminder_sent_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          approved: boolean
          created_at: string
          id: string
          name_ru: string
          name_tg: string
          rating: number
          sort_order: number
          text_ru: string
          text_tg: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          created_at?: string
          id?: string
          name_ru: string
          name_tg: string
          rating?: number
          sort_order?: number
          text_ru: string
          text_tg: string
        }
        Update: {
          approved?: boolean
          created_at?: string
          id?: string
          name_ru?: string
          name_tg?: string
          rating?: number
          sort_order?: number
          text_ru?: string
          text_tg?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          active: boolean
          duration_minutes: number
          id: string
          name_ru: string
          name_tg: string
          premium: boolean
          price: number | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          duration_minutes?: number
          id?: string
          name_ru: string
          name_tg: string
          premium?: boolean
          price?: number | null
          sort_order?: number
        }
        Update: {
          active?: boolean
          duration_minutes?: number
          id?: string
          name_ru?: string
          name_tg?: string
          premium?: boolean
          price?: number | null
          sort_order?: number
        }
        Relationships: []
      }
      staff_telegram_ids: {
        Row: {
          created_at: string
          label: string
          telegram_user_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          label: string
          telegram_user_id: number
        }
        Update: {
          created_at?: string
          label?: string
          telegram_user_id?: number
        }
        Relationships: []
      }
      tool_orders: {
        Row: {
          client_name: string
          client_phone: string
          created_at: string
          id: string
          price: number
          product_id: string | null
          product_name_ru: string
          product_name_tg: string
          status: string
        }
        ComputedFields: never
        Insert: {
          client_name: string
          client_phone: string
          created_at?: string
          id?: string
          price: number
          product_id?: string | null
          product_name_ru: string
          product_name_tg: string
          status?: string
        }
        Update: {
          client_name?: string
          client_phone?: string
          created_at?: string
          id?: string
          price?: number
          product_id?: string | null
          product_name_ru?: string
          product_name_tg?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "personal_tools"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_upload_receipt: {
        Args: { _id: string; _token: string }
        Returns: boolean
      }
      create_booking: {
        Args: {
          _comment: string
          _date: string
          _name: string
          _phone: string
          _service: string
          _time: string
        }
        Returns: {
          amount: number
          booking_id: string
          expires: string
          requisites: string
          token: string
        }[]
      }
      create_catalog_booking: {
        Args: {
          _address?: string
          _comment?: string
          _date: string
          _home?: boolean
          _name: string
          _phone: string
          _services: string[]
          _time: string
        }
        Returns: {
          amount: number
          booking_id: string
          expires: string
          requisites: string
          token: string
        }[]
      }
      create_tool_order: {
        Args: { _name: string; _phone: string; _product: string }
        Returns: string
      }
      due_client_reminders: {
        Args: Record<PropertyKey, never>
        Returns: {
          booking_id: string
          booking_time: string
          chat_id: number
          days_since: number
          kind: string
          lang: string
          service_name: string
        }[]
      }
      expire_pending_bookings: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      extend_booking: {
        Args: { _id: string; _minutes: number }
        Returns: undefined
      }
      get_busy_intervals: {
        Args: { _date: string }
        Returns: {
          booking_time: string
          duration_minutes: number
        }[]
      }
      get_busy_slots: {
        Args: { _date: string }
        Returns: {
          booking_date: string
          booking_time: string
          status: string
        }[]
      }
      get_public_payment_info: {
        Args: Record<PropertyKey, never>
        Returns: {
          deposit_amount: number
          home_extra_minutes: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      normalize_phone: { Args: { _phone: string }; Returns: string }
      submit_payment: {
        Args: { _id: string; _path: string; _token: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "manager"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["admin", "manager"],
    },
  },
} as const
