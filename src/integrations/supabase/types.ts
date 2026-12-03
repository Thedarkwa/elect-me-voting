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
      admin_profiles: {
        Row: {
          auth_user_id: string
          created_at: string
          full_name: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          auth_user_id: string
          created_at?: string
          full_name?: string | null
          id?: string
        }
        Update: {
          auth_user_id?: string
          created_at?: string
          full_name?: string | null
          id?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
        }
        Relationships: []
      }
      ballots: {
        Row: {
          election_id: string
          id: string
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          election_id: string
          id?: string
          submitted_at?: string
        }
        Update: {
          election_id?: string
          id?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ballots_election_id_fkey"
            columns: ["election_id"]
            isOneToOne: false
            referencedRelation: "elections"
            referencedColumns: ["id"]
          },
        ]
      }
      candidates: {
        Row: {
          candidate_number: number | null
          full_name: string
          id: string
          manifesto: string | null
          photograph_url: string | null
          position_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          candidate_number?: number | null
          full_name: string
          id?: string
          manifesto?: string | null
          photograph_url?: string | null
          position_id: string
          status?: string
        }
        Update: {
          candidate_number?: number | null
          full_name?: string
          id?: string
          manifesto?: string | null
          photograph_url?: string | null
          position_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidates_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
        ]
      }
      elections: {
        Row: {
          created_at: string
          description: string | null
          end_time: string | null
          id: string
          results_published: boolean
          school_name: string | null
          start_time: string | null
          status: Database["public"]["Enums"]["election_status"]
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          end_time?: string | null
          id?: string
          results_published?: boolean
          school_name?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["election_status"]
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          end_time?: string | null
          id?: string
          results_published?: boolean
          school_name?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["election_status"]
          title?: string
        }
        Relationships: []
      }
      positions: {
        Row: {
          description: string | null
          display_order: number
          election_id: string
          id: string
          position_name: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          display_order?: number
          election_id: string
          id?: string
          position_name: string
        }
        Update: {
          description?: string | null
          display_order?: number
          election_id?: string
          id?: string
          position_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "positions_election_id_fkey"
            columns: ["election_id"]
            isOneToOne: false
            referencedRelation: "elections"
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
      verify_attempts: {
        Row: {
          client_key: string
          created_at: string
          id: number
          success: boolean
        }
        ComputedFields: never
        Insert: {
          client_key: string
          created_at?: string
          id?: number
          success: boolean
        }
        Update: {
          client_key?: string
          created_at?: string
          id?: number
          success?: boolean
        }
        Relationships: []
      }
      voter_codes: {
        Row: {
          code_hint: string | null
          election_id: string
          has_voted: boolean
          id: string
          issued_at: string
          label: string | null
          used_at: string | null
          voter_code_hash: string
        }
        ComputedFields: never
        Insert: {
          code_hint?: string | null
          election_id: string
          has_voted?: boolean
          id?: string
          issued_at?: string
          label?: string | null
          used_at?: string | null
          voter_code_hash: string
        }
        Update: {
          code_hint?: string | null
          election_id?: string
          has_voted?: boolean
          id?: string
          issued_at?: string
          label?: string | null
          used_at?: string | null
          voter_code_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "voter_codes_election_id_fkey"
            columns: ["election_id"]
            isOneToOne: false
            referencedRelation: "elections"
            referencedColumns: ["id"]
          },
        ]
      }
      votes: {
        Row: {
          ballot_id: string
          candidate_id: string
          id: string
          position_id: string
        }
        ComputedFields: never
        Insert: {
          ballot_id: string
          candidate_id: string
          id?: string
          position_id: string
        }
        Update: {
          ballot_id?: string
          candidate_id?: string
          id?: string
          position_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "votes_ballot_id_fkey"
            columns: ["ballot_id"]
            isOneToOne: false
            referencedRelation: "ballots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "votes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "votes_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _check_code: {
        Args: { _code: string }
        Returns: {
          code_id: string
          election_id: string
          err: string
        }[]
      }
      _client_key: { Args: Record<PropertyKey, never>; Returns: string }
      approve_election_admin: { Args: { _user_id: string }; Returns: undefined }
      election_admin_signup_open: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      election_results: {
        Args: { _election_id: string }
        Returns: {
          candidate_id: string
          position_id: string
          votes: number
        }[]
      }
      election_turnout: { Args: { _election_id: string }; Returns: Json }
      generate_voter_codes: {
        Args: { _count: number; _election_id: string; _prefix?: string }
        Returns: {
          code: string
          label: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hash_code: { Args: { _code: string }; Returns: string }
      list_election_accounts: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          is_admin: boolean
          registered_at: string
          user_id: string
        }[]
      }
      submit_ballot: {
        Args: { _code: string; _selections: Json }
        Returns: Json
      }
      verify_voter_code: { Args: { _code: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "user"
      election_status: "draft" | "open" | "paused" | "closed"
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
      app_role: ["admin", "user"],
      election_status: ["draft", "open", "paused", "closed"],
    },
  },
} as const
