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
    PostgrestVersion: "14.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      reorder_form_fields: {
        Args: {
          p_trip_group_id: string
          p_ordered_ids: string[]
        }
        Returns: undefined
      }
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      agencies: {
        Row: {
          created_at: string
          id: string
          name: string
          public_branding: Json
          slug: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          public_branding?: Json
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          public_branding?: Json
          slug?: string
        }
        Relationships: []
      }
      agency_members: {
        Row: {
          agency_id: string
          created_at: string
          role: string
          user_id: string
        }
        Insert: {
          agency_id: string
          created_at?: string
          role?: string
          user_id: string
        }
        Update: {
          agency_id?: string
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agency_members_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
        ]
      }
      form_fields: {
        Row: {
          created_at: string
          deleted_at: string | null
          help_text: string | null
          id: string
          is_required: boolean
          label: string
          options: Json | null
          placeholder: string | null
          sort_order: number
          trip_group_id: string
          type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          help_text?: string | null
          id?: string
          is_required?: boolean
          label: string
          options?: Json | null
          placeholder?: string | null
          sort_order: number
          trip_group_id: string
          type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          help_text?: string | null
          id?: string
          is_required?: boolean
          label?: string
          options?: Json | null
          placeholder?: string | null
          sort_order?: number
          trip_group_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_fields_trip_group_id_fkey"
            columns: ["trip_group_id"]
            isOneToOne: false
            referencedRelation: "trip_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          agency_id: string | null
          body: string
          category: string
          channel: Database["public"]["Enums"]["message_template_channel"]
          context: Database["public"]["Enums"]["message_template_context"]
          created_at: string
          description: string | null
          id: string
          is_system: boolean
          name: string
          sort_order: number
          status: Database["public"]["Enums"]["message_template_status"]
          updated_at: string
          variables: Json
        }
        Insert: {
          agency_id?: string | null
          body: string
          category?: string
          channel?: Database["public"]["Enums"]["message_template_channel"]
          context: Database["public"]["Enums"]["message_template_context"]
          created_at?: string
          description?: string | null
          id?: string
          is_system?: boolean
          name: string
          sort_order?: number
          status?: Database["public"]["Enums"]["message_template_status"]
          updated_at?: string
          variables?: Json
        }
        Update: {
          agency_id?: string | null
          body?: string
          category?: string
          channel?: Database["public"]["Enums"]["message_template_channel"]
          context?: Database["public"]["Enums"]["message_template_context"]
          created_at?: string
          description?: string | null
          id?: string
          is_system?: boolean
          name?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["message_template_status"]
          updated_at?: string
          variables?: Json
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_installments: {
        Row: {
          amount_cents: number
          due_date: string
          id: string
          notes: string | null
          paid_amount_cents: number | null
          paid_at: string | null
          paid_method: Database["public"]["Enums"]["payment_method"] | null
          payment_plan_id: string
          position: number
          receipt_url: string | null
          status: Database["public"]["Enums"]["payment_installment_status"]
        }
        Insert: {
          amount_cents: number
          due_date: string
          id?: string
          notes?: string | null
          paid_amount_cents?: number | null
          paid_at?: string | null
          paid_method?: Database["public"]["Enums"]["payment_method"] | null
          payment_plan_id: string
          position: number
          receipt_url?: string | null
          status?: Database["public"]["Enums"]["payment_installment_status"]
        }
        Update: {
          amount_cents?: number
          due_date?: string
          id?: string
          notes?: string | null
          paid_amount_cents?: number | null
          paid_at?: string | null
          paid_method?: Database["public"]["Enums"]["payment_method"] | null
          payment_plan_id?: string
          position?: number
          receipt_url?: string | null
          status?: Database["public"]["Enums"]["payment_installment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "payment_installments_payment_plan_id_fkey"
            columns: ["payment_plan_id"]
            isOneToOne: false
            referencedRelation: "payment_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_plans: {
        Row: {
          agency_id: string
          archived_at: string | null
          created_at: string
          created_by: string | null
          currency: string
          deposit_cents: number
          first_due_date: string
          id: string
          installment_count: number
          notes: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          submission_id: string
          total_cents: number
          traveler_id: string | null
          trip_group_id: string | null
        }
        Insert: {
          agency_id: string
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          deposit_cents?: number
          first_due_date: string
          id?: string
          installment_count: number
          notes?: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          submission_id: string
          total_cents: number
          traveler_id?: string | null
          trip_group_id?: string | null
        }
        Update: {
          agency_id?: string
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          deposit_cents?: number
          first_due_date?: string
          id?: string
          installment_count?: number
          notes?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          submission_id?: string
          total_cents?: number
          traveler_id?: string | null
          trip_group_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_plans_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_plans_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_plans_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "submission_current_state"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "payment_plans_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "trip_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_plans_traveler_id_fkey"
            columns: ["traveler_id"]
            isOneToOne: false
            referencedRelation: "travelers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_plans_trip_group_id_fkey"
            columns: ["trip_group_id"]
            isOneToOne: false
            referencedRelation: "trip_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
        }
        Insert: {
          created_at?: string
          full_name: string
          id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
        }
        Relationships: []
      }
      submission_status_history: {
        Row: {
          changed_at: string
          changed_by_user_id: string | null
          from_status: string | null
          id: string
          metadata: Json | null
          submission_id: string
          to_status: string
        }
        Insert: {
          changed_at?: string
          changed_by_user_id?: string | null
          from_status?: string | null
          id?: string
          metadata?: Json | null
          submission_id: string
          to_status: string
        }
        Update: {
          changed_at?: string
          changed_by_user_id?: string | null
          from_status?: string | null
          id?: string
          metadata?: Json | null
          submission_id?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_status_history_changed_by_user_id_fkey"
            columns: ["changed_by_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_status_history_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submission_current_state"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "submission_status_history_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "trip_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      travelers: {
        Row: {
          agency_id: string
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string
          updated_at: string
        }
        Insert: {
          agency_id: string
          created_at?: string
          email: string
          full_name: string
          id?: string
          phone: string
          updated_at?: string
        }
        Update: {
          agency_id?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "travelers_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_groups: {
        Row: {
          agency_id: string
          cover_image_url: string | null
          created_at: string
          currency: string
          deleted_at: string | null
          departure_date: string
          destination: string
          id: string
          interest_deadline: string | null
          name: string
          price_per_person_cents: number
          public_description: string | null
          return_date: string
          slug: string
          status: string
          total_spots: number
          updated_at: string
        }
        Insert: {
          agency_id: string
          cover_image_url?: string | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          departure_date: string
          destination: string
          id?: string
          interest_deadline?: string | null
          name: string
          price_per_person_cents: number
          public_description?: string | null
          return_date: string
          slug: string
          status?: string
          total_spots: number
          updated_at?: string
        }
        Update: {
          agency_id?: string
          cover_image_url?: string | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          departure_date?: string
          destination?: string
          id?: string
          interest_deadline?: string | null
          name?: string
          price_per_person_cents?: number
          public_description?: string | null
          return_date?: string
          slug?: string
          status?: string
          total_spots?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_groups_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_submissions: {
        Row: {
          created_at: string
          created_by_user_id: string | null
          custom_field_values: Json
          id: string
          notes: string | null
          party_size: number
          source: string
          status: string
          submitted_at: string
          traveler_id: string
          trip_group_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by_user_id?: string | null
          custom_field_values?: Json
          id?: string
          notes?: string | null
          party_size?: number
          source?: string
          status?: string
          submitted_at?: string
          traveler_id: string
          trip_group_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by_user_id?: string | null
          custom_field_values?: Json
          id?: string
          notes?: string | null
          party_size?: number
          source?: string
          status?: string
          submitted_at?: string
          traveler_id?: string
          trip_group_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_submissions_created_by_user_id_fkey"
            columns: ["created_by_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_submissions_traveler_id_fkey"
            columns: ["traveler_id"]
            isOneToOne: false
            referencedRelation: "travelers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_submissions_trip_group_id_fkey"
            columns: ["trip_group_id"]
            isOneToOne: false
            referencedRelation: "trip_groups"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      payment_installments_with_status: {
        Row: {
          amount_cents: number | null
          due_date: string | null
          effective_status: string | null
          id: string | null
          notes: string | null
          paid_amount_cents: number | null
          paid_at: string | null
          paid_method: Database["public"]["Enums"]["payment_method"] | null
          payment_plan_id: string | null
          position: number | null
          receipt_url: string | null
          status:
            | Database["public"]["Enums"]["payment_installment_status"]
            | null
        }
        Insert: {
          amount_cents?: number | null
          due_date?: string | null
          effective_status?: never
          id?: string | null
          notes?: string | null
          paid_amount_cents?: number | null
          paid_at?: string | null
          paid_method?: Database["public"]["Enums"]["payment_method"] | null
          payment_plan_id?: string | null
          position?: number | null
          receipt_url?: string | null
          status?:
            | Database["public"]["Enums"]["payment_installment_status"]
            | null
        }
        Update: {
          amount_cents?: number | null
          due_date?: string | null
          effective_status?: never
          id?: string | null
          notes?: string | null
          paid_amount_cents?: number | null
          paid_at?: string | null
          paid_method?: Database["public"]["Enums"]["payment_method"] | null
          payment_plan_id?: string | null
          position?: number | null
          receipt_url?: string | null
          status?:
            | Database["public"]["Enums"]["payment_installment_status"]
            | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_installments_payment_plan_id_fkey"
            columns: ["payment_plan_id"]
            isOneToOne: false
            referencedRelation: "payment_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_current_state: {
        Row: {
          agency_id: string | null
          last_transition_at: string | null
          metadata: Json | null
          party_size: number | null
          status: string | null
          submission_id: string | null
          submitted_at: string | null
          trip_group_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_groups_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_submissions_trip_group_id_fkey"
            columns: ["trip_group_id"]
            isOneToOne: false
            referencedRelation: "trip_groups"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      create_agency_for_user: {
        Args: {
          p_agency_name: string
          p_agency_slug: string
          p_full_name: string
        }
        Returns: string
      }
      get_my_agency_ids: {
        Args: never
        Returns: {
          agency_id: string
          role: string
        }[]
      }
      list_won_submissions_without_active_plan: {
        Args: {
          p_agency_id: string
          p_limit?: number
        }
        Returns: {
          id: string
          trip_group_id: string
          traveler_id: string
          status: string
          submitted_at: string
          traveler_full_name: string | null
          trip_group_name: string | null
        }[]
      }
      overdue_installment_totals: {
        Args: {
          p_agency_id: string
        }
        Returns: {
          count: number
          amount_cents: number
        }[]
      }
      submit_public_interest: {
        Args: { p_agency_slug: string; p_payload: Json; p_trip_slug: string }
        Returns: string
      }
      transition_submission_status: {
        Args: { p_metadata: Json; p_submission_id: string; p_to_status: string }
        Returns: undefined
      }
      transition_to_won_with_payment_plan: {
        Args: {
          p_installments: Json
          p_metadata: Json
          p_plan: Json
          p_submission_id: string
          p_user_id: string
        }
        Returns: string
      }
      unmark_installment_as_paid: {
        Args: {
          p_installment_id: string
          p_agency_id: string
          p_user_id: string
          p_reason: string
        }
        Returns: undefined
      }
    }
    Enums: {
      message_template_channel: "whatsapp" | "sms" | "push" | "email"
      message_template_context: "lead" | "cobranca"
      message_template_status: "draft" | "published"
      payment_installment_status: "pending" | "paid" | "canceled"
      payment_method:
        | "pix"
        | "credit_card"
        | "boleto"
        | "transfer"
        | "cash"
        | "other"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      message_template_channel: ["whatsapp", "sms", "push", "email"],
      message_template_context: ["lead", "cobranca"],
      message_template_status: ["draft", "published"],
      payment_installment_status: ["pending", "paid", "canceled"],
      payment_method: [
        "pix",
        "credit_card",
        "boleto",
        "transfer",
        "cash",
        "other",
      ],
    },
  },
} as const
