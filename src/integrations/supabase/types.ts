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
      os_commercial_requests: {
        Row: {
          request_id: string
          service_order_id: string
          user_id: string
          payload: Json
          result: Json
          created_at: string
        }
        Insert: {
          request_id: string
          service_order_id: string
          user_id: string
          payload: Json
          result: Json
          created_at?: string
        }
        Update: {
          request_id?: string
          service_order_id?: string
          user_id?: string
          payload?: Json
          result?: Json
          created_at?: string
        }
        Relationships: []
      }

      os_remote_signature_requests: {
        Row: {
          canceled_at: string | null
          company_id: string
          created_at: string
          created_by: string | null
          equipment_id: string | null
          expires_at: string
          id: string
          label: string | null
          question_id: string | null
          service_order_id: string
          signed_at: string | null
          signer_ip: string | null
          signer_name: string | null
          signer_user_agent: string | null
          status: string
          target: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          canceled_at?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          equipment_id?: string | null
          expires_at: string
          id?: string
          label?: string | null
          question_id?: string | null
          service_order_id: string
          signed_at?: string | null
          signer_ip?: string | null
          signer_name?: string | null
          signer_user_agent?: string | null
          status?: string
          target: string
          token_hash: string
        }
        Update: {
          canceled_at?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          equipment_id?: string | null
          expires_at?: string
          id?: string
          label?: string | null
          question_id?: string | null
          service_order_id?: string
          signed_at?: string | null
          signer_ip?: string | null
          signer_name?: string | null
          signer_user_agent?: string | null
          status?: string
          target?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "os_remote_signature_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_remote_signature_requests_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "form_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_remote_signature_requests_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "os_remote_signature_requests_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_financial_requests: {
        Row: {
          request_id: string
          quote_id: string
          user_id: string
          payload: Json
          result: Json
          created_at: string
        }
        Insert: {
          request_id: string
          quote_id: string
          user_id: string
          payload: Json
          result: Json
          created_at?: string
        }
        Update: {
          request_id?: string
          quote_id?: string
          user_id?: string
          payload?: Json
          result?: Json
          created_at?: string
        }
        Relationships: []
      }

      os_charge_reservations: {
        Row: {
          origin_id: string
          company_id: string
          request_id: string
          source_type: string
          source_id: string
          created_at: string
        }
        Insert: {
          origin_id: string
          company_id: string
          request_id: string
          source_type: string
          source_id: string
          created_at?: string
        }
        Update: {
          origin_id?: string
          company_id?: string
          request_id?: string
          source_type?: string
          source_id?: string
          created_at?: string
        }
        Relationships: []
      }

      catalog_model_favorites: {
        Row: { user_id: string; company_id: string; model_id: string; is_favorite: boolean; revision: number; last_operation_id: string; updated_at: string }
        Insert: { user_id: string; company_id: string; model_id: string; is_favorite: boolean; revision: number; last_operation_id: string; updated_at?: string }
        Update: { user_id?: string; company_id?: string; model_id?: string; is_favorite?: boolean; revision?: number; last_operation_id?: string; updated_at?: string }
        Relationships: [{ foreignKeyName: "catalog_model_favorites_company_id_fkey"; columns: ["company_id"]; isOneToOne: false; referencedRelation: "companies"; referencedColumns: ["id"] }]
      }
      admin_cash_flow_plans: {
        Row: { id: string; direction: string; description: string; amount: number; due_date: string; status: string; ledger_id: string | null; created_by: string; created_at: string }
        Insert: { id?: string; direction: string; description: string; amount: number; due_date: string; status?: string; ledger_id?: string | null; created_by?: string; created_at?: string }
        Update: { direction?: string; description?: string; amount?: number; due_date?: string; status?: string; ledger_id?: string | null }
        Relationships: []
      }


      active_sessions: {
        Row: {
          created_at: string | null
          device_info: string | null
          id: string
          last_activity: string | null
          session_token: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          device_info?: string | null
          id?: string
          last_activity?: string | null
          session_token: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_info?: string | null
          id?: string
          last_activity?: string | null
          session_token?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_crm_checklist_templates: {
        Row: {
          created_at: string
          id: string
          items: Json
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          items?: Json
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          items?: Json
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_crm_labels: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_crm_pipelines: {
        Row: {
          color: string
          created_at: string
          id: string
          is_default: boolean
          name: string
          position: number
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
          position?: number
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          position?: number
          updated_at?: string
        }
        Relationships: []
      }
      admin_crm_stages: {
        Row: {
          color: string
          created_at: string
          icon: string | null
          id: string
          is_lost: boolean
          is_won: boolean
          name: string
          pipeline_id: string
          position: number
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          icon?: string | null
          id?: string
          is_lost?: boolean
          is_won?: boolean
          name: string
          pipeline_id: string
          position?: number
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          icon?: string | null
          id?: string
          is_lost?: boolean
          is_won?: boolean
          name?: string
          pipeline_id?: string
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_crm_stages_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "admin_crm_pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_financial_categories: {
        Row: {
          dre_bucket: string | null
          affects_result: boolean | null

          color: string
          created_at: string
          icon: string | null
          id: string
          is_active: boolean
          is_system: boolean
          label: string
          name: string
          sort_order: number
          type: string
          updated_at: string
        }
        Insert: {
          dre_bucket?: string | null
          affects_result?: boolean | null

          color?: string
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          is_system?: boolean
          label: string
          name: string
          sort_order?: number
          type: string
          updated_at?: string
        }
        Update: {
          dre_bucket?: string | null
          affects_result?: boolean | null

          color?: string
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          is_system?: boolean
          label?: string
          name?: string
          sort_order?: number
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_financial_transactions: {
        Row: {
          manual_request_id: string | null
          manual_awaiting_asaas: boolean
          amount: number
          asaas_transaction_id: string | null
          category: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          notes: string | null
          reference_id: string | null
          reference_type: string | null
          transaction_date: string
          type: string
        }
        Insert: {
          manual_request_id?: string | null
          manual_awaiting_asaas?: boolean
          amount?: number
          asaas_transaction_id?: string | null
          category?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          notes?: string | null
          reference_id?: string | null
          reference_type?: string | null
          transaction_date?: string
          type: string
        }
        Update: {
          manual_request_id?: string | null
          manual_awaiting_asaas?: boolean
          amount?: number
          asaas_transaction_id?: string | null
          category?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          notes?: string | null
          reference_id?: string | null
          reference_type?: string | null
          transaction_date?: string
          type?: string
        }
        Relationships: []
      }
      admin_lead_assignees: {
        Row: {
          created_at: string
          is_primary: boolean
          lead_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          is_primary?: boolean
          lead_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          is_primary?: boolean
          lead_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_lead_assignees_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "admin_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_lead_interactions: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          interaction_type: string
          lead_id: string
          next_action: string | null
          next_action_date: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          interaction_type: string
          lead_id: string
          next_action?: string | null
          next_action_date?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          interaction_type?: string
          lead_id?: string
          next_action?: string | null
          next_action_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_lead_interactions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "admin_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_leads: {
        Row: {
          company_name: string | null
          contact_name: string | null
          created_at: string
          created_by: string | null
          crm_checklists: Json
          crm_label_ids: string[]
          email: string | null
          expected_close_date: string | null
          id: string
          loss_reason: string | null
          notes: string | null
          phone: string | null
          pipeline_id: string
          probability: number | null
          responsible_id: string | null
          segment: string | null
          segments: string[]
          source: string | null
          stage_id: string | null
          title: string
          updated_at: string
          value: number | null
        }
        Insert: {
          company_name?: string | null
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          crm_checklists?: Json
          crm_label_ids?: string[]
          email?: string | null
          expected_close_date?: string | null
          id?: string
          loss_reason?: string | null
          notes?: string | null
          phone?: string | null
          pipeline_id: string
          probability?: number | null
          responsible_id?: string | null
          segment?: string | null
          segments?: string[]
          source?: string | null
          stage_id?: string | null
          title: string
          updated_at?: string
          value?: number | null
        }
        Update: {
          company_name?: string | null
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          crm_checklists?: Json
          crm_label_ids?: string[]
          email?: string | null
          expected_close_date?: string | null
          id?: string
          loss_reason?: string | null
          notes?: string | null
          phone?: string | null
          pipeline_id?: string
          probability?: number | null
          responsible_id?: string | null
          segment?: string | null
          segments?: string[]
          source?: string | null
          stage_id?: string | null
          title?: string
          updated_at?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_leads_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "admin_crm_pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_leads_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "admin_crm_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_notice_dismissals: {
        Row: {
          dismissed_at: string
          notice_id: string
          user_id: string
        }
        Insert: {
          dismissed_at?: string
          notice_id: string
          user_id: string
        }
        Update: {
          dismissed_at?: string
          notice_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_notice_dismissals_notice_id_fkey"
            columns: ["notice_id"]
            isOneToOne: false
            referencedRelation: "admin_notices"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_notices: {
        Row: {
          action_label: string | null
          action_url: string | null
          created_at: string
          created_by: string | null
          ends_at: string | null
          id: string
          is_active: boolean
          is_dismissible: boolean
          message: string
          scope: string
          starts_at: string | null
          target_audience: string
          target_ids: string[]
          title: string
          updated_at: string
          variant: string
        }
        Insert: {
          action_label?: string | null
          action_url?: string | null
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          is_dismissible?: boolean
          message: string
          scope?: string
          starts_at?: string | null
          target_audience?: string
          target_ids?: string[]
          title: string
          updated_at?: string
          variant?: string
        }
        Update: {
          action_label?: string | null
          action_url?: string | null
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          is_dismissible?: boolean
          message?: string
          scope?: string
          starts_at?: string | null
          target_audience?: string
          target_ids?: string[]
          title?: string
          updated_at?: string
          variant?: string
        }
        Relationships: []
      }
      admin_notifications: {
        Row: {
          created_at: string
          data: Json | null
          id: string
          is_read: boolean
          message: string | null
          target_user_id: string | null
          title: string | null
          type: string
        }
        Insert: {
          created_at?: string
          data?: Json | null
          id?: string
          is_read?: boolean
          message?: string | null
          target_user_id?: string | null
          title?: string | null
          type: string
        }
        Update: {
          created_at?: string
          data?: Json | null
          id?: string
          is_read?: boolean
          message?: string | null
          target_user_id?: string | null
          title?: string | null
          type?: string
        }
        Relationships: []
      }
      admin_nps_responses: {
        Row: {
          company_id: string
          feedback: string | null
          id: string
          is_enjoying: boolean
          responded_at: string
          score: number
          survey_id: string
          user_id: string
        }
        Insert: {
          company_id: string
          feedback?: string | null
          id?: string
          is_enjoying: boolean
          responded_at?: string
          score: number
          survey_id: string
          user_id: string
        }
        Update: {
          company_id?: string
          feedback?: string | null
          id?: string
          is_enjoying?: boolean
          responded_at?: string
          score?: number
          survey_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_nps_responses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_nps_responses_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "admin_nps_surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_nps_surveys: {
        Row: {
          audience_snapshot: Json
          created_at: string
          created_by: string | null
          description: string | null
          ends_at: string | null
          enjoyment_question: string
          feedback_prompt: string | null
          google_review_min_score: number | null
          google_review_url: string | null
          id: string
          is_active: boolean
          recommendation_question: string
          starts_at: string | null
          target_audience: string
          target_company_ids: string[]
          title: string
          trigger: string
          updated_at: string
        }
        Insert: {
          audience_snapshot?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          enjoyment_question?: string
          feedback_prompt?: string | null
          google_review_min_score?: number | null
          google_review_url?: string | null
          id?: string
          is_active?: boolean
          recommendation_question?: string
          starts_at?: string | null
          target_audience?: string
          target_company_ids?: string[]
          title: string
          trigger?: string
          updated_at?: string
        }
        Update: {
          audience_snapshot?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          enjoyment_question?: string
          feedback_prompt?: string | null
          google_review_min_score?: number | null
          google_review_url?: string | null
          id?: string
          is_active?: boolean
          recommendation_question?: string
          starts_at?: string | null
          target_audience?: string
          target_company_ids?: string[]
          title?: string
          trigger?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_permissions: {
        Row: {
          created_at: string
          id: string
          permission: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          permission: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          permission?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_tasks: {
        Row: {
          assigned_to: string | null
          automation_key: string | null
          company_id: string | null
          completed_by: string | null
          created_at: string
          created_by: string | null
          crm_lead_id: string | null
          description: string | null
          due_date: string | null
          followup_step: number | null
          id: string
          observation: string | null
          priority: Database["public"]["Enums"]["admin_task_priority"]
          resolved_at: string | null
          status: Database["public"]["Enums"]["admin_task_status"]
          title: string
          type: Database["public"]["Enums"]["admin_task_type"]
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          automation_key?: string | null
          company_id?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          crm_lead_id?: string | null
          description?: string | null
          due_date?: string | null
          followup_step?: number | null
          id?: string
          observation?: string | null
          priority?: Database["public"]["Enums"]["admin_task_priority"]
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["admin_task_status"]
          title: string
          type?: Database["public"]["Enums"]["admin_task_type"]
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          automation_key?: string | null
          company_id?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          crm_lead_id?: string | null
          description?: string | null
          due_date?: string | null
          followup_step?: number | null
          id?: string
          observation?: string | null
          priority?: Database["public"]["Enums"]["admin_task_priority"]
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["admin_task_status"]
          title?: string
          type?: Database["public"]["Enums"]["admin_task_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_tasks_crm_lead_id_fkey"
            columns: ["crm_lead_id"]
            isOneToOne: false
            referencedRelation: "admin_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_commissions: {
        Row: {
          affiliate_id: string
          affiliate_payment_id: string | null
          base_amount: number
          commission_amount: number
          company_id: string | null
          company_payment_id: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: string
          pct_applied: number
          reference_month: string | null
          status: string
        }
        Insert: {
          affiliate_id: string
          affiliate_payment_id?: string | null
          base_amount: number
          commission_amount: number
          company_id?: string | null
          company_payment_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          pct_applied: number
          reference_month?: string | null
          status?: string
        }
        Update: {
          affiliate_id?: string
          affiliate_payment_id?: string | null
          base_amount?: number
          commission_amount?: number
          company_id?: string | null
          company_payment_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          pct_applied?: number
          reference_month?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_commissions_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_affiliate_payment_id_fkey"
            columns: ["affiliate_payment_id"]
            isOneToOne: false
            referencedRelation: "affiliate_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_company_payment_id_fkey"
            columns: ["company_payment_id"]
            isOneToOne: false
            referencedRelation: "company_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_payments: {
        Row: {
          admin_transaction_id: string | null
          affiliate_id: string
          created_at: string
          created_by: string | null
          id: string
          paid_at: string
          payment_method: string | null
          reference_month: string | null
          total_amount: number
        }
        Insert: {
          admin_transaction_id?: string | null
          affiliate_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          paid_at?: string
          payment_method?: string | null
          reference_month?: string | null
          total_amount: number
        }
        Update: {
          admin_transaction_id?: string | null
          affiliate_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          paid_at?: string
          payment_method?: string | null
          reference_month?: string | null
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_payments_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliates: {
        Row: {
          created_at: string
          created_by: string | null
          email: string | null
          first_payment_pct: number
          id: string
          is_active: boolean
          name: string
          notes: string | null
          phone: string | null
          recurring_months: number | null
          recurring_pct: number
          slug: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          email?: string | null
          first_payment_pct?: number
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          recurring_months?: number | null
          recurring_pct?: number
          slug?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string | null
          first_payment_pct?: number
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          recurring_months?: number | null
          recurring_pct?: number
          slug?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      api_key_manager_rate_limit_buckets: {
        Row: {
          expires_at: string
          ip_hash: string
          request_count: number
          route: string
          updated_at: string
          user_id: string
          window_started_at: string
        }
        Insert: {
          expires_at?: string
          ip_hash: string
          request_count?: number
          route: string
          updated_at?: string
          user_id: string
          window_started_at: string
        }
        Update: {
          expires_at?: string
          ip_hash?: string
          request_count?: number
          route?: string
          updated_at?: string
          user_id?: string
          window_started_at?: string
        }
        Relationships: []
      }
      app_feature_flags: {
        Row: {
          company_allowlist: string[]
          contract_allowlist: string[]
          enabled: boolean
          key: string
          updated_at: string
        }
        Insert: {
          company_allowlist?: string[]
          contract_allowlist?: string[]
          enabled?: boolean
          key: string
          updated_at?: string
        }
        Update: {
          company_allowlist?: string[]
          contract_allowlist?: string[]
          enabled?: boolean
          key?: string
          updated_at?: string
        }
        Relationships: []
      }
      bank_statement_entries: {
        Row: {
          account_id: string
          amount: number
          company_id: string
          created_at: string
          dedup_key: string
          effective_amount: number | null
          fitid: string | null
          id: string
          import_id: string
          memo: string | null
          name: string | null
          posted_at: string
          sign_flipped: boolean
          sign_flipped_at: string | null
          sign_flipped_by: string | null
          sign_suspect: boolean
          status: string
          trn_type: string | null
        }
        Insert: {
          account_id: string
          amount: number
          company_id: string
          created_at?: string
          dedup_key: string
          effective_amount?: number | null
          fitid?: string | null
          id?: string
          import_id: string
          memo?: string | null
          name?: string | null
          posted_at: string
          sign_flipped?: boolean
          sign_flipped_at?: string | null
          sign_flipped_by?: string | null
          sign_suspect?: boolean
          status?: string
          trn_type?: string | null
        }
        Update: {
          account_id?: string
          amount?: number
          company_id?: string
          created_at?: string
          dedup_key?: string
          effective_amount?: number | null
          fitid?: string | null
          id?: string
          import_id?: string
          memo?: string | null
          name?: string | null
          posted_at?: string
          sign_flipped?: boolean
          sign_flipped_at?: string | null
          sign_flipped_by?: string | null
          sign_suspect?: boolean
          status?: string
          trn_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_statement_entries_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_statement_entries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_statement_entries_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "bank_statement_imports"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_statement_imports: {
        Row: {
          account_id: string
          acct_id: string | null
          bank_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          entry_count: number
          file_hash: string
          file_name: string | null
          finalized_at: string | null
          finalized_by: string | null
          id: string
          kind: string
          ledger_balance: number | null
          ledger_balance_date: string | null
          opening_balance: number
          period_end: string | null
          period_start: string | null
          reopen_count: number
          reopened_at: string | null
          reopened_by: string | null
          status: string
        }
        Insert: {
          account_id: string
          acct_id?: string | null
          bank_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          entry_count?: number
          file_hash: string
          file_name?: string | null
          finalized_at?: string | null
          finalized_by?: string | null
          id?: string
          kind?: string
          ledger_balance?: number | null
          ledger_balance_date?: string | null
          opening_balance?: number
          period_end?: string | null
          period_start?: string | null
          reopen_count?: number
          reopened_at?: string | null
          reopened_by?: string | null
          status?: string
        }
        Update: {
          account_id?: string
          acct_id?: string | null
          bank_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          entry_count?: number
          file_hash?: string
          file_name?: string | null
          finalized_at?: string | null
          finalized_by?: string | null
          id?: string
          kind?: string
          ledger_balance?: number | null
          ledger_balance_date?: string | null
          opening_balance?: number
          period_end?: string | null
          period_start?: string | null
          reopen_count?: number
          reopened_at?: string | null
          reopened_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_statement_imports_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_statement_imports_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_categories: {
        Row: {
          color: string | null
          created_at: string
          id: string
          locale: string
          name: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          locale?: string
          name: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          locale?: string
          name?: string
        }
        Relationships: []
      }
      blog_post_comments: {
        Row: {
          author_name: string
          content: string
          created_at: string
          id: string
          is_approved: boolean
          post_id: string
        }
        Insert: {
          author_name: string
          content: string
          created_at?: string
          id?: string
          is_approved?: boolean
          post_id: string
        }
        Update: {
          author_name?: string
          content?: string
          created_at?: string
          id?: string
          is_approved?: boolean
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          session_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          session_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_posts: {
        Row: {
          author_id: string | null
          author_name: string | null
          category: string | null
          comments_count: number | null
          content: string | null
          cover_image_url: string | null
          created_at: string
          excerpt: string | null
          id: string
          likes_count: number | null
          locale: string
          meta_description: string | null
          meta_title: string | null
          published_at: string | null
          slug: string
          status: string
          tags: string[] | null
          title: string
          translation_group: string
          updated_at: string
          view_count: number | null
        }
        Insert: {
          author_id?: string | null
          author_name?: string | null
          category?: string | null
          comments_count?: number | null
          content?: string | null
          cover_image_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          likes_count?: number | null
          locale?: string
          meta_description?: string | null
          meta_title?: string | null
          published_at?: string | null
          slug: string
          status?: string
          tags?: string[] | null
          title: string
          translation_group?: string
          updated_at?: string
          view_count?: number | null
        }
        Update: {
          author_id?: string | null
          author_name?: string | null
          category?: string | null
          comments_count?: number | null
          content?: string | null
          cover_image_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          likes_count?: number | null
          locale?: string
          meta_description?: string | null
          meta_title?: string | null
          published_at?: string | null
          slug?: string
          status?: string
          tags?: string[] | null
          title?: string
          translation_group?: string
          updated_at?: string
          view_count?: number | null
        }
        Relationships: []
      }
      booking_reservations: {
        Row: {
          cancelled_at: string | null
          company_id: string
          conflict_enforced: boolean
          created_at: string
          id: string
          integration_id: string | null
          key_id: string | null
          override_id: string | null
          resource_id: string
          resource_type: string
          service_order_id: string
          slot: unknown
          slot_index: number
          source: string
          status: string
          updated_at: string
        }
        Insert: {
          cancelled_at?: string | null
          company_id: string
          conflict_enforced?: boolean
          created_at?: string
          id?: string
          integration_id?: string | null
          key_id?: string | null
          override_id?: string | null
          resource_id: string
          resource_type: string
          service_order_id: string
          slot: unknown
          slot_index?: number
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          cancelled_at?: string | null
          company_id?: string
          conflict_enforced?: boolean
          created_at?: string
          id?: string
          integration_id?: string | null
          key_id?: string | null
          override_id?: string | null
          resource_id?: string
          resource_type?: string
          service_order_id?: string
          slot?: unknown
          slot_index?: number
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_reservations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_reservations_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "public_api_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_reservations_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "public_api_keys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_reservations_override_id_fkey"
            columns: ["override_id"]
            isOneToOne: false
            referencedRelation: "schedule_conflict_overrides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_reservations_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "booking_reservations_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          business_core: string
          business_core_version: number
          acquisition_attribution: Json | null
          address: string | null
          address_number: string | null
          affiliate_id: string | null
          asaas_customer_id: string | null
          asaas_subscription_id: string | null
          billing_cycle: string | null
          billing_email: string | null
          billing_notifications_enabled: boolean
          city: string | null
          cnpj: string | null
          complement: string | null
          contact_name: string | null
          created_at: string | null
          creation_completed_at: string | null
          creation_idempotency_key: string | null
          creation_requested_by: string | null
          custom_price: number | null
          custom_price_months: number | null
          custom_price_payments_made: number
          custom_price_permanent: boolean
          email: string | null
          extra_users: number | null
          ibge_municipality_code: string | null
          id: string
          is_demo: boolean
          is_internal_account: boolean
          is_self_service: boolean
          lead_worked_at: string | null
          lead_worked_by: string | null
          learning_onboarding_started_at: string | null
          logo_url: string | null
          ltv: number
          max_users: number | null
          name: string
          neighborhood: string | null
          nfse_tier: number
          notes: string | null
          origin: string | null
          payment_lock_bypass: boolean
          payment_method: string | null
          pending_billing_cycle: string | null
          pending_max_users: number | null
          pending_modules: Json | null
          pending_nfse_tier: number | null
          pending_plan_code: string | null
          pending_subscription_value: number | null
          pending_whatsapp_tier: number | null
          phone: string | null
          plan_locked: boolean
          ponto_kiosk_slug: string | null
          pricing_adjustment_source: string | null
          salesperson_id: string | null
          sdr_id: string | null
          segment: string | null
          segments: string[]
          state: string | null
          street_number: string | null
          subscription_card_brand: string | null
          subscription_card_last4: string | null
          subscription_card_updated_at: string | null
          subscription_expires_at: string | null
          subscription_plan: string | null
          subscription_status: string
          subscription_value: number | null
          trial_days: number | null
          updated_at: string | null
          whatsapp_tier: number
          zip_code: string | null
        }
        Insert: {
          business_core?: string
          business_core_version?: number
          acquisition_attribution?: Json | null
          address?: string | null
          address_number?: string | null
          affiliate_id?: string | null
          asaas_customer_id?: string | null
          asaas_subscription_id?: string | null
          billing_cycle?: string | null
          billing_email?: string | null
          billing_notifications_enabled?: boolean
          city?: string | null
          cnpj?: string | null
          complement?: string | null
          contact_name?: string | null
          created_at?: string | null
          creation_completed_at?: string | null
          creation_idempotency_key?: string | null
          creation_requested_by?: string | null
          custom_price?: number | null
          custom_price_months?: number | null
          custom_price_payments_made?: number
          custom_price_permanent?: boolean
          email?: string | null
          extra_users?: number | null
          ibge_municipality_code?: string | null
          id?: string
          is_demo?: boolean
          is_internal_account?: boolean
          is_self_service?: boolean
          lead_worked_at?: string | null
          lead_worked_by?: string | null
          learning_onboarding_started_at?: string | null
          logo_url?: string | null
          ltv?: number
          max_users?: number | null
          name: string
          neighborhood?: string | null
          nfse_tier?: number
          notes?: string | null
          origin?: string | null
          payment_lock_bypass?: boolean
          payment_method?: string | null
          pending_billing_cycle?: string | null
          pending_max_users?: number | null
          pending_modules?: Json | null
          pending_nfse_tier?: number | null
          pending_plan_code?: string | null
          pending_subscription_value?: number | null
          pending_whatsapp_tier?: number | null
          phone?: string | null
          plan_locked?: boolean
          ponto_kiosk_slug?: string | null
          pricing_adjustment_source?: string | null
          salesperson_id?: string | null
          sdr_id?: string | null
          segment?: string | null
          segments?: string[]
          state?: string | null
          street_number?: string | null
          subscription_card_brand?: string | null
          subscription_card_last4?: string | null
          subscription_card_updated_at?: string | null
          subscription_expires_at?: string | null
          subscription_plan?: string | null
          subscription_status?: string
          subscription_value?: number | null
          trial_days?: number | null
          updated_at?: string | null
          whatsapp_tier?: number
          zip_code?: string | null
        }
        Update: {
          business_core?: string
          business_core_version?: number
          acquisition_attribution?: Json | null
          address?: string | null
          address_number?: string | null
          affiliate_id?: string | null
          asaas_customer_id?: string | null
          asaas_subscription_id?: string | null
          billing_cycle?: string | null
          billing_email?: string | null
          billing_notifications_enabled?: boolean
          city?: string | null
          cnpj?: string | null
          complement?: string | null
          contact_name?: string | null
          created_at?: string | null
          creation_completed_at?: string | null
          creation_idempotency_key?: string | null
          creation_requested_by?: string | null
          custom_price?: number | null
          custom_price_months?: number | null
          custom_price_payments_made?: number
          custom_price_permanent?: boolean
          email?: string | null
          extra_users?: number | null
          ibge_municipality_code?: string | null
          id?: string
          is_demo?: boolean
          is_internal_account?: boolean
          is_self_service?: boolean
          lead_worked_at?: string | null
          lead_worked_by?: string | null
          learning_onboarding_started_at?: string | null
          logo_url?: string | null
          ltv?: number
          max_users?: number | null
          name?: string
          neighborhood?: string | null
          nfse_tier?: number
          notes?: string | null
          origin?: string | null
          payment_lock_bypass?: boolean
          payment_method?: string | null
          pending_billing_cycle?: string | null
          pending_max_users?: number | null
          pending_modules?: Json | null
          pending_nfse_tier?: number | null
          pending_plan_code?: string | null
          pending_subscription_value?: number | null
          pending_whatsapp_tier?: number | null
          phone?: string | null
          plan_locked?: boolean
          ponto_kiosk_slug?: string | null
          pricing_adjustment_source?: string | null
          salesperson_id?: string | null
          sdr_id?: string | null
          segment?: string | null
          segments?: string[]
          state?: string | null
          street_number?: string | null
          subscription_card_brand?: string | null
          subscription_card_last4?: string | null
          subscription_card_updated_at?: string | null
          subscription_expires_at?: string | null
          subscription_plan?: string | null
          subscription_status?: string
          subscription_value?: number | null
          trial_days?: number | null
          updated_at?: string | null
          whatsapp_tier?: number
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "companies_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companies_nfse_tier_fkey"
            columns: ["nfse_tier"]
            isOneToOne: false
            referencedRelation: "nfse_tiers"
            referencedColumns: ["tier"]
          },
          {
            foreignKeyName: "companies_salesperson_id_fkey"
            columns: ["salesperson_id"]
            isOneToOne: false
            referencedRelation: "salespeople"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companies_salesperson_id_fkey"
            columns: ["salesperson_id"]
            isOneToOne: false
            referencedRelation: "salespeople_basic"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companies_sdr_id_fkey"
            columns: ["sdr_id"]
            isOneToOne: false
            referencedRelation: "salespeople"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companies_sdr_id_fkey"
            columns: ["sdr_id"]
            isOneToOne: false
            referencedRelation: "salespeople_basic"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companies_whatsapp_tier_fkey"
            columns: ["whatsapp_tier"]
            isOneToOne: false
            referencedRelation: "whatsapp_tiers"
            referencedColumns: ["tier"]
          },
        ]
      }
      company_dre_settings: {
        Row: {
          company_id: string
          default_profile_id: string | null
          mode: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          company_id: string
          default_profile_id?: string | null
          mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          default_profile_id?: string | null
          mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_dre_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_dre_settings_default_profile_fkey"
            columns: ["default_profile_id", "company_id"]
            isOneToOne: false
            referencedRelation: "dre_layout_profiles"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      company_fiscal_settings: {
        Row: {
          apelido: string | null
          ativo: boolean
          bairro: string | null
          cativ_sn: string | null
          cep: string | null
          certificado_algoritmo: string | null
          certificado_dek_envelopada: string | null
          certificado_nonce: string | null
          certificado_ref: string | null
          certificado_senha_cifrada: string | null
          certificate_expires_at: string | null
          cidade: string | null
          cnpj: string | null
          codigo_nbs_default: string | null
          codigo_servico_default: string | null
          company_id: string
          complemento: string | null
          created_at: string | null
          dfe_nfe_ativado_em: string | null
          dfe_nfe_ativo: boolean
          dfe_nfse_ativado_em: string | null
          dfe_nfse_ativo: boolean
          email: string | null
          fiscal_ambiente: string
          fisqal_certificate_id: string | null
          fisqal_company_id: string | null
          ibscbs_regime_regular_inicio: string | null
          ibscbs_regime_regular_renuncia: string | null
          ibscbs_regime_regular_respondido_em: string | null
          ibscbs_regime_regular_resposta: string | null
          id: string
          inscricao_estadual: string | null
          inscricao_municipal: string | null
          is_default: boolean
          iss_aliquota: number | null
          item_lc116: string | null
          logradouro: string | null
          municipio_ibge: string | null
          nfse_ibscbs_ativo: boolean
          nfse_ibscbs_cclasstrib: string | null
          nfse_ibscbs_cindop: string | null
          nfse_ibscbs_cst: string | null
          nfse_ibscbs_inddest: string
          nfse_ibscbs_indfinal: string
          nome_fantasia: string | null
          numero: string | null
          percentual_trib_sn: number | null
          pode_emitir: boolean
          provedor: string
          razao_social: string | null
          reg_ap_trib_sn: string
          regime_tributario: string | null
          serie_dps: string | null
          simples_cbs_percentual: number | null
          simples_ibs_percentual: number | null
          telefone: string | null
          uf: string | null
          ultimo_numero_dps: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          apelido?: string | null
          ativo?: boolean
          bairro?: string | null
          cativ_sn?: string | null
          cep?: string | null
          certificado_algoritmo?: string | null
          certificado_dek_envelopada?: string | null
          certificado_nonce?: string | null
          certificado_ref?: string | null
          certificado_senha_cifrada?: string | null
          certificate_expires_at?: string | null
          cidade?: string | null
          cnpj?: string | null
          codigo_nbs_default?: string | null
          codigo_servico_default?: string | null
          company_id: string
          complemento?: string | null
          created_at?: string | null
          dfe_nfe_ativado_em?: string | null
          dfe_nfe_ativo?: boolean
          dfe_nfse_ativado_em?: string | null
          dfe_nfse_ativo?: boolean
          email?: string | null
          fiscal_ambiente?: string
          fisqal_certificate_id?: string | null
          fisqal_company_id?: string | null
          ibscbs_regime_regular_inicio?: string | null
          ibscbs_regime_regular_renuncia?: string | null
          ibscbs_regime_regular_respondido_em?: string | null
          ibscbs_regime_regular_resposta?: string | null
          id?: string
          inscricao_estadual?: string | null
          inscricao_municipal?: string | null
          is_default?: boolean
          iss_aliquota?: number | null
          item_lc116?: string | null
          logradouro?: string | null
          municipio_ibge?: string | null
          nfse_ibscbs_ativo?: boolean
          nfse_ibscbs_cclasstrib?: string | null
          nfse_ibscbs_cindop?: string | null
          nfse_ibscbs_cst?: string | null
          nfse_ibscbs_inddest?: string
          nfse_ibscbs_indfinal?: string
          nome_fantasia?: string | null
          numero?: string | null
          percentual_trib_sn?: number | null
          pode_emitir?: boolean
          provedor?: string
          razao_social?: string | null
          reg_ap_trib_sn?: string
          regime_tributario?: string | null
          serie_dps?: string | null
          simples_cbs_percentual?: number | null
          simples_ibs_percentual?: number | null
          telefone?: string | null
          uf?: string | null
          ultimo_numero_dps?: number
          updated_at?: string | null
        }
        Update: {
          apelido?: string | null
          ativo?: boolean
          bairro?: string | null
          cativ_sn?: string | null
          cep?: string | null
          certificado_algoritmo?: string | null
          certificado_dek_envelopada?: string | null
          certificado_nonce?: string | null
          certificado_ref?: string | null
          certificado_senha_cifrada?: string | null
          certificate_expires_at?: string | null
          cidade?: string | null
          cnpj?: string | null
          codigo_nbs_default?: string | null
          codigo_servico_default?: string | null
          company_id?: string
          complemento?: string | null
          created_at?: string | null
          dfe_nfe_ativado_em?: string | null
          dfe_nfe_ativo?: boolean
          dfe_nfse_ativado_em?: string | null
          dfe_nfse_ativo?: boolean
          email?: string | null
          fiscal_ambiente?: string
          fisqal_certificate_id?: string | null
          fisqal_company_id?: string | null
          ibscbs_regime_regular_inicio?: string | null
          ibscbs_regime_regular_renuncia?: string | null
          ibscbs_regime_regular_respondido_em?: string | null
          ibscbs_regime_regular_resposta?: string | null
          id?: string
          inscricao_estadual?: string | null
          inscricao_municipal?: string | null
          is_default?: boolean
          iss_aliquota?: number | null
          item_lc116?: string | null
          logradouro?: string | null
          municipio_ibge?: string | null
          nfse_ibscbs_ativo?: boolean
          nfse_ibscbs_cclasstrib?: string | null
          nfse_ibscbs_cindop?: string | null
          nfse_ibscbs_cst?: string | null
          nfse_ibscbs_inddest?: string
          nfse_ibscbs_indfinal?: string
          nome_fantasia?: string | null
          numero?: string | null
          percentual_trib_sn?: number | null
          pode_emitir?: boolean
          provedor?: string
          razao_social?: string | null
          reg_ap_trib_sn?: string
          regime_tributario?: string | null
          serie_dps?: string | null
          simples_cbs_percentual?: number | null
          simples_ibs_percentual?: number | null
          telefone?: string | null
          uf?: string | null
          ultimo_numero_dps?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_fiscal_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_modules: {
        Row: {
          activated_at: string | null
          company_id: string
          id: string
          module_code: string
          quantity: number | null
        }
        Insert: {
          activated_at?: string | null
          company_id: string
          id?: string
          module_code: string
          quantity?: number | null
        }
        Update: {
          activated_at?: string | null
          company_id?: string
          id?: string
          module_code?: string
          quantity?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "company_modules_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_nfce_settings: {
        Row: {
          after_payment_mode: string
          default_operation_nature: string
          include_identified_consumer: boolean
          open_danfce_after_authorization: boolean
          automatic_canary_approved: boolean
          access_url_homologation: string | null
          access_url_production: string | null
          approved_at: string | null
          approved_by: string | null
          company_id: string
          created_at: string
          enabled: boolean
          homologation_approved: boolean
          next_number: number
          production_approved: boolean
          qr_base_url_homologation: string | null
          qr_base_url_production: string | null
          series: number
          uf: string | null
          updated_at: string
        }
        Insert: {
          after_payment_mode?: string
          default_operation_nature?: string
          include_identified_consumer?: boolean
          open_danfce_after_authorization?: boolean
          automatic_canary_approved?: boolean
          access_url_homologation?: string | null
          access_url_production?: string | null
          approved_at?: string | null
          approved_by?: string | null
          company_id: string
          created_at?: string
          enabled?: boolean
          homologation_approved?: boolean
          next_number?: number
          production_approved?: boolean
          qr_base_url_homologation?: string | null
          qr_base_url_production?: string | null
          series?: number
          uf?: string | null
          updated_at?: string
        }
        Update: {
          after_payment_mode?: string
          default_operation_nature?: string
          include_identified_consumer?: boolean
          open_danfce_after_authorization?: boolean
          automatic_canary_approved?: boolean
          access_url_homologation?: string | null
          access_url_production?: string | null
          approved_at?: string | null
          approved_by?: string | null
          company_id?: string
          created_at?: string
          enabled?: boolean
          homologation_approved?: boolean
          next_number?: number
          production_approved?: boolean
          qr_base_url_homologation?: string | null
          qr_base_url_production?: string | null
          series?: number
          uf?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_nfce_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_origins: {
        Row: {
          color: string | null
          created_at: string | null
          description: string | null
          icon: string | null
          id: string
          name: string
          show_in_signup: boolean
          sort_order: number
          utm_key: string | null
        }
        Insert: {
          color?: string | null
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          show_in_signup?: boolean
          sort_order?: number
          utm_key?: string | null
        }
        Update: {
          color?: string | null
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          show_in_signup?: boolean
          sort_order?: number
          utm_key?: string | null
        }
        Relationships: []
      }
      company_payments: {
        Row: {
          amount: number
          asaas_payment_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          origin: string | null
          payment_date: string
          payment_method: string | null
          type: string
        }
        Insert: {
          amount?: number
          asaas_payment_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          origin?: string | null
          payment_date?: string
          payment_method?: string | null
          type?: string
        }
        Update: {
          amount?: number
          asaas_payment_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          origin?: string | null
          payment_date?: string
          payment_method?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_payments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_subscription_price_sync: {
        Row: {
          attempts: number
          company_id: string
          last_error: string | null
          requested_at: string
          status: string
          synced_at: string | null
          target_monthly_value: number
          updated_at: string
        }
        Insert: {
          attempts?: number
          company_id: string
          last_error?: string | null
          requested_at?: string
          status?: string
          synced_at?: string | null
          target_monthly_value: number
          updated_at?: string
        }
        Update: {
          attempts?: number
          company_id?: string
          last_error?: string | null
          requested_at?: string
          status?: string
          synced_at?: string | null
          target_monthly_value?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_subscription_price_sync_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_subscription_promotion_consumptions: {
        Row: {
          company_id: string
          consumed_at: string
          cycle_number: number
          id: string
          payment_key: string
          promotion_id: string
        }
        Insert: {
          company_id: string
          consumed_at?: string
          cycle_number: number
          id?: string
          payment_key: string
          promotion_id: string
        }
        Update: {
          company_id?: string
          consumed_at?: string
          cycle_number?: number
          id?: string
          payment_key?: string
          promotion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_subscription_promotion_consumptions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_subscription_promotion_consumptions_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "company_subscription_promotions"
            referencedColumns: ["id"]
          },
        ]
      }
      company_subscription_promotions: {
        Row: {
          billing_cycles: number
          company_id: string
          completed_at: string | null
          consumed_cycles: number
          created_at: string
          created_by: string | null
          id: string
          module_code: string | null
          promotional_unit_price: number
          quantity: number
          reason: string | null
          scope_type: string
          standard_unit_price: number
          status: string
          updated_at: string
        }
        Insert: {
          billing_cycles: number
          company_id: string
          completed_at?: string | null
          consumed_cycles?: number
          created_at?: string
          created_by?: string | null
          id?: string
          module_code?: string | null
          promotional_unit_price: number
          quantity?: number
          reason?: string | null
          scope_type: string
          standard_unit_price: number
          status?: string
          updated_at?: string
        }
        Update: {
          billing_cycles?: number
          company_id?: string
          completed_at?: string | null
          consumed_cycles?: number
          created_at?: string
          created_by?: string | null
          id?: string
          module_code?: string | null
          promotional_unit_price?: number
          quantity?: number
          reason?: string | null
          scope_type?: string
          standard_unit_price?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_subscription_promotions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_pmoc_document_templates: {
        Row: {
          certificado_art_config: Json | null
          certificado_art_slug: string | null
          certificado_content: string | null
          certificado_validity_months: number
          company_id: string
          created_at: string
          termo_rt_content: string | null
          termo_rt_validity_months: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          certificado_art_config?: Json | null
          certificado_art_slug?: string | null
          certificado_content?: string | null
          certificado_validity_months?: number
          company_id: string
          created_at?: string
          termo_rt_content?: string | null
          termo_rt_validity_months?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          certificado_art_config?: Json | null
          certificado_art_slug?: string | null
          certificado_content?: string | null
          certificado_validity_months?: number
          company_id?: string
          created_at?: string
          termo_rt_content?: string | null
          termo_rt_validity_months?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_pmoc_document_templates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_settings: {
        Row: {
          allow_schedule_conflicts: boolean
          pdv_default_stock_id: string | null
          pdv_stock_settings_revision: number
          address: string | null
          address_number: string | null
          cash_flow_overdue_window_days: number
          city: string | null
          company_id: string | null
          complement: string | null
          country_code: string
          created_at: string
          currency: string
          disc_show_result_to_employee: boolean
          document: string | null
          dre_start_date: string | null
          email: string | null
          id: string
          language: string
          logo_url: string | null
          name: string
          neighborhood: string | null
          os_finish_revenue_prompt_enabled: boolean
          os_social_image_mode: string
          os_social_image_url: string | null
          os_stock_consumption_enabled: boolean
          pdv_barcode_prefix: string
          pdv_cash_account_id: string | null
          pdv_fulfillment_mode: string
          pdv_mode: string
          pdv_strict_cash_tracking: boolean
          phone: string | null
          proposal_customization: Json | null
          quote_approval_revenue_mode: string
          quote_public_approval_creates_receivable: boolean
          report_header_bg_color: string | null
          report_header_logo_bg_color: string | null
          report_header_logo_size: number | null
          report_header_logo_type: string | null
          report_header_show_logo_bg: boolean | null
          report_header_text_color: string | null
          report_status_bar_color: string | null
          segment: string | null
          segments: string[]
          show_address_in_documents: boolean
          show_cnpj_in_documents: boolean
          show_email_in_documents: boolean
          show_name_in_documents: boolean
          show_phone_in_documents: boolean
          state: string | null
          timezone: string
          updated_at: string
          white_label_enabled: boolean
          white_label_icon_url: string | null
          white_label_logo_url: string | null
          white_label_primary_color: string | null
          white_label_qr_color: string | null
          white_label_qr_corner_style: string | null
          white_label_qr_dot_style: string | null
          zip_code: string | null
        }
        Insert: {
          allow_schedule_conflicts?: boolean
          pdv_default_stock_id?: string | null
          pdv_stock_settings_revision?: number
          address?: string | null
          address_number?: string | null
          cash_flow_overdue_window_days?: number
          city?: string | null
          company_id?: string | null
          complement?: string | null
          country_code?: string
          created_at?: string
          currency?: string
          disc_show_result_to_employee?: boolean
          document?: string | null
          dre_start_date?: string | null
          email?: string | null
          id?: string
          language?: string
          logo_url?: string | null
          name?: string
          neighborhood?: string | null
          os_finish_revenue_prompt_enabled?: boolean
          os_social_image_mode?: string
          os_social_image_url?: string | null
          os_stock_consumption_enabled?: boolean
          pdv_barcode_prefix?: string
          pdv_cash_account_id?: string | null
          pdv_fulfillment_mode?: string
          pdv_mode?: string
          pdv_strict_cash_tracking?: boolean
          phone?: string | null
          proposal_customization?: Json | null
          quote_approval_revenue_mode?: string
          quote_public_approval_creates_receivable?: boolean
          report_header_bg_color?: string | null
          report_header_logo_bg_color?: string | null
          report_header_logo_size?: number | null
          report_header_logo_type?: string | null
          report_header_show_logo_bg?: boolean | null
          report_header_text_color?: string | null
          report_status_bar_color?: string | null
          segment?: string | null
          segments?: string[]
          show_address_in_documents?: boolean
          show_cnpj_in_documents?: boolean
          show_email_in_documents?: boolean
          show_name_in_documents?: boolean
          show_phone_in_documents?: boolean
          state?: string | null
          timezone?: string
          updated_at?: string
          white_label_enabled?: boolean
          white_label_icon_url?: string | null
          white_label_logo_url?: string | null
          white_label_primary_color?: string | null
          white_label_qr_color?: string | null
          white_label_qr_corner_style?: string | null
          white_label_qr_dot_style?: string | null
          zip_code?: string | null
        }
        Update: {
          allow_schedule_conflicts?: boolean
          pdv_default_stock_id?: string | null
          pdv_stock_settings_revision?: number
          address?: string | null
          address_number?: string | null
          cash_flow_overdue_window_days?: number
          city?: string | null
          company_id?: string | null
          complement?: string | null
          country_code?: string
          created_at?: string
          currency?: string
          disc_show_result_to_employee?: boolean
          document?: string | null
          dre_start_date?: string | null
          email?: string | null
          id?: string
          language?: string
          logo_url?: string | null
          name?: string
          neighborhood?: string | null
          os_finish_revenue_prompt_enabled?: boolean
          os_social_image_mode?: string
          os_social_image_url?: string | null
          os_stock_consumption_enabled?: boolean
          pdv_barcode_prefix?: string
          pdv_cash_account_id?: string | null
          pdv_fulfillment_mode?: string
          pdv_mode?: string
          pdv_strict_cash_tracking?: boolean
          phone?: string | null
          proposal_customization?: Json | null
          quote_approval_revenue_mode?: string
          quote_public_approval_creates_receivable?: boolean
          report_header_bg_color?: string | null
          report_header_logo_bg_color?: string | null
          report_header_logo_size?: number | null
          report_header_logo_type?: string | null
          report_header_show_logo_bg?: boolean | null
          report_header_text_color?: string | null
          report_status_bar_color?: string | null
          segment?: string | null
          segments?: string[]
          show_address_in_documents?: boolean
          show_cnpj_in_documents?: boolean
          show_email_in_documents?: boolean
          show_name_in_documents?: boolean
          show_phone_in_documents?: boolean
          state?: string | null
          timezone?: string
          updated_at?: string
          white_label_enabled?: boolean
          white_label_icon_url?: string | null
          white_label_logo_url?: string | null
          white_label_primary_color?: string | null
          white_label_qr_color?: string | null
          white_label_qr_corner_style?: string | null
          white_label_qr_dot_style?: string | null
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_settings_pdv_default_stock_id_fkey"
            columns: ["pdv_default_stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_settings_pdv_cash_account_id_fkey"
            columns: ["pdv_cash_account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      company_whatsapp_settings: {
        Row: {
          active_connection_id: string | null
          automation_preferences: Json
          company_id: string
          connected_at: string | null
          connected_number: string | null
          connection_status: string
          created_at: string
          enabled: boolean
          id: string
          instance_name: string | null
          trigger_a_caminho: boolean
          trigger_concluida: boolean
          trigger_em_andamento: boolean
          updated_at: string
        }
        Insert: {
          active_connection_id?: string | null
          automation_preferences?: Json
          company_id: string
          connected_at?: string | null
          connected_number?: string | null
          connection_status?: string
          created_at?: string
          enabled?: boolean
          id?: string
          instance_name?: string | null
          trigger_a_caminho?: boolean
          trigger_concluida?: boolean
          trigger_em_andamento?: boolean
          updated_at?: string
        }
        Update: {
          active_connection_id?: string | null
          automation_preferences?: Json
          company_id?: string
          connected_at?: string | null
          connected_number?: string | null
          connection_status?: string
          created_at?: string
          enabled?: boolean
          id?: string
          instance_name?: string | null
          trigger_a_caminho?: boolean
          trigger_concluida?: boolean
          trigger_em_andamento?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_whatsapp_settings_active_connection_id_fkey"
            columns: ["active_connection_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_whatsapp_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      compra_cotacao_precos: {
        Row: {
          company_id: string
          compra_material_id: string
          cotacao_id: string
          created_at: string
          id: string
          unit_price: number
        }
        Insert: {
          company_id: string
          compra_material_id: string
          cotacao_id: string
          created_at?: string
          id?: string
          unit_price: number
        }
        Update: {
          company_id?: string
          compra_material_id?: string
          cotacao_id?: string
          created_at?: string
          id?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "compra_cotacao_precos_compra_material_id_fkey"
            columns: ["compra_material_id"]
            isOneToOne: false
            referencedRelation: "compra_materiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compra_cotacao_precos_cotacao_id_fkey"
            columns: ["cotacao_id"]
            isOneToOne: false
            referencedRelation: "compra_cotacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      compra_cotacoes: {
        Row: {
          company_id: string
          compra_id: string
          created_at: string
          decided_at: string | null
          id: string
          notes: string | null
          status: string
          supplier_id: string
          updated_at: string
        }
        Insert: {
          company_id: string
          compra_id: string
          created_at?: string
          decided_at?: string | null
          id?: string
          notes?: string | null
          status?: string
          supplier_id: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          compra_id?: string
          created_at?: string
          decided_at?: string | null
          id?: string
          notes?: string | null
          status?: string
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compra_cotacoes_compra_id_fkey"
            columns: ["compra_id"]
            isOneToOne: false
            referencedRelation: "compras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compra_cotacoes_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      compra_materiais: {
        Row: {
          chosen_cotacao_id: string | null
          company_id: string
          compra_id: string
          created_at: string
          id: string
          inventory_id: string | null
          material_name: string | null
          quantity: number
          unit: string | null
        }
        Insert: {
          chosen_cotacao_id?: string | null
          company_id: string
          compra_id: string
          created_at?: string
          id?: string
          inventory_id?: string | null
          material_name?: string | null
          quantity: number
          unit?: string | null
        }
        Update: {
          chosen_cotacao_id?: string | null
          company_id?: string
          compra_id?: string
          created_at?: string
          id?: string
          inventory_id?: string | null
          material_name?: string | null
          quantity?: number
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "compra_materiais_chosen_cotacao_id_fkey"
            columns: ["chosen_cotacao_id"]
            isOneToOne: false
            referencedRelation: "compra_cotacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compra_materiais_compra_id_fkey"
            columns: ["compra_id"]
            isOneToOne: false
            referencedRelation: "compras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compra_materiais_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      compra_ordem_itens: {
        Row: {
          company_id: string
          compra_material_id: string | null
          created_at: string
          id: string
          inventory_id: string | null
          material_name: string | null
          ordem_id: string
          quantity_ordered: number
          quantity_received: number
          unit: string | null
          unit_price: number | null
        }
        Insert: {
          company_id: string
          compra_material_id?: string | null
          created_at?: string
          id?: string
          inventory_id?: string | null
          material_name?: string | null
          ordem_id: string
          quantity_ordered: number
          quantity_received?: number
          unit?: string | null
          unit_price?: number | null
        }
        Update: {
          company_id?: string
          compra_material_id?: string | null
          created_at?: string
          id?: string
          inventory_id?: string | null
          material_name?: string | null
          ordem_id?: string
          quantity_ordered?: number
          quantity_received?: number
          unit?: string | null
          unit_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "compra_ordem_itens_compra_material_id_fkey"
            columns: ["compra_material_id"]
            isOneToOne: false
            referencedRelation: "compra_materiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compra_ordem_itens_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compra_ordem_itens_ordem_id_fkey"
            columns: ["ordem_id"]
            isOneToOne: false
            referencedRelation: "compra_ordens"
            referencedColumns: ["id"]
          },
        ]
      }
      compra_ordens: {
        Row: {
          company_id: string
          compra_id: string
          created_at: string
          created_by: string | null
          financial_transaction_id: string | null
          id: string
          notes: string | null
          numero: number
          received_at: string | null
          sent_at: string | null
          status: string
          supplier_id: string
          updated_at: string
        }
        Insert: {
          company_id: string
          compra_id: string
          created_at?: string
          created_by?: string | null
          financial_transaction_id?: string | null
          id?: string
          notes?: string | null
          numero: number
          received_at?: string | null
          sent_at?: string | null
          status?: string
          supplier_id: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          compra_id?: string
          created_at?: string
          created_by?: string | null
          financial_transaction_id?: string | null
          id?: string
          notes?: string | null
          numero?: number
          received_at?: string | null
          sent_at?: string | null
          status?: string
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compra_ordens_compra_id_fkey"
            columns: ["compra_id"]
            isOneToOne: false
            referencedRelation: "compras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compra_ordens_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compra_ordens_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      compra_ordens_number_counters: {
        Row: {
          company_id: string
          next_value: number
        }
        Insert: {
          company_id: string
          next_value?: number
        }
        Update: {
          company_id?: string
          next_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "compra_ordens_number_counters_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      compras: {
        Row: {
          cash_session_id: string | null
          client_request_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          flow_type: string
          id: string
          notes: string | null
          numero: number
          purchase_date: string | null
          request_hash: string | null
          status: string
          stock_id: string | null
          terminal_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          cash_session_id?: string | null
          client_request_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          flow_type?: string
          id?: string
          notes?: string | null
          numero: number
          purchase_date?: string | null
          request_hash?: string | null
          status?: string
          stock_id?: string | null
          terminal_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          cash_session_id?: string | null
          client_request_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          flow_type?: string
          id?: string
          notes?: string | null
          numero?: number
          purchase_date?: string | null
          request_hash?: string | null
          status?: string
          stock_id?: string | null
          terminal_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compras_cash_session_id_fkey"
            columns: ["cash_session_id"]
            isOneToOne: false
            referencedRelation: "pdv_cash_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compras_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compras_terminal_id_fkey"
            columns: ["terminal_id"]
            isOneToOne: false
            referencedRelation: "pdv_terminals"
            referencedColumns: ["id"]
          },
        ]
      }
      compras_number_counters: {
        Row: {
          company_id: string
          next_value: number
        }
        Insert: {
          company_id: string
          next_value?: number
        }
        Update: {
          company_id?: string
          next_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "compras_number_counters_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      compressor_specs: {
        Row: {
          aplicacao: string | null
          capacidade_btu: string | null
          capacitor_partida: string | null
          capacitor_trabalho: string | null
          conexoes: string | null
          created_at: string
          deslocamento_cm3: string | null
          equivalencias: string | null
          frequencia: string | null
          hp: string | null
          lra: string | null
          model_id: string
          observacoes: string | null
          oleo: string | null
          rele_protetor: string | null
          rla: string | null
          tensao: string | null
        }
        Insert: {
          aplicacao?: string | null
          capacidade_btu?: string | null
          capacitor_partida?: string | null
          capacitor_trabalho?: string | null
          conexoes?: string | null
          created_at?: string
          deslocamento_cm3?: string | null
          equivalencias?: string | null
          frequencia?: string | null
          hp?: string | null
          lra?: string | null
          model_id: string
          observacoes?: string | null
          oleo?: string | null
          rele_protetor?: string | null
          rla?: string | null
          tensao?: string | null
        }
        Update: {
          aplicacao?: string | null
          capacidade_btu?: string | null
          capacitor_partida?: string | null
          capacitor_trabalho?: string | null
          conexoes?: string | null
          created_at?: string
          deslocamento_cm3?: string | null
          equivalencias?: string | null
          frequencia?: string | null
          hp?: string | null
          lra?: string | null
          model_id?: string
          observacoes?: string | null
          oleo?: string | null
          rele_protetor?: string | null
          rla?: string | null
          tensao?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "compressor_specs_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: true
            referencedRelation: "equipment_models"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_records: {
        Row: {
          accepted_at: string
          company_id: string | null
          id: string
          ip_address: unknown
          purpose: string
          revoked_at: string | null
          user_agent: string | null
          user_id: string | null
          version: string
        }
        Insert: {
          accepted_at?: string
          company_id?: string | null
          id?: string
          ip_address?: unknown
          purpose: string
          revoked_at?: string | null
          user_agent?: string | null
          user_id?: string | null
          version?: string
        }
        Update: {
          accepted_at?: string
          company_id?: string | null
          id?: string
          ip_address?: unknown
          purpose?: string
          revoked_at?: string | null
          user_agent?: string | null
          user_id?: string | null
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "consent_records_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_attachments: {
        Row: {
          company_id: string
          contract_id: string
          created_at: string
          display_name: string
          id: string
          mime_type: string | null
          size_bytes: number | null
          storage_path: string
          uploaded_by: string | null
        }
        Insert: {
          company_id: string
          contract_id: string
          created_at?: string
          display_name: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          company_id?: string
          contract_id?: string
          created_at?: string
          display_name?: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_attachments_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_health_status"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_attachments_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_environments: {
        Row: {
          area_climatizada_m2: number | null
          carga_termica_tr: number | null
          company_id: string
          contract_id: string
          created_at: string
          id: string
          identificacao: string | null
          ocupantes_fixos: number | null
          ocupantes_flutuantes: number | null
          photo_url: string | null
          sort_order: number
          tipo_atividade: string | null
          updated_at: string
        }
        Insert: {
          area_climatizada_m2?: number | null
          carga_termica_tr?: number | null
          company_id: string
          contract_id: string
          created_at?: string
          id?: string
          identificacao?: string | null
          ocupantes_fixos?: number | null
          ocupantes_flutuantes?: number | null
          photo_url?: string | null
          sort_order?: number
          tipo_atividade?: string | null
          updated_at?: string
        }
        Update: {
          area_climatizada_m2?: number | null
          carga_termica_tr?: number | null
          company_id?: string
          contract_id?: string
          created_at?: string
          id?: string
          identificacao?: string | null
          ocupantes_fixos?: number | null
          ocupantes_flutuantes?: number | null
          photo_url?: string | null
          sort_order?: number
          tipo_atividade?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_environments_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_health_status"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_environments_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_items: {
        Row: {
          contract_id: string
          created_at: string
          environment_id: string | null
          equipment_id: string | null
          first_os_excluded_questions: Json
          form_template_id: string | null
          form_template_ids: Json
          id: string
          item_description: string | null
          item_name: string
          pmoc_scope: string
          pmoc_start_visit: number
          sort_order: number | null
        }
        Insert: {
          contract_id: string
          created_at?: string
          environment_id?: string | null
          equipment_id?: string | null
          first_os_excluded_questions?: Json
          form_template_id?: string | null
          form_template_ids?: Json
          id?: string
          item_description?: string | null
          item_name: string
          pmoc_scope?: string
          pmoc_start_visit?: number
          sort_order?: number | null
        }
        Update: {
          contract_id?: string
          created_at?: string
          environment_id?: string | null
          equipment_id?: string | null
          first_os_excluded_questions?: Json
          form_template_id?: string | null
          form_template_ids?: Json
          id?: string
          item_description?: string | null
          item_name?: string
          pmoc_scope?: string
          pmoc_start_visit?: number
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_items_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_health_status"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_items_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_items_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "contract_environments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_items_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_items_form_template_id_fkey"
            columns: ["form_template_id"]
            isOneToOne: false
            referencedRelation: "form_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_plan_activities: {
        Row: {
          applies_per_equipment: boolean
          catalog_activity_id: string | null
          company_id: string
          component: string | null
          contract_id: string
          contract_item_id: string | null
          created_at: string
          description: string
          expected_max: number | null
          expected_min: number | null
          form_template_id: string | null
          freq_code: string | null
          freq_months: number | null
          guidance: string | null
          id: string
          is_active: boolean
          is_measurement: boolean
          section: string | null
          sort_order: number
          unit: string | null
          updated_at: string
        }
        Insert: {
          applies_per_equipment?: boolean
          catalog_activity_id?: string | null
          company_id: string
          component?: string | null
          contract_id: string
          contract_item_id?: string | null
          created_at?: string
          description: string
          expected_max?: number | null
          expected_min?: number | null
          form_template_id?: string | null
          freq_code?: string | null
          freq_months?: number | null
          guidance?: string | null
          id?: string
          is_active?: boolean
          is_measurement?: boolean
          section?: string | null
          sort_order?: number
          unit?: string | null
          updated_at?: string
        }
        Update: {
          applies_per_equipment?: boolean
          catalog_activity_id?: string | null
          company_id?: string
          component?: string | null
          contract_id?: string
          contract_item_id?: string | null
          created_at?: string
          description?: string
          expected_max?: number | null
          expected_min?: number | null
          form_template_id?: string | null
          freq_code?: string | null
          freq_months?: number | null
          guidance?: string | null
          id?: string
          is_active?: boolean
          is_measurement?: boolean
          section?: string | null
          sort_order?: number
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_plan_activities_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_health_status"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_plan_activities_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_plan_activities_contract_item_id_fkey"
            columns: ["contract_item_id"]
            isOneToOne: false
            referencedRelation: "contract_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_plan_activities_form_template_id_fkey"
            columns: ["form_template_id"]
            isOneToOne: false
            referencedRelation: "form_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          billing_responsible_id: string | null
          billing_responsible_ids: string[] | null
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          finance_anchor_date: string | null
          finance_indeterminate: boolean
          finance_interval_months: number | null
          form_template_id: string | null
          frequency_type: string
          frequency_value: number
          horizon_months: number
          id: string
          is_pmoc: boolean
          name: string
          next_pmoc_generation_date: string | null
          nfse_auto_day: number | null
          nfse_auto_description: string | null
          nfse_auto_enabled: boolean
          nfse_auto_enabled_at: string | null
          nfse_auto_enabled_by: string | null
          nfse_auto_trigger: string
          nfse_codigo_nbs: string | null
          nfse_codigo_servico: string | null
          nfse_codigo_tributacao_municipal: string | null
          nfse_iss_aliquota: number | null
          notes: string | null
          pmoc_area_climatizada_m2: number | null
          pmoc_carga_termica_tr: number | null
          pmoc_identificacao_ambiente: string | null
          pmoc_legal_compliance_text: string | null
          pmoc_ocupantes_fixos: number | null
          pmoc_ocupantes_flutuantes: number | null
          pmoc_tipo_atividade: string | null
          portal_documents_released: boolean
          portal_is_public: boolean
          portal_sections: Json
          public_pmoc_token: string | null
          public_short_code: string | null
          responsible_technician_id: string | null
          service_type_id: string | null
          show_billing_in_schedule: boolean
          start_date: string
          status: string
          team_id: string | null
          technician_id: string | null
          unidade_bairro: string | null
          unidade_cep: string | null
          unidade_cidade: string | null
          unidade_complemento: string | null
          unidade_endereco: string | null
          unidade_nome: string | null
          unidade_numero: string | null
          unidade_uf: string | null
          updated_at: string
        }
        Insert: {
          billing_responsible_id?: string | null
          billing_responsible_ids?: string[] | null
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          finance_anchor_date?: string | null
          finance_indeterminate?: boolean
          finance_interval_months?: number | null
          form_template_id?: string | null
          frequency_type?: string
          frequency_value?: number
          horizon_months?: number
          id?: string
          is_pmoc?: boolean
          name: string
          next_pmoc_generation_date?: string | null
          nfse_auto_day?: number | null
          nfse_auto_description?: string | null
          nfse_auto_enabled?: boolean
          nfse_auto_enabled_at?: string | null
          nfse_auto_enabled_by?: string | null
          nfse_auto_trigger?: string
          nfse_codigo_nbs?: string | null
          nfse_codigo_servico?: string | null
          nfse_codigo_tributacao_municipal?: string | null
          nfse_iss_aliquota?: number | null
          notes?: string | null
          pmoc_area_climatizada_m2?: number | null
          pmoc_carga_termica_tr?: number | null
          pmoc_identificacao_ambiente?: string | null
          pmoc_legal_compliance_text?: string | null
          pmoc_ocupantes_fixos?: number | null
          pmoc_ocupantes_flutuantes?: number | null
          pmoc_tipo_atividade?: string | null
          portal_documents_released?: boolean
          portal_is_public?: boolean
          portal_sections?: Json
          public_pmoc_token?: string | null
          public_short_code?: string | null
          responsible_technician_id?: string | null
          service_type_id?: string | null
          show_billing_in_schedule?: boolean
          start_date: string
          status?: string
          team_id?: string | null
          technician_id?: string | null
          unidade_bairro?: string | null
          unidade_cep?: string | null
          unidade_cidade?: string | null
          unidade_complemento?: string | null
          unidade_endereco?: string | null
          unidade_nome?: string | null
          unidade_numero?: string | null
          unidade_uf?: string | null
          updated_at?: string
        }
        Update: {
          billing_responsible_id?: string | null
          billing_responsible_ids?: string[] | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          finance_anchor_date?: string | null
          finance_indeterminate?: boolean
          finance_interval_months?: number | null
          form_template_id?: string | null
          frequency_type?: string
          frequency_value?: number
          horizon_months?: number
          id?: string
          is_pmoc?: boolean
          name?: string
          next_pmoc_generation_date?: string | null
          nfse_auto_day?: number | null
          nfse_auto_description?: string | null
          nfse_auto_enabled?: boolean
          nfse_auto_enabled_at?: string | null
          nfse_auto_enabled_by?: string | null
          nfse_auto_trigger?: string
          nfse_codigo_nbs?: string | null
          nfse_codigo_servico?: string | null
          nfse_codigo_tributacao_municipal?: string | null
          nfse_iss_aliquota?: number | null
          notes?: string | null
          pmoc_area_climatizada_m2?: number | null
          pmoc_carga_termica_tr?: number | null
          pmoc_identificacao_ambiente?: string | null
          pmoc_legal_compliance_text?: string | null
          pmoc_ocupantes_fixos?: number | null
          pmoc_ocupantes_flutuantes?: number | null
          pmoc_tipo_atividade?: string | null
          portal_documents_released?: boolean
          portal_is_public?: boolean
          portal_sections?: Json
          public_pmoc_token?: string | null
          public_short_code?: string | null
          responsible_technician_id?: string | null
          service_type_id?: string | null
          show_billing_in_schedule?: boolean
          start_date?: string
          status?: string
          team_id?: string | null
          technician_id?: string | null
          unidade_bairro?: string | null
          unidade_cep?: string | null
          unidade_cidade?: string | null
          unidade_complemento?: string | null
          unidade_endereco?: string | null
          unidade_nome?: string | null
          unidade_numero?: string | null
          unidade_uf?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_form_template_id_fkey"
            columns: ["form_template_id"]
            isOneToOne: false
            referencedRelation: "form_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_responsible_technician_id_fkey"
            columns: ["responsible_technician_id"]
            isOneToOne: false
            referencedRelation: "responsible_technicians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_service_type_id_fkey"
            columns: ["service_type_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_centers: {
        Row: {
          color: string
          company_id: string
          created_at: string
          description: string | null
          icon: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          color?: string
          company_id: string
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          color?: string
          company_id?: string
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cost_centers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_resource_items: {
        Row: {
          annual_value: number | null
          id: string
          is_monthly: boolean | null
          name: string
          qty_per_gift: number | null
          resource_id: string
          sort_order: number | null
          total_cost: number | null
          total_units: number | null
          value: number
        }
        Insert: {
          annual_value?: number | null
          id?: string
          is_monthly?: boolean | null
          name: string
          qty_per_gift?: number | null
          resource_id: string
          sort_order?: number | null
          total_cost?: number | null
          total_units?: number | null
          value?: number
        }
        Update: {
          annual_value?: number | null
          id?: string
          is_monthly?: boolean | null
          name?: string
          qty_per_gift?: number | null
          resource_id?: string
          sort_order?: number | null
          total_cost?: number | null
          total_units?: number | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "cost_resource_items_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "cost_resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_resource_items_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "cost_resources_with_rate"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_resources: {
        Row: {
          category: string
          company_id: string
          created_at: string | null
          id: string
          is_active: boolean | null
          monthly_hours: number | null
          name: string
          notes: string | null
          photo_url: string | null
          updated_at: string | null
        }
        Insert: {
          category: string
          company_id: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          monthly_hours?: number | null
          name: string
          notes?: string | null
          photo_url?: string | null
          updated_at?: string | null
        }
        Update: {
          category?: string
          company_id?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          monthly_hours?: number | null
          name?: string
          notes?: string | null
          photo_url?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cost_resources_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_card_bills: {
        Row: {
          account_id: string
          amount_paid: number
          closing_date: string
          company_id: string
          created_at: string
          due_date: string
          id: string
          notes: string | null
          paid_at: string | null
          payment_transaction_id: string | null
          reference_month: string
          status: string
          updated_at: string
        }
        Insert: {
          account_id: string
          amount_paid?: number
          closing_date: string
          company_id: string
          created_at?: string
          due_date: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_transaction_id?: string | null
          reference_month: string
          status?: string
          updated_at?: string
        }
        Update: {
          account_id?: string
          amount_paid?: number
          closing_date?: string
          company_id?: string
          created_at?: string
          due_date?: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_transaction_id?: string | null
          reference_month?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_card_bills_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_card_bills_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_card_bills_payment_transaction_id_fkey"
            columns: ["payment_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_automation_executions: {
        Row: {
          company_id: string
          created_at: string
          error_message: string | null
          event_key: string
          executed_at: string | null
          id: string
          lead_id: string
          rule_id: string
          status: string
        }
        Insert: {
          company_id: string
          created_at?: string
          error_message?: string | null
          event_key: string
          executed_at?: string | null
          id?: string
          lead_id: string
          rule_id: string
          status?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          error_message?: string | null
          event_key?: string
          executed_at?: string | null
          id?: string
          lead_id?: string
          rule_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_automation_executions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_automation_executions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_automation_executions_rule_company_fkey"
            columns: ["rule_id", "company_id"]
            isOneToOne: false
            referencedRelation: "crm_automation_rules"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      crm_automation_rules: {
        Row: {
          actions: Json
          company_id: string
          created_at: string
          created_by: string | null
          enabled: boolean
          id: string
          name: string
          pipeline_id: string
          position: number
          trigger_config: Json
          trigger_stage_id: string
          trigger_type: string
          updated_at: string
        }
        Insert: {
          actions: Json
          company_id: string
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          name: string
          pipeline_id: string
          position?: number
          trigger_config?: Json
          trigger_stage_id: string
          trigger_type?: string
          updated_at?: string
        }
        Update: {
          actions?: Json
          company_id?: string
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          name?: string
          pipeline_id?: string
          position?: number
          trigger_config?: Json
          trigger_stage_id?: string
          trigger_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_automation_rules_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_automation_rules_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "crm_pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_automation_rules_trigger_stage_id_fkey"
            columns: ["trigger_stage_id"]
            isOneToOne: false
            referencedRelation: "crm_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_checklist_templates: {
        Row: {
          company_id: string
          created_at: string
          id: string
          items: Json
          name: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          items?: Json
          name: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          items?: Json
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_checklist_templates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_labels: {
        Row: {
          color: string
          company_id: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          color?: string
          company_id: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          color?: string
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_labels_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_pipeline_access: {
        Row: {
          created_at: string
          created_by: string | null
          pipeline_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          pipeline_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          pipeline_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_pipeline_access_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "crm_pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_pipelines: {
        Row: {
          color: string
          company_id: string
          created_at: string
          id: string
          is_default: boolean
          name: string
          position: number
          project_id: string | null
          tracks_value: boolean
          updated_at: string
        }
        Insert: {
          color?: string
          company_id: string
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
          position?: number
          project_id?: string | null
          tracks_value?: boolean
          updated_at?: string
        }
        Update: {
          color?: string
          company_id?: string
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          position?: number
          project_id?: string | null
          tracks_value?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_pipelines_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_pipelines_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_stages: {
        Row: {
          color: string
          company_id: string
          created_at: string
          description: string | null
          icon: string | null
          id: string
          is_lost: boolean
          is_won: boolean
          name: string
          pipeline_id: string
          position: number
          requirements: Json
          updated_at: string
        }
        Insert: {
          color?: string
          company_id: string
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_lost?: boolean
          is_won?: boolean
          name: string
          pipeline_id: string
          position?: number
          requirements?: Json
          updated_at?: string
        }
        Update: {
          color?: string
          company_id?: string
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_lost?: boolean
          is_won?: boolean
          name?: string
          pipeline_id?: string
          position?: number
          requirements?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_stages_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_stages_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "crm_pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_webhooks: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          origin: string | null
          pipeline_id: string | null
          stage_id: string | null
          token: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          origin?: string | null
          pipeline_id?: string | null
          stage_id?: string | null
          token?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          origin?: string | null
          pipeline_id?: string | null
          stage_id?: string | null
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_webhooks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_webhooks_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "crm_pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_webhooks_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "crm_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_contacts: {
        Row: {
          birth_date: string | null
          created_at: string
          customer_id: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          position: string | null
          updated_at: string
        }
        Insert: {
          birth_date?: string | null
          created_at?: string
          customer_id: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          position?: string | null
          updated_at?: string
        }
        Update: {
          birth_date?: string | null
          created_at?: string
          customer_id?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          position?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_contacts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_whatsapp_route_recipients: {
        Row: {
          created_at: string
          customer_contact_id: string | null
          id: string
          recipient_kind: string
          route_id: string
        }
        Insert: {
          created_at?: string
          customer_contact_id?: string | null
          id?: string
          recipient_kind: string
          route_id: string
        }
        Update: {
          created_at?: string
          customer_contact_id?: string | null
          id?: string
          recipient_kind?: string
          route_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_whatsapp_route_recipients_customer_contact_id_fkey"
            columns: ["customer_contact_id"]
            isOneToOne: false
            referencedRelation: "customer_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_whatsapp_route_recipients_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "customer_whatsapp_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_whatsapp_routes: {
        Row: {
          category: string
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          enabled: boolean
          id: string
          updated_at: string
        }
        Insert: {
          category: string
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          enabled?: boolean
          id?: string
          updated_at?: string
        }
        Update: {
          category?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          enabled?: boolean
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_whatsapp_routes_customer_company_fkey"
            columns: ["customer_id", "company_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      customer_credit_ledger: {
        Row: {
          amount: number
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          financial_transaction_id: string | null
          id: string
          kind: string
          notes: string | null
          order_id: string | null
        }
        Insert: {
          amount: number
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          financial_transaction_id?: string | null
          id?: string
          kind: string
          notes?: string | null
          order_id?: string | null
        }
        Update: {
          amount?: number
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          financial_transaction_id?: string | null
          id?: string
          kind?: string
          notes?: string | null
          order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_credit_ledger_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_credit_ledger_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_credit_ledger_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_credit_ledger_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pdv_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_documents: {
        Row: {
          amount: number | null
          company_id: string
          created_at: string
          customer_id: string
          description: string | null
          document_kind: string
          document_number: string | null
          document_type: string
          file_name: string
          id: string
          is_visible_in_portal: boolean
          issue_date: string | null
          mime_type: string | null
          size_bytes: number | null
          storage_path: string
          title: string
          updated_at: string
          uploaded_by: string | null
        }
        Insert: {
          amount?: number | null
          company_id: string
          created_at?: string
          customer_id: string
          description?: string | null
          document_kind: string
          document_number?: string | null
          document_type?: string
          file_name: string
          id?: string
          is_visible_in_portal?: boolean
          issue_date?: string | null
          mime_type?: string | null
          size_bytes?: number | null
          storage_path: string
          title: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          amount?: number | null
          company_id?: string
          created_at?: string
          customer_id?: string
          description?: string | null
          document_kind?: string
          document_number?: string | null
          document_type?: string
          file_name?: string
          id?: string
          is_visible_in_portal?: boolean
          issue_date?: string | null
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string
          title?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_documents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_email_deliveries: {
        Row: {
          attempts: number
          charge_id: string
          company_id: string
          created_at: string
          customer_contact_id: string | null
          customer_id: string | null
          dedupe_key: string
          event_type: string
          id: string
          last_error_code: string | null
          locked_at: string | null
          next_attempt_at: string
          period_month: string | null
          provider_message_id: string | null
          provider_status: number | null
          recipient_email: string
          recipient_kind: string
          recipient_route_id: string | null
          sent_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          charge_id: string
          company_id: string
          created_at?: string
          customer_contact_id?: string | null
          customer_id?: string | null
          dedupe_key: string
          event_type: string
          id?: string
          last_error_code?: string | null
          locked_at?: string | null
          next_attempt_at?: string
          period_month?: string | null
          provider_message_id?: string | null
          provider_status?: number | null
          recipient_email: string
          recipient_kind?: string
          recipient_route_id?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          charge_id?: string
          company_id?: string
          created_at?: string
          customer_contact_id?: string | null
          customer_id?: string | null
          dedupe_key?: string
          event_type?: string
          id?: string
          last_error_code?: string | null
          locked_at?: string | null
          next_attempt_at?: string
          period_month?: string | null
          provider_message_id?: string | null
          provider_status?: number | null
          recipient_email?: string
          recipient_kind?: string
          recipient_route_id?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_email_deliveries_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "tenant_charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_email_deliveries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_email_deliveries_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_email_deliveries_customer_contact_id_fkey"
            columns: ["customer_contact_id"]
            isOneToOne: false
            referencedRelation: "customer_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_email_deliveries_recipient_route_id_fkey"
            columns: ["recipient_route_id"]
            isOneToOne: false
            referencedRelation: "customer_email_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_email_route_recipients: {
        Row: {
          charge_created_enabled: boolean
          charge_overdue_enabled: boolean
          charge_paid_enabled: boolean
          charge_refunded_enabled: boolean
          created_at: string
          customer_contact_id: string | null
          due_reminder_enabled: boolean
          id: string
          recipient_kind: string
          route_id: string
        }
        Insert: {
          charge_created_enabled?: boolean
          charge_overdue_enabled?: boolean
          charge_paid_enabled?: boolean
          charge_refunded_enabled?: boolean
          created_at?: string
          customer_contact_id?: string | null
          due_reminder_enabled?: boolean
          id?: string
          recipient_kind: string
          route_id: string
        }
        Update: {
          charge_created_enabled?: boolean
          charge_overdue_enabled?: boolean
          charge_paid_enabled?: boolean
          charge_refunded_enabled?: boolean
          created_at?: string
          customer_contact_id?: string | null
          due_reminder_enabled?: boolean
          id?: string
          recipient_kind?: string
          route_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_email_route_recipients_customer_contact_id_fkey"
            columns: ["customer_contact_id"]
            isOneToOne: false
            referencedRelation: "customer_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_email_route_recipients_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "customer_email_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_email_routes: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          enabled: boolean
          id: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          enabled?: boolean
          id?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          enabled?: boolean
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_email_routes_customer_company_fkey"
            columns: ["customer_id", "company_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      customer_email_monthly_usage: {
        Row: {
          accepted_count: number
          company_id: string
          period_month: string
          updated_at: string
        }
        Insert: {
          accepted_count?: number
          company_id: string
          period_month: string
          updated_at?: string
        }
        Update: {
          accepted_count?: number
          company_id?: string
          period_month?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_email_monthly_usage_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_email_settings: {
        Row: {
          charge_created_enabled: boolean
          charge_overdue_enabled: boolean
          charge_paid_enabled: boolean
          charge_refunded_enabled: boolean
          company_id: string
          content_overrides: Json
          created_at: string
          due_reminder_enabled: boolean
          enabled: boolean
          monthly_limit_override: number | null
          reminder_days_before: number[]
          reply_to_email: string | null
          sender_name: string | null
          template_style: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          charge_created_enabled?: boolean
          charge_overdue_enabled?: boolean
          charge_paid_enabled?: boolean
          charge_refunded_enabled?: boolean
          company_id: string
          content_overrides?: Json
          created_at?: string
          due_reminder_enabled?: boolean
          enabled?: boolean
          monthly_limit_override?: number | null
          reminder_days_before?: number[]
          reply_to_email?: string | null
          sender_name?: string | null
          template_style?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          charge_created_enabled?: boolean
          charge_overdue_enabled?: boolean
          charge_paid_enabled?: boolean
          charge_refunded_enabled?: boolean
          company_id?: string
          content_overrides?: Json
          created_at?: string
          due_reminder_enabled?: boolean
          enabled?: boolean
          monthly_limit_override?: number | null
          reminder_days_before?: number[]
          reply_to_email?: string | null
          sender_name?: string | null
          template_style?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_email_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_label_assignments: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          label_id: string
          position: number
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          label_id: string
          position?: number
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          label_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "customer_label_assignments_customer_id_company_id_fkey"
            columns: ["customer_id", "company_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "customer_label_assignments_label_id_company_id_fkey"
            columns: ["label_id", "company_id"]
            isOneToOne: false
            referencedRelation: "party_labels"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      customer_origins: {
        Row: {
          color: string | null
          company_id: string
          created_at: string | null
          icon: string | null
          id: string
          is_active: boolean | null
          name: string
        }
        Insert: {
          color?: string | null
          company_id: string
          created_at?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name: string
        }
        Update: {
          color?: string | null
          company_id?: string
          created_at?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_origins_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_paid_expenses: {
        Row: {
          amount: number
          category: string | null
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          description: string
          expense_date: string
          id: string
          notes: string | null
          updated_at: string
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          amount: number
          category?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          description: string
          expense_date?: string
          id?: string
          notes?: string | null
          updated_at?: string
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          category?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          description?: string
          expense_date?: string
          id?: string
          notes?: string | null
          updated_at?: string
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_paid_expenses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_paid_expenses_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_portal_credentials: {
        Row: {
          failed_attempts: number
          locked_until: string | null
          password_hash: string
          portal_id: string
          updated_at: string
        }
        Insert: {
          failed_attempts?: number
          locked_until?: string | null
          password_hash: string
          portal_id: string
          updated_at?: string
        }
        Update: {
          failed_attempts?: number
          locked_until?: string | null
          password_hash?: string
          portal_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_portal_credentials_portal_id_fkey"
            columns: ["portal_id"]
            isOneToOne: true
            referencedRelation: "customer_portals"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_portal_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          portal_id: string
          token_hash: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          portal_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          portal_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_portal_sessions_portal_id_fkey"
            columns: ["portal_id"]
            isOneToOne: false
            referencedRelation: "customer_portals"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_portals: {
        Row: {
          created_at: string
          customer_id: string
          id: string
          is_active: boolean
          is_public: boolean
          password_enabled: boolean
          permissions: Json
          public_sections: Json
          token: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          id?: string
          is_active?: boolean
          is_public?: boolean
          password_enabled?: boolean
          permissions?: Json
          public_sections?: Json
          token?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          id?: string
          is_active?: boolean
          is_public?: boolean
          password_enabled?: boolean
          permissions?: Json
          public_sections?: Json
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_portals_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: true
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          address_number: string | null
          birth_date: string | null
          celular: string | null
          city: string | null
          company_id: string
          company_name: string | null
          complement: string | null
          created_at: string
          credit_limit: number | null
          custom_fields: Json
          customer_type: Database["public"]["Enums"]["customer_type"]
          deleted_at: string | null
          document: string | null
          email: string | null
          ibge_municipality_code: string | null
          id: string
          inscricao_estadual: string | null
          inscricao_municipal: string | null
          is_deleted: boolean
          is_service_customer: boolean
          is_store_customer: boolean
          label_id: string | null
          lat: number | null
          latitude: number | null
          lead_consent_at: string | null
          lng: number | null
          longitude: number | null
          name: string
          neighborhood: string | null
          nome_fantasia: string | null
          notes: string | null
          origin: string | null
          phone: string | null
          photo_url: string | null
          public_short_code: string | null
          state: string | null
          street_number: string | null
          updated_at: string
          whatsapp_notifications_enabled: boolean
          whatsapp_opt_in_at: string | null
          whatsapp_opt_out_at: string | null
          zip_code: string | null
        }
        Insert: {
          address?: string | null
          address_number?: string | null
          birth_date?: string | null
          celular?: string | null
          city?: string | null
          company_id: string
          company_name?: string | null
          complement?: string | null
          created_at?: string
          credit_limit?: number | null
          custom_fields?: Json
          customer_type?: Database["public"]["Enums"]["customer_type"]
          deleted_at?: string | null
          document?: string | null
          email?: string | null
          ibge_municipality_code?: string | null
          id?: string
          inscricao_estadual?: string | null
          inscricao_municipal?: string | null
          is_deleted?: boolean
          is_service_customer?: boolean
          is_store_customer?: boolean
          label_id?: string | null
          lat?: number | null
          latitude?: number | null
          lead_consent_at?: string | null
          lng?: number | null
          longitude?: number | null
          name: string
          neighborhood?: string | null
          nome_fantasia?: string | null
          notes?: string | null
          origin?: string | null
          phone?: string | null
          photo_url?: string | null
          public_short_code?: string | null
          state?: string | null
          street_number?: string | null
          updated_at?: string
          whatsapp_notifications_enabled?: boolean
          whatsapp_opt_in_at?: string | null
          whatsapp_opt_out_at?: string | null
          zip_code?: string | null
        }
        Update: {
          address?: string | null
          address_number?: string | null
          birth_date?: string | null
          celular?: string | null
          city?: string | null
          company_id?: string
          company_name?: string | null
          complement?: string | null
          created_at?: string
          credit_limit?: number | null
          custom_fields?: Json
          customer_type?: Database["public"]["Enums"]["customer_type"]
          deleted_at?: string | null
          document?: string | null
          email?: string | null
          ibge_municipality_code?: string | null
          id?: string
          inscricao_estadual?: string | null
          inscricao_municipal?: string | null
          is_deleted?: boolean
          is_service_customer?: boolean
          is_store_customer?: boolean
          label_id?: string | null
          lat?: number | null
          latitude?: number | null
          lead_consent_at?: string | null
          lng?: number | null
          longitude?: number | null
          name?: string
          neighborhood?: string | null
          nome_fantasia?: string | null
          notes?: string | null
          origin?: string | null
          phone?: string | null
          photo_url?: string | null
          public_short_code?: string | null
          state?: string | null
          street_number?: string | null
          updated_at?: string
          whatsapp_notifications_enabled?: boolean
          whatsapp_opt_in_at?: string | null
          whatsapp_opt_out_at?: string | null
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_label_id_fkey"
            columns: ["label_id"]
            isOneToOne: false
            referencedRelation: "party_labels"
            referencedColumns: ["id"]
          },
        ]
      }
      db_compute_catalog: {
        Row: {
          baseline_disk_io_mbps: number | null
          captured_at: string
          connections_direct: number | null
          cpu_cores: number | null
          cpu_dedicated: boolean | null
          id: number
          identifier: string | null
          max_disk_io_mbps: number | null
          memory_gb: number
          name: string
          price_hourly: number | null
          price_monthly: number | null
        }
        Insert: {
          baseline_disk_io_mbps?: number | null
          captured_at?: string
          connections_direct?: number | null
          cpu_cores?: number | null
          cpu_dedicated?: boolean | null
          id?: never
          identifier?: string | null
          max_disk_io_mbps?: number | null
          memory_gb: number
          name: string
          price_hourly?: number | null
          price_monthly?: number | null
        }
        Update: {
          baseline_disk_io_mbps?: number | null
          captured_at?: string
          connections_direct?: number | null
          cpu_cores?: number | null
          cpu_dedicated?: boolean | null
          id?: never
          identifier?: string | null
          max_disk_io_mbps?: number | null
          memory_gb?: number
          name?: string
          price_hourly?: number | null
          price_monthly?: number | null
        }
        Relationships: []
      }
      db_health_history: {
        Row: {
          active_queries: number | null
          blocked: number | null
          cache_hit: number | null
          captured_at: string
          conn_max: number | null
          conn_used: number | null
          cpu_idle_seconds: number | null
          cpu_pct: number | null
          cpu_total_seconds: number | null
          disk_io_mbps: number | null
          disk_io_queue: number | null
          disk_io_time_seconds: number | null
          disk_io_util_pct: number | null
          disk_io_weighted_seconds: number | null
          disk_iops: number | null
          disk_pct: number | null
          disk_read_bytes_total: number | null
          disk_read_mbps: number | null
          disk_reads_completed_total: number | null
          disk_write_mbps: number | null
          disk_writes_completed_total: number | null
          disk_written_bytes_total: number | null
          id: number
          major_faults_per_sec: number | null
          major_faults_total: number | null
          mem_available_bytes: number | null
          mem_pct: number | null
          mem_total_bytes: number | null
          raw: Json | null
          sample_elapsed_seconds: number | null
          slow_queries: number | null
          swap_free_bytes: number | null
          swap_in_pages_total: number | null
          swap_io_mbps: number | null
          swap_out_pages_total: number | null
          swap_total_bytes: number | null
          swap_used_pct: number | null
        }
        Insert: {
          active_queries?: number | null
          blocked?: number | null
          cache_hit?: number | null
          captured_at?: string
          conn_max?: number | null
          conn_used?: number | null
          cpu_idle_seconds?: number | null
          cpu_pct?: number | null
          cpu_total_seconds?: number | null
          disk_io_mbps?: number | null
          disk_io_queue?: number | null
          disk_io_time_seconds?: number | null
          disk_io_util_pct?: number | null
          disk_io_weighted_seconds?: number | null
          disk_iops?: number | null
          disk_pct?: number | null
          disk_read_bytes_total?: number | null
          disk_read_mbps?: number | null
          disk_reads_completed_total?: number | null
          disk_write_mbps?: number | null
          disk_writes_completed_total?: number | null
          disk_written_bytes_total?: number | null
          id?: never
          major_faults_per_sec?: number | null
          major_faults_total?: number | null
          mem_available_bytes?: number | null
          mem_pct?: number | null
          mem_total_bytes?: number | null
          raw?: Json | null
          sample_elapsed_seconds?: number | null
          slow_queries?: number | null
          swap_free_bytes?: number | null
          swap_in_pages_total?: number | null
          swap_io_mbps?: number | null
          swap_out_pages_total?: number | null
          swap_total_bytes?: number | null
          swap_used_pct?: number | null
        }
        Update: {
          active_queries?: number | null
          blocked?: number | null
          cache_hit?: number | null
          captured_at?: string
          conn_max?: number | null
          conn_used?: number | null
          cpu_idle_seconds?: number | null
          cpu_pct?: number | null
          cpu_total_seconds?: number | null
          disk_io_mbps?: number | null
          disk_io_queue?: number | null
          disk_io_time_seconds?: number | null
          disk_io_util_pct?: number | null
          disk_io_weighted_seconds?: number | null
          disk_iops?: number | null
          disk_pct?: number | null
          disk_read_bytes_total?: number | null
          disk_read_mbps?: number | null
          disk_reads_completed_total?: number | null
          disk_write_mbps?: number | null
          disk_writes_completed_total?: number | null
          disk_written_bytes_total?: number | null
          id?: never
          major_faults_per_sec?: number | null
          major_faults_total?: number | null
          mem_available_bytes?: number | null
          mem_pct?: number | null
          mem_total_bytes?: number | null
          raw?: Json | null
          sample_elapsed_seconds?: number | null
          slow_queries?: number | null
          swap_free_bytes?: number | null
          swap_in_pages_total?: number | null
          swap_io_mbps?: number | null
          swap_out_pages_total?: number | null
          swap_total_bytes?: number | null
          swap_used_pct?: number | null
        }
        Relationships: []
      }
      destructive_actions_audit: {
        Row: {
          action_type: string
          company_email_snapshot: string | null
          company_id: string | null
          company_name_snapshot: string | null
          created_at: string
          id: string
          ip_address: unknown
          payload: Json
          performed_by: string | null
          performed_by_email: string | null
          performed_by_role: string | null
          user_agent: string | null
        }
        Insert: {
          action_type: string
          company_email_snapshot?: string | null
          company_id?: string | null
          company_name_snapshot?: string | null
          created_at?: string
          id?: string
          ip_address?: unknown
          payload?: Json
          performed_by?: string | null
          performed_by_email?: string | null
          performed_by_role?: string | null
          user_agent?: string | null
        }
        Update: {
          action_type?: string
          company_email_snapshot?: string | null
          company_id?: string | null
          company_name_snapshot?: string | null
          created_at?: string
          id?: string
          ip_address?: unknown
          payload?: Json
          performed_by?: string | null
          performed_by_email?: string | null
          performed_by_role?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "destructive_actions_audit_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      dfe_manifestacao_jobs: {
        Row: {
          bloqueado_em: string | null
          chave: string
          company_id: string
          concluido_em: string | null
          created_at: string
          cstat: string | null
          id: string
          inbound_nfe_id: string
          justificativa: string | null
          protocolo: string | null
          proxima_tentativa_em: string
          solicitado_em: string
          solicitado_por: string | null
          status: string
          tentativas: number
          tipo: string
          ultimo_erro: string | null
          updated_at: string
        }
        Insert: {
          bloqueado_em?: string | null
          chave: string
          company_id: string
          concluido_em?: string | null
          created_at?: string
          cstat?: string | null
          id?: string
          inbound_nfe_id: string
          justificativa?: string | null
          protocolo?: string | null
          proxima_tentativa_em?: string
          solicitado_em?: string
          solicitado_por?: string | null
          status?: string
          tentativas?: number
          tipo: string
          ultimo_erro?: string | null
          updated_at?: string
        }
        Update: {
          bloqueado_em?: string | null
          chave?: string
          company_id?: string
          concluido_em?: string | null
          created_at?: string
          cstat?: string | null
          id?: string
          inbound_nfe_id?: string
          justificativa?: string | null
          protocolo?: string | null
          proxima_tentativa_em?: string
          solicitado_em?: string
          solicitado_por?: string | null
          status?: string
          tentativas?: number
          tipo?: string
          ultimo_erro?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dfe_manifestacao_jobs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dfe_manifestacao_jobs_inbound_nfe_id_fkey"
            columns: ["inbound_nfe_id"]
            isOneToOne: true
            referencedRelation: "inbound_nfe"
            referencedColumns: ["id"]
          },
        ]
      }
      dfe_sync_state: {
        Row: {
          ciclos_sem_documento: number
          company_id: string
          created_at: string
          documentos_ultimo_lote: number | null
          id: string
          janela_fim: string | null
          max_nsu: string | null
          proxima_consulta_em: string
          tipo: string
          ultima_consulta_em: string | null
          ultimo_cstat: string | null
          ultimo_erro: string | null
          ultimo_erro_em: string | null
          ultimo_nsu: string | null
          updated_at: string
        }
        Insert: {
          ciclos_sem_documento?: number
          company_id: string
          created_at?: string
          documentos_ultimo_lote?: number | null
          id?: string
          janela_fim?: string | null
          max_nsu?: string | null
          proxima_consulta_em?: string
          tipo: string
          ultima_consulta_em?: string | null
          ultimo_cstat?: string | null
          ultimo_erro?: string | null
          ultimo_erro_em?: string | null
          ultimo_nsu?: string | null
          updated_at?: string
        }
        Update: {
          ciclos_sem_documento?: number
          company_id?: string
          created_at?: string
          documentos_ultimo_lote?: number | null
          id?: string
          janela_fim?: string | null
          max_nsu?: string | null
          proxima_consulta_em?: string
          tipo?: string
          ultima_consulta_em?: string | null
          ultimo_cstat?: string | null
          ultimo_erro?: string | null
          ultimo_erro_em?: string | null
          ultimo_nsu?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dfe_sync_state_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      disc_assessments: {
        Row: {
          answers: Json | null
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          employee_id: string
          id: string
          locale: string | null
          primary_type: string | null
          profile_code: string | null
          public_short_code: string
          scores: Json | null
          secondary_type: string | null
          show_result_to_employee: boolean | null
          status: string
        }
        Insert: {
          answers?: Json | null
          company_id: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          employee_id: string
          id?: string
          locale?: string | null
          primary_type?: string | null
          profile_code?: string | null
          public_short_code: string
          scores?: Json | null
          secondary_type?: string | null
          show_result_to_employee?: boolean | null
          status?: string
        }
        Update: {
          answers?: Json | null
          company_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          employee_id?: string
          id?: string
          locale?: string | null
          primary_type?: string | null
          profile_code?: string | null
          public_short_code?: string
          scores?: Json | null
          secondary_type?: string | null
          show_result_to_employee?: boolean | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "disc_assessments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disc_assessments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      domiflix_episode_resources: {
        Row: {
          created_at: string
          description: string | null
          episode_id: string
          id: string
          order_index: number
          resource_type: string
          storage_path: string | null
          title: string
          url: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          episode_id: string
          id?: string
          order_index?: number
          resource_type: string
          storage_path?: string | null
          title: string
          url?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          episode_id?: string
          id?: string
          order_index?: number
          resource_type?: string
          storage_path?: string | null
          title?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "domiflix_episode_resources_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "domiflix_episodes"
            referencedColumns: ["id"]
          },
        ]
      }
      domiflix_episode_subtitles: {
        Row: {
          content: string | null
          created_at: string
          episode_id: string
          format: string
          id: string
          is_default: boolean
          label: string
          language_code: string
          order_index: number
          storage_path: string | null
        }
        Insert: {
          content?: string | null
          created_at?: string
          episode_id: string
          format: string
          id?: string
          is_default?: boolean
          label: string
          language_code: string
          order_index?: number
          storage_path?: string | null
        }
        Update: {
          content?: string | null
          created_at?: string
          episode_id?: string
          format?: string
          id?: string
          is_default?: boolean
          label?: string
          language_code?: string
          order_index?: number
          storage_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "domiflix_episode_subtitles_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "domiflix_episodes"
            referencedColumns: ["id"]
          },
        ]
      }
      domiflix_episodes: {
        Row: {
          created_at: string
          description: string | null
          duration_minutes: number | null
          episode_number: number | null
          id: string
          is_active: boolean
          mobile_video_id: string | null
          mobile_video_type: string | null
          order_index: number
          recorded_at: string | null
          season_id: string | null
          thumbnail_url: string | null
          title: string
          title_id: string
          video_id: string | null
          video_type: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          episode_number?: number | null
          id?: string
          is_active?: boolean
          mobile_video_id?: string | null
          mobile_video_type?: string | null
          order_index?: number
          recorded_at?: string | null
          season_id?: string | null
          thumbnail_url?: string | null
          title: string
          title_id: string
          video_id?: string | null
          video_type?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          episode_number?: number | null
          id?: string
          is_active?: boolean
          mobile_video_id?: string | null
          mobile_video_type?: string | null
          order_index?: number
          recorded_at?: string | null
          season_id?: string | null
          thumbnail_url?: string | null
          title?: string
          title_id?: string
          video_id?: string | null
          video_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "domiflix_episodes_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "domiflix_seasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "domiflix_episodes_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "domiflix_titles"
            referencedColumns: ["id"]
          },
        ]
      }
      domiflix_intro_acknowledgements: {
        Row: {
          company_id: string
          completed_at: string
          episode_id: string
          learning_path_id: string
          understood_at: string
          user_id: string
        }
        Insert: {
          company_id: string
          completed_at?: string
          episode_id: string
          learning_path_id: string
          understood_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          completed_at?: string
          episode_id?: string
          learning_path_id?: string
          understood_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "domiflix_intro_acknowledgements_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "domiflix_intro_acknowledgements_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "domiflix_episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "domiflix_intro_acknowledgements_learning_path_id_fkey"
            columns: ["learning_path_id"]
            isOneToOne: false
            referencedRelation: "domiflix_learning_paths"
            referencedColumns: ["id"]
          },
        ]
      }
      domiflix_learning_paths: {
        Row: {
          cover_url: string | null
          created_at: string
          description: string | null
          id: string
          intro_gate_enabled_at: string | null
          is_active: boolean
          is_onboarding: boolean
          order_index: number
          slug: string
          title: string
          updated_at: string
        }
        Insert: {
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          intro_gate_enabled_at?: string | null
          is_active?: boolean
          is_onboarding?: boolean
          order_index?: number
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          intro_gate_enabled_at?: string | null
          is_active?: boolean
          is_onboarding?: boolean
          order_index?: number
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      domiflix_seasons: {
        Row: {
          created_at: string
          description: string | null
          id: string
          order_index: number
          season_number: number
          title: string
          title_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          order_index?: number
          season_number: number
          title: string
          title_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          order_index?: number
          season_number?: number
          title?: string
          title_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "domiflix_seasons_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "domiflix_titles"
            referencedColumns: ["id"]
          },
        ]
      }
      domiflix_section_titles: {
        Row: {
          id: string
          order_index: number
          section_id: string
          title_id: string
        }
        Insert: {
          id?: string
          order_index?: number
          section_id: string
          title_id: string
        }
        Update: {
          id?: string
          order_index?: number
          section_id?: string
          title_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "domiflix_section_titles_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "domiflix_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "domiflix_section_titles_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "domiflix_titles"
            referencedColumns: ["id"]
          },
        ]
      }
      domiflix_sections: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          label: string
          order_index: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          label: string
          order_index?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          label?: string
          order_index?: number
          updated_at?: string
        }
        Relationships: []
      }
      domiflix_title_modules: {
        Row: {
          created_at: string
          module_code: string
          title_id: string
        }
        Insert: {
          created_at?: string
          module_code: string
          title_id: string
        }
        Update: {
          created_at?: string
          module_code?: string
          title_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "domiflix_title_modules_module_code_fkey"
            columns: ["module_code"]
            isOneToOne: false
            referencedRelation: "subscription_modules"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "domiflix_title_modules_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "domiflix_titles"
            referencedColumns: ["id"]
          },
        ]
      }
      domiflix_titles: {
        Row: {
          banner_url: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          is_featured: boolean
          learning_path_id: string
          live_scheduled_at: string | null
          live_url: string | null
          logo_url: string | null
          order_index: number
          required_screen_keys: string[]
          tags: string[]
          thumbnail_url: string | null
          title: string
          track_group: string
          track_order: number
          type: string
          updated_at: string
        }
        Insert: {
          banner_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          learning_path_id: string
          live_scheduled_at?: string | null
          live_url?: string | null
          logo_url?: string | null
          order_index?: number
          required_screen_keys?: string[]
          tags?: string[]
          thumbnail_url?: string | null
          title: string
          track_group?: string
          track_order?: number
          type?: string
          updated_at?: string
        }
        Update: {
          banner_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          learning_path_id?: string
          live_scheduled_at?: string | null
          live_url?: string | null
          logo_url?: string | null
          order_index?: number
          required_screen_keys?: string[]
          tags?: string[]
          thumbnail_url?: string | null
          title?: string
          track_group?: string
          track_order?: number
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "domiflix_titles_learning_path_id_fkey"
            columns: ["learning_path_id"]
            isOneToOne: false
            referencedRelation: "domiflix_learning_paths"
            referencedColumns: ["id"]
          },
        ]
      }
      domiflix_user_onboarding: {
        Row: {
          company_id: string
          core_completed_at: string | null
          created_at: string
          dismissed_until: string | null
          last_progress_at: string | null
          last_reminder_at: string | null
          updated_at: string
          user_id: string
          window_started_at: string
        }
        Insert: {
          company_id: string
          core_completed_at?: string | null
          created_at?: string
          dismissed_until?: string | null
          last_progress_at?: string | null
          last_reminder_at?: string | null
          updated_at?: string
          user_id: string
          window_started_at: string
        }
        Update: {
          company_id?: string
          core_completed_at?: string | null
          created_at?: string
          dismissed_until?: string | null
          last_progress_at?: string | null
          last_reminder_at?: string | null
          updated_at?: string
          user_id?: string
          window_started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "domiflix_user_onboarding_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      domiflix_user_preferences: {
        Row: {
          domiflix_avatar_url: string | null
          domiflix_display_name: string | null
          playback_speed: number
          updated_at: string
          user_id: string
        }
        Insert: {
          domiflix_avatar_url?: string | null
          domiflix_display_name?: string | null
          playback_speed?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          domiflix_avatar_url?: string | null
          domiflix_display_name?: string | null
          playback_speed?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      domiflix_user_progress: {
        Row: {
          company_id: string | null
          completed: boolean
          duration_seconds: number
          episode_id: string
          id: string
          last_progress_at: string | null
          progress_seconds: number
          title_id: string
          user_id: string
          watched_at: string
        }
        Insert: {
          company_id?: string | null
          completed?: boolean
          duration_seconds?: number
          episode_id: string
          id?: string
          last_progress_at?: string | null
          progress_seconds?: number
          title_id: string
          user_id: string
          watched_at?: string
        }
        Update: {
          company_id?: string | null
          completed?: boolean
          duration_seconds?: number
          episode_id?: string
          id?: string
          last_progress_at?: string | null
          progress_seconds?: number
          title_id?: string
          user_id?: string
          watched_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "domiflix_user_progress_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "domiflix_user_progress_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "domiflix_episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "domiflix_user_progress_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "domiflix_titles"
            referencedColumns: ["id"]
          },
        ]
      }
      domiflix_user_track_modules: {
        Row: {
          company_id: string
          selected: boolean
          title_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          company_id: string
          selected?: boolean
          title_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          selected?: boolean
          title_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "domiflix_user_track_modules_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "domiflix_user_track_modules_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "domiflix_titles"
            referencedColumns: ["id"]
          },
        ]
      }
      domiflix_watchlist: {
        Row: {
          added_at: string
          id: string
          title_id: string
          user_id: string
        }
        Insert: {
          added_at?: string
          id?: string
          title_id: string
          user_id: string
        }
        Update: {
          added_at?: string
          id?: string
          title_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "domiflix_watchlist_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "domiflix_titles"
            referencedColumns: ["id"]
          },
        ]
      }
      dre_groups: {
        Row: {
          company_id: string
          created_at: string
          id: string
          is_active: boolean
          is_system: boolean
          name: string
          nature: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_system?: boolean
          name: string
          nature: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_system?: boolean
          name?: string
          nature?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dre_groups_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      dre_layout_calculation_sources: {
        Row: {
          calculation_node_id: string
          company_id: string
          created_at: string
          layout_id: string
          macro_node_id: string
        }
        Insert: {
          calculation_node_id: string
          company_id: string
          created_at?: string
          layout_id: string
          macro_node_id: string
        }
        Update: {
          calculation_node_id?: string
          company_id?: string
          created_at?: string
          layout_id?: string
          macro_node_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dre_layout_calculation_sources_calculation_fkey"
            columns: ["calculation_node_id", "layout_id", "company_id"]
            isOneToOne: false
            referencedRelation: "dre_layout_nodes"
            referencedColumns: ["id", "layout_id", "company_id"]
          },
          {
            foreignKeyName: "dre_layout_calculation_sources_layout_fkey"
            columns: ["layout_id", "company_id"]
            isOneToOne: false
            referencedRelation: "dre_layouts"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "dre_layout_calculation_sources_macro_fkey"
            columns: ["macro_node_id", "layout_id", "company_id"]
            isOneToOne: false
            referencedRelation: "dre_layout_nodes"
            referencedColumns: ["id", "layout_id", "company_id"]
          },
        ]
      }
      dre_layout_category_assignments: {
        Row: {
          category_id: string | null
          category_name_snapshot: string
          category_type_snapshot: string
          classification: string
          company_id: string
          created_at: string
          group_id: string | null
          id: string
          layout_id: string
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          category_name_snapshot: string
          category_type_snapshot: string
          classification?: string
          company_id: string
          created_at?: string
          group_id?: string | null
          id?: string
          layout_id: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          category_name_snapshot?: string
          category_type_snapshot?: string
          classification?: string
          company_id?: string
          created_at?: string
          group_id?: string | null
          id?: string
          layout_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dre_layout_category_assignments_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dre_layout_category_assignments_group_fkey"
            columns: ["group_id", "layout_id", "company_id"]
            isOneToOne: false
            referencedRelation: "dre_layout_groups"
            referencedColumns: ["id", "layout_id", "company_id"]
          },
          {
            foreignKeyName: "dre_layout_category_assignments_layout_fkey"
            columns: ["layout_id", "company_id"]
            isOneToOne: false
            referencedRelation: "dre_layouts"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      dre_layout_events: {
        Row: {
          actor_id: string | null
          company_id: string
          created_at: string
          event_type: string
          id: number
          layout_id: string | null
          metadata: Json
        }
        Insert: {
          actor_id?: string | null
          company_id: string
          created_at?: string
          event_type: string
          id?: number
          layout_id?: string | null
          metadata?: Json
        }
        Update: {
          actor_id?: string | null
          company_id?: string
          created_at?: string
          event_type?: string
          id?: number
          layout_id?: string | null
          metadata?: Json
        }
        Relationships: [
          {
            foreignKeyName: "dre_layout_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dre_layout_events_layout_id_fkey"
            columns: ["layout_id"]
            isOneToOne: false
            referencedRelation: "dre_layouts"
            referencedColumns: ["id"]
          },
        ]
      }
      dre_layout_groups: {
        Row: {
          company_id: string
          created_at: string
          id: string
          layout_id: string
          macro_node_id: string
          name: string
          sort_order: number
          stable_key: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          layout_id: string
          macro_node_id: string
          name: string
          sort_order: number
          stable_key?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          layout_id?: string
          macro_node_id?: string
          name?: string
          sort_order?: number
          stable_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dre_layout_groups_layout_fkey"
            columns: ["layout_id", "company_id"]
            isOneToOne: false
            referencedRelation: "dre_layouts"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "dre_layout_groups_macro_fkey"
            columns: ["macro_node_id", "layout_id", "company_id"]
            isOneToOne: false
            referencedRelation: "dre_layout_nodes"
            referencedColumns: ["id", "layout_id", "company_id"]
          },
        ]
      }
      dre_layout_nodes: {
        Row: {
          affects_result: boolean | null
          calculation_kind: string | null
          company_id: string
          created_at: string
          entry_kind: string | null
          id: string
          is_percentage_base: boolean
          label: string
          layout_id: string
          node_type: string
          show_when_zero: boolean
          sort_order: number
          stable_key: string
          updated_at: string
        }
        Insert: {
          affects_result?: boolean | null
          calculation_kind?: string | null
          company_id: string
          created_at?: string
          entry_kind?: string | null
          id?: string
          is_percentage_base?: boolean
          label: string
          layout_id: string
          node_type: string
          show_when_zero?: boolean
          sort_order: number
          stable_key?: string
          updated_at?: string
        }
        Update: {
          affects_result?: boolean | null
          calculation_kind?: string | null
          company_id?: string
          created_at?: string
          entry_kind?: string | null
          id?: string
          is_percentage_base?: boolean
          label?: string
          layout_id?: string
          node_type?: string
          show_when_zero?: boolean
          sort_order?: number
          stable_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dre_layout_nodes_layout_fkey"
            columns: ["layout_id", "company_id"]
            isOneToOne: false
            referencedRelation: "dre_layouts"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      dre_layout_profiles: {
        Row: {
          active_layout_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_archived: boolean
          name: string
          updated_at: string
        }
        Insert: {
          active_layout_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_archived?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          active_layout_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_archived?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dre_layout_profiles_active_layout_fkey"
            columns: ["active_layout_id", "company_id"]
            isOneToOne: false
            referencedRelation: "dre_layouts"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "dre_layout_profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      dre_layout_source_assignments: {
        Row: {
          classification: string
          company_id: string
          created_at: string
          group_id: string | null
          id: string
          layout_id: string
          source_key: string
          updated_at: string
        }
        Insert: {
          classification?: string
          company_id: string
          created_at?: string
          group_id?: string | null
          id?: string
          layout_id: string
          source_key: string
          updated_at?: string
        }
        Update: {
          classification?: string
          company_id?: string
          created_at?: string
          group_id?: string | null
          id?: string
          layout_id?: string
          source_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dre_layout_source_assignments_group_fkey"
            columns: ["group_id", "layout_id", "company_id"]
            isOneToOne: false
            referencedRelation: "dre_layout_groups"
            referencedColumns: ["id", "layout_id", "company_id"]
          },
          {
            foreignKeyName: "dre_layout_source_assignments_layout_fkey"
            columns: ["layout_id", "company_id"]
            isOneToOne: false
            referencedRelation: "dre_layouts"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      dre_layouts: {
        Row: {
          archived_at: string | null
          cloned_from_layout_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          profile_id: string
          published_at: string | null
          published_by: string | null
          status: string
          updated_at: string
          version: number
        }
        Insert: {
          archived_at?: string | null
          cloned_from_layout_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          profile_id: string
          published_at?: string | null
          published_by?: string | null
          status?: string
          updated_at?: string
          version: number
        }
        Update: {
          archived_at?: string | null
          cloned_from_layout_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          profile_id?: string
          published_at?: string | null
          published_by?: string | null
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "dre_layouts_cloned_from_layout_id_fkey"
            columns: ["cloned_from_layout_id"]
            isOneToOne: false
            referencedRelation: "dre_layouts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dre_layouts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dre_layouts_profile_fkey"
            columns: ["profile_id", "company_id"]
            isOneToOne: false
            referencedRelation: "dre_layout_profiles"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      employee_contracts: {
        Row: {
          amount: number
          billing_type: string
          company_id: string
          created_at: string
          employee_id: string
          end_date: string | null
          id: string
          notes: string | null
          payment_day: number | null
          readjustment_percent: number | null
          start_date: string
          status: string
          updated_at: string
        }
        Insert: {
          amount?: number
          billing_type: string
          company_id: string
          created_at?: string
          employee_id: string
          end_date?: string | null
          id?: string
          notes?: string | null
          payment_day?: number | null
          readjustment_percent?: number | null
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          billing_type?: string
          company_id?: string
          created_at?: string
          employee_id?: string
          end_date?: string | null
          id?: string
          notes?: string | null
          payment_day?: number | null
          readjustment_percent?: number | null
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_contracts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_contracts_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_face_calibration_attempts: {
        Row: {
          avg_distance: number | null
          company_id: string
          created_at: string
          employee_id: string
          id: string
          min_distance: number | null
          model_version: string
          quality_score: number
          status: string
          template_count: number
        }
        Insert: {
          avg_distance?: number | null
          company_id: string
          created_at?: string
          employee_id: string
          id?: string
          min_distance?: number | null
          model_version: string
          quality_score: number
          status: string
          template_count?: number
        }
        Update: {
          avg_distance?: number | null
          company_id?: string
          created_at?: string
          employee_id?: string
          id?: string
          min_distance?: number | null
          model_version?: string
          quality_score?: number
          status?: string
          template_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "employee_face_calibration_attempts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_face_calibration_attempts_employee_company_fkey"
            columns: ["employee_id", "company_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      employee_face_enrollment_tokens: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          employee_id: string
          expires_at: string
          id: string
          revoked_at: string | null
          token_hash: string
          used_at: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          employee_id: string
          expires_at: string
          id?: string
          revoked_at?: string | null
          token_hash: string
          used_at?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          employee_id?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          token_hash?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_face_enrollment_tokens_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_face_enrollment_tokens_employee_company_fkey"
            columns: ["employee_id", "company_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      employee_face_match_attempts: {
        Row: {
          best_distance: number | null
          candidate_count: number
          company_id: string
          consumed_at: string | null
          created_at: string
          employee_id: string | null
          expected_type: string | null
          expires_at: string | null
          id: string
          model_version: string
          proof_hash: string | null
          quality_score: number
          second_distance: number | null
          status: string
        }
        Insert: {
          best_distance?: number | null
          candidate_count?: number
          company_id: string
          consumed_at?: string | null
          created_at?: string
          employee_id?: string | null
          expected_type?: string | null
          expires_at?: string | null
          id?: string
          model_version: string
          proof_hash?: string | null
          quality_score: number
          second_distance?: number | null
          status: string
        }
        Update: {
          best_distance?: number | null
          candidate_count?: number
          company_id?: string
          consumed_at?: string | null
          created_at?: string
          employee_id?: string | null
          expected_type?: string | null
          expires_at?: string | null
          id?: string
          model_version?: string
          proof_hash?: string | null
          quality_score?: number
          second_distance?: number | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_face_match_attempts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_face_match_attempts_employee_company_fkey"
            columns: ["employee_id", "company_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      employee_face_templates: {
        Row: {
          company_id: string
          created_at: string
          embedding: number[]
          employee_id: string
          id: string
          model_version: string
          quality_score: number | null
        }
        Insert: {
          company_id: string
          created_at?: string
          embedding: number[]
          employee_id: string
          id?: string
          model_version: string
          quality_score?: number | null
        }
        Update: {
          company_id?: string
          created_at?: string
          embedding?: number[]
          employee_id?: string
          id?: string
          model_version?: string
          quality_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_face_templates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_face_templates_employee_company_fkey"
            columns: ["employee_id", "company_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      employee_movements: {
        Row: {
          amount: number
          balance_after: number
          created_at: string
          created_by: string | null
          description: string | null
          employee_id: string
          financial_transaction_id: string | null
          id: string
          idempotency_key: string | null
          movement_order: number
          payment_details: Json | null
          payment_method: string | null
          type: string
        }
        Insert: {
          amount?: number
          balance_after?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          employee_id: string
          financial_transaction_id?: string | null
          id?: string
          idempotency_key?: string | null
          movement_order?: number
          payment_details?: Json | null
          payment_method?: string | null
          type: string
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          employee_id?: string
          financial_transaction_id?: string | null
          id?: string
          idempotency_key?: string | null
          movement_order?: number
          payment_details?: Json | null
          payment_method?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_movements_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_movements_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_ponto_pins: {
        Row: {
          company_id: string
          employee_id: string
          failed_count: number
          locked_until: string | null
          pin_hash: string
          set_at: string
        }
        Insert: {
          company_id: string
          employee_id: string
          failed_count?: number
          locked_until?: string | null
          pin_hash: string
          set_at?: string
        }
        Update: {
          company_id?: string
          employee_id?: string
          failed_count?: number
          locked_until?: string | null
          pin_hash?: string
          set_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_ponto_pins_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_ponto_pins_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          address: string | null
          cbo: string | null
          company_id: string
          cpf: string | null
          created_at: string
          dependents_count: number
          email: string | null
          employment_regime: string
          hire_date: string | null
          id: string
          is_active: boolean
          matricula: string | null
          monthly_cost: number | null
          monthly_cost_breakdown: Json | null
          name: string
          payment_day: number | null
          payment_day_2: number | null
          payment_day_type: string
          payment_frequency: string
          payment_weekday: number | null
          phone: string | null
          photo_url: string | null
          pix_key: string | null
          pj_cnpj: string | null
          pj_is_mei: boolean
          pj_legal_name: string | null
          ponto_enabled: boolean
          ponto_slug: string | null
          position: string | null
          public_short_code: string | null
          salary: number | null
          updated_at: string
          user_id: string | null
          vt_enabled: boolean
          vt_monthly_value: number
        }
        Insert: {
          address?: string | null
          cbo?: string | null
          company_id: string
          cpf?: string | null
          created_at?: string
          dependents_count?: number
          email?: string | null
          employment_regime?: string
          hire_date?: string | null
          id?: string
          is_active?: boolean
          matricula?: string | null
          monthly_cost?: number | null
          monthly_cost_breakdown?: Json | null
          name: string
          payment_day?: number | null
          payment_day_2?: number | null
          payment_day_type?: string
          payment_frequency?: string
          payment_weekday?: number | null
          phone?: string | null
          photo_url?: string | null
          pix_key?: string | null
          pj_cnpj?: string | null
          pj_is_mei?: boolean
          pj_legal_name?: string | null
          ponto_enabled?: boolean
          ponto_slug?: string | null
          position?: string | null
          public_short_code?: string | null
          salary?: number | null
          updated_at?: string
          user_id?: string | null
          vt_enabled?: boolean
          vt_monthly_value?: number
        }
        Update: {
          address?: string | null
          cbo?: string | null
          company_id?: string
          cpf?: string | null
          created_at?: string
          dependents_count?: number
          email?: string | null
          employment_regime?: string
          hire_date?: string | null
          id?: string
          is_active?: boolean
          matricula?: string | null
          monthly_cost?: number | null
          monthly_cost_breakdown?: Json | null
          name?: string
          payment_day?: number | null
          payment_day_2?: number | null
          payment_day_type?: string
          payment_frequency?: string
          payment_weekday?: number | null
          phone?: string | null
          photo_url?: string | null
          pix_key?: string | null
          pj_cnpj?: string | null
          pj_is_mei?: boolean
          pj_legal_name?: string | null
          ponto_enabled?: boolean
          ponto_slug?: string | null
          position?: string | null
          public_short_code?: string | null
          salary?: number | null
          updated_at?: string
          user_id?: string | null
          vt_enabled?: boolean
          vt_monthly_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "employees_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment: {
        Row: {
          attachments_public: boolean
          brand: string | null
          capacity: string | null
          category_id: string | null
          company_id: string
          created_at: string
          custom_fields: Json | null
          customer_id: string
          id: string
          identifier: string | null
          install_date: string | null
          location: string | null
          model: string | null
          name: string
          notes: string | null
          photo_url: string | null
          public_short_code: string | null
          serial_number: string | null
          status: string
          updated_at: string
          warranty_until: string | null
        }
        Insert: {
          attachments_public?: boolean
          brand?: string | null
          capacity?: string | null
          category_id?: string | null
          company_id: string
          created_at?: string
          custom_fields?: Json | null
          customer_id: string
          id?: string
          identifier?: string | null
          install_date?: string | null
          location?: string | null
          model?: string | null
          name: string
          notes?: string | null
          photo_url?: string | null
          public_short_code?: string | null
          serial_number?: string | null
          status?: string
          updated_at?: string
          warranty_until?: string | null
        }
        Update: {
          attachments_public?: boolean
          brand?: string | null
          capacity?: string | null
          category_id?: string | null
          company_id?: string
          created_at?: string
          custom_fields?: Json | null
          customer_id?: string
          id?: string
          identifier?: string | null
          install_date?: string | null
          location?: string | null
          model?: string | null
          name?: string
          notes?: string | null
          photo_url?: string | null
          public_short_code?: string | null
          serial_number?: string | null
          status?: string
          updated_at?: string
          warranty_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "equipment_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "equipment_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_attachments: {
        Row: {
          created_at: string
          description: string | null
          equipment_id: string
          file_name: string
          file_type: string | null
          file_url: string
          id: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          equipment_id: string
          file_name: string
          file_type?: string | null
          file_url: string
          id?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          equipment_id?: string
          file_name?: string
          file_type?: string | null
          file_url?: string
          id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "equipment_attachments_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_brands: {
        Row: {
          created_at: string
          id: string
          logo_url: string | null
          name: string
          slug: string | null
          sort: number
        }
        Insert: {
          created_at?: string
          id?: string
          logo_url?: string | null
          name: string
          slug?: string | null
          sort?: number
        }
        Update: {
          created_at?: string
          id?: string
          logo_url?: string | null
          name?: string
          slug?: string | null
          sort?: number
        }
        Relationships: []
      }
      equipment_categories: {
        Row: {
          color: string
          company_id: string
          created_at: string
          description: string | null
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          color?: string
          company_id: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          color?: string
          company_id?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipment_categories_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_error_codes: {
        Row: {
          code: string
          component: string | null
          created_at: string
          description: string | null
          diagnosis: string | null
          i18n: Json | null
          id: string
          model_id: string
          solution: string | null
          title: string | null
        }
        Insert: {
          code: string
          component?: string | null
          created_at?: string
          description?: string | null
          diagnosis?: string | null
          i18n?: Json | null
          id?: string
          model_id: string
          solution?: string | null
          title?: string | null
        }
        Update: {
          code?: string
          component?: string | null
          created_at?: string
          description?: string | null
          diagnosis?: string | null
          i18n?: Json | null
          id?: string
          model_id?: string
          solution?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "equipment_error_codes_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "equipment_models"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_field_config: {
        Row: {
          company_id: string
          created_at: string
          field_key: string
          field_type: string
          id: string
          is_required: boolean
          is_visible: boolean
          is_visible_in_portal: boolean
          label: string
          options: Json | null
          position: number
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          field_key: string
          field_type?: string
          id?: string
          is_required?: boolean
          is_visible?: boolean
          is_visible_in_portal?: boolean
          label: string
          options?: Json | null
          position?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          field_key?: string
          field_type?: string
          id?: string
          is_required?: boolean
          is_visible?: boolean
          is_visible_in_portal?: boolean
          label?: string
          options?: Json | null
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipment_field_config_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_label_assignments: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          equipment_id: string
          label_id: string
          position: number
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          equipment_id: string
          label_id: string
          position?: number
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          equipment_id?: string
          label_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "equipment_label_assignments_equipment_id_company_id_fkey"
            columns: ["equipment_id", "company_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "equipment_label_assignments_label_id_company_id_fkey"
            columns: ["label_id", "company_id"]
            isOneToOne: false
            referencedRelation: "party_labels"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      equipment_model_categories: {
        Row: {
          created_at: string
          domain: string
          i18n: Json | null
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          domain?: string
          i18n?: Json | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          domain?: string
          i18n?: Json | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      equipment_models: {
        Row: {
          brand_id: string
          category_id: string | null
          code: string | null
          compressor_model_id: string | null
          consumo_kwh_mes: number | null
          created_at: string
          domain: string
          i18n: Json | null
          id: string
          image_url: string | null
          manual_type: string | null
          manual_url: string | null
          name: string
          potencia_w: number | null
          refrigerant: string | null
        }
        Insert: {
          brand_id: string
          category_id?: string | null
          code?: string | null
          compressor_model_id?: string | null
          consumo_kwh_mes?: number | null
          created_at?: string
          domain?: string
          i18n?: Json | null
          id?: string
          image_url?: string | null
          manual_type?: string | null
          manual_url?: string | null
          name: string
          potencia_w?: number | null
          refrigerant?: string | null
        }
        Update: {
          brand_id?: string
          category_id?: string | null
          code?: string | null
          compressor_model_id?: string | null
          consumo_kwh_mes?: number | null
          created_at?: string
          domain?: string
          i18n?: Json | null
          id?: string
          image_url?: string | null
          manual_type?: string | null
          manual_url?: string | null
          name?: string
          potencia_w?: number | null
          refrigerant?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "equipment_models_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "equipment_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_models_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "equipment_model_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_models_compressor_model_id_fkey"
            columns: ["compressor_model_id"]
            isOneToOne: false
            referencedRelation: "equipment_models"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_number_counters: {
        Row: {
          company_id: string
          next_value: number
        }
        Insert: {
          company_id: string
          next_value?: number
        }
        Update: {
          company_id?: string
          next_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "equipment_number_counters_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_tasks: {
        Row: {
          assigned_to: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          equipment_id: string
          id: string
          is_completed: boolean
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          equipment_id: string
          id?: string
          is_completed?: boolean
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          equipment_id?: string
          id?: string
          is_completed?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipment_tasks_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_accounts: {
        Row: {
          bank_name: string | null
          closing_day: number | null
          color: string
          company_id: string
          created_at: string
          credit_limit: number | null
          due_day: number | null
          icon: string | null
          id: string
          initial_balance: number
          institution_code: number | null
          institution_ispb: string | null
          institution_name: string | null
          is_active: boolean
          is_cash_account: boolean
          name: string
          payment_due_days: number | null
          sort_order: number | null
          type: string
          updated_at: string
        }
        Insert: {
          bank_name?: string | null
          closing_day?: number | null
          color?: string
          company_id: string
          created_at?: string
          credit_limit?: number | null
          due_day?: number | null
          icon?: string | null
          id?: string
          initial_balance?: number
          institution_code?: number | null
          institution_ispb?: string | null
          institution_name?: string | null
          is_active?: boolean
          is_cash_account?: boolean
          name: string
          payment_due_days?: number | null
          sort_order?: number | null
          type?: string
          updated_at?: string
        }
        Update: {
          bank_name?: string | null
          closing_day?: number | null
          color?: string
          company_id?: string
          created_at?: string
          credit_limit?: number | null
          due_day?: number | null
          icon?: string | null
          id?: string
          initial_balance?: number
          institution_code?: number | null
          institution_ispb?: string | null
          institution_name?: string | null
          is_active?: boolean
          is_cash_account?: boolean
          name?: string
          payment_due_days?: number | null
          sort_order?: number | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_accounts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_categories: {
        Row: {
          color: string
          company_id: string | null
          created_at: string
          dfc_group: string | null
          dre_group: string | null
          dre_group_id: string | null
          icon: string | null
          id: string
          is_active: boolean
          is_system: boolean
          name: string
          parent_id: string | null
          sort_order: number | null
          type: string
          updated_at: string
        }
        Insert: {
          color?: string
          company_id?: string | null
          created_at?: string
          dfc_group?: string | null
          dre_group?: string | null
          dre_group_id?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          is_system?: boolean
          name: string
          parent_id?: string | null
          sort_order?: number | null
          type?: string
          updated_at?: string
        }
        Update: {
          color?: string
          company_id?: string | null
          created_at?: string
          dfc_group?: string | null
          dre_group?: string | null
          dre_group_id?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          is_system?: boolean
          name?: string
          parent_id?: string | null
          sort_order?: number | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_categories_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_categories_dre_group_id_fkey"
            columns: ["dre_group_id"]
            isOneToOne: false
            referencedRelation: "dre_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_import_rows: {
        Row: {
          company_id: string
          content_key: string
          created_at: string
          financial_transaction_id: string
          id: string
          import_id: string
          row_number: number
        }
        Insert: {
          company_id: string
          content_key: string
          created_at?: string
          financial_transaction_id: string
          id?: string
          import_id: string
          row_number: number
        }
        Update: {
          company_id?: string
          content_key?: string
          created_at?: string
          financial_transaction_id?: string
          id?: string
          import_id?: string
          row_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "financial_import_rows_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_import_rows_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_import_rows_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "financial_imports"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_imports: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          created_count: number
          file_hash: string
          file_name: string | null
          id: string
          reverted_at: string | null
          reverted_by: string | null
          row_count: number
          skipped_count: number
          source: string
          status: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          created_count?: number
          file_hash: string
          file_name?: string | null
          id?: string
          reverted_at?: string | null
          reverted_by?: string | null
          row_count?: number
          skipped_count?: number
          source?: string
          status?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          created_count?: number
          file_hash?: string
          file_name?: string | null
          id?: string
          reverted_at?: string | null
          reverted_by?: string | null
          row_count?: number
          skipped_count?: number
          source?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_imports_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_transaction_attachments: {
        Row: {
          file_name: string
          id: string
          mime_type: string | null
          size_bytes: number | null
          storage_path: string
          transaction_id: string
          uploaded_at: string
          uploaded_by: string | null
        }
        Insert: {
          file_name: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path: string
          transaction_id: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          file_name?: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string
          transaction_id?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "financial_transaction_attachments_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_transactions: {
        Row: {
          account_id: string | null
          accrual_amount: number | null
          amount: number
          amount_received: number
          asaas_payment_id: string | null
          bill_id: string | null
          billing_reminder_resolved_at: string | null
          billing_reminder_resolved_by: string | null
          cancelled_at: string | null
          cancelled_reason: string | null
          card_installments: number | null
          category: string | null
          company_id: string
          contract_id: string | null
          cost_center_id: string | null
          created_at: string
          created_by: string | null
          credit_card_bill_date: string | null
          customer_id: string | null
          description: string
          due_date: string | null
          employee_id: string | null
          id: string
          installment_group_id: string | null
          installment_number: number | null
          installment_total: number | null
          is_paid: boolean | null
          notes: string | null
          origin: string
          paid_date: string | null
          paid_marked_at: string | null
          paid_marked_by: string | null
          parent_transaction_id: string | null
          payment_group_id: string | null
          payment_method: string | null
          payroll_kind: string | null
          payroll_period: string | null
          receipt_url: string | null
          service_order_id: string | null
          supplier_id: string | null
          tenant_charge_id: string | null
          transaction_date: string
          transaction_type: Database["public"]["Enums"]["transaction_type"]
          transfer_pair_id: string | null
          updated_at: string
        }
        Insert: {
          account_id?: string | null
          accrual_amount?: number | null
          amount: number
          amount_received?: number
          asaas_payment_id?: string | null
          bill_id?: string | null
          billing_reminder_resolved_at?: string | null
          billing_reminder_resolved_by?: string | null
          cancelled_at?: string | null
          cancelled_reason?: string | null
          card_installments?: number | null
          category?: string | null
          company_id: string
          contract_id?: string | null
          cost_center_id?: string | null
          created_at?: string
          created_by?: string | null
          credit_card_bill_date?: string | null
          customer_id?: string | null
          description: string
          due_date?: string | null
          employee_id?: string | null
          id?: string
          installment_group_id?: string | null
          installment_number?: number | null
          installment_total?: number | null
          is_paid?: boolean | null
          notes?: string | null
          origin?: string
          paid_date?: string | null
          paid_marked_at?: string | null
          paid_marked_by?: string | null
          parent_transaction_id?: string | null
          payment_group_id?: string | null
          payment_method?: string | null
          payroll_kind?: string | null
          payroll_period?: string | null
          receipt_url?: string | null
          service_order_id?: string | null
          supplier_id?: string | null
          tenant_charge_id?: string | null
          transaction_date: string
          transaction_type: Database["public"]["Enums"]["transaction_type"]
          transfer_pair_id?: string | null
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          accrual_amount?: number | null
          amount?: number
          amount_received?: number
          asaas_payment_id?: string | null
          bill_id?: string | null
          billing_reminder_resolved_at?: string | null
          billing_reminder_resolved_by?: string | null
          cancelled_at?: string | null
          cancelled_reason?: string | null
          card_installments?: number | null
          category?: string | null
          company_id?: string
          contract_id?: string | null
          cost_center_id?: string | null
          created_at?: string
          created_by?: string | null
          credit_card_bill_date?: string | null
          customer_id?: string | null
          description?: string
          due_date?: string | null
          employee_id?: string | null
          id?: string
          installment_group_id?: string | null
          installment_number?: number | null
          installment_total?: number | null
          is_paid?: boolean | null
          notes?: string | null
          origin?: string
          paid_date?: string | null
          paid_marked_at?: string | null
          paid_marked_by?: string | null
          parent_transaction_id?: string | null
          payment_group_id?: string | null
          payment_method?: string | null
          payroll_kind?: string | null
          payroll_period?: string | null
          receipt_url?: string | null
          service_order_id?: string | null
          supplier_id?: string | null
          tenant_charge_id?: string | null
          transaction_date?: string
          transaction_type?: Database["public"]["Enums"]["transaction_type"]
          transfer_pair_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "credit_card_bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_health_status"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "financial_transactions_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_parent_transaction_id_fkey"
            columns: ["parent_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "financial_transactions_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_tenant_charge_id_fkey"
            columns: ["tenant_charge_id"]
            isOneToOne: false
            referencedRelation: "tenant_charges"
            referencedColumns: ["id"]
          },
        ]
      }
      fiscal_certificate_audit: {
        Row: {
          company_id: string
          contexto: string | null
          created_at: string
          id: string
          operacao: string
          origem: string | null
        }
        Insert: {
          company_id: string
          contexto?: string | null
          created_at?: string
          id?: string
          operacao: string
          origem?: string | null
        }
        Update: {
          company_id?: string
          contexto?: string | null
          created_at?: string
          id?: string
          operacao?: string
          origem?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fiscal_certificate_audit_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      form_questions: {
        Row: {
          allow_multiple_photos: boolean
          answer_mode: string | null
          answer_types: Json | null
          auto_classify: boolean
          created_at: string
          description: string | null
          expected_max: number | null
          expected_min: number | null
          freq_days: number | null
          freq_kind: string | null
          freq_months: number | null
          freq_visits: number | null
          id: string
          is_required: boolean
          options: Json | null
          pmoc_catalog_activity_id: string | null
          pmoc_essential_tier: string | null
          pmoc_group: string | null
          pmoc_section: string | null
          position: number
          question: string
          question_type: string
          require_camera: boolean
          require_camera_video: boolean
          start_kind: string | null
          start_visit: number | null
          template_id: string
          unit: string | null
        }
        Insert: {
          allow_multiple_photos?: boolean
          answer_mode?: string | null
          answer_types?: Json | null
          auto_classify?: boolean
          created_at?: string
          description?: string | null
          expected_max?: number | null
          expected_min?: number | null
          freq_days?: number | null
          freq_kind?: string | null
          freq_months?: number | null
          freq_visits?: number | null
          id?: string
          is_required?: boolean
          options?: Json | null
          pmoc_catalog_activity_id?: string | null
          pmoc_essential_tier?: string | null
          pmoc_group?: string | null
          pmoc_section?: string | null
          position?: number
          question: string
          question_type?: string
          require_camera?: boolean
          require_camera_video?: boolean
          start_kind?: string | null
          start_visit?: number | null
          template_id: string
          unit?: string | null
        }
        Update: {
          allow_multiple_photos?: boolean
          answer_mode?: string | null
          answer_types?: Json | null
          auto_classify?: boolean
          created_at?: string
          description?: string | null
          expected_max?: number | null
          expected_min?: number | null
          freq_days?: number | null
          freq_kind?: string | null
          freq_months?: number | null
          freq_visits?: number | null
          id?: string
          is_required?: boolean
          options?: Json | null
          pmoc_catalog_activity_id?: string | null
          pmoc_essential_tier?: string | null
          pmoc_group?: string | null
          pmoc_section?: string | null
          position?: number
          question?: string
          question_type?: string
          require_camera?: boolean
          require_camera_video?: boolean
          start_kind?: string | null
          start_visit?: number | null
          template_id?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "form_questions_pmoc_catalog_activity_id_fkey"
            columns: ["pmoc_catalog_activity_id"]
            isOneToOne: false
            referencedRelation: "pmoc_activity_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_questions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "form_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      form_responses: {
        Row: {
          equipment_id: string | null
          id: string
          question_id: string
          responded_at: string
          responded_by: string | null
          response_photo_url: string | null
          response_value: string | null
          response_video_url: string | null
          service_order_id: string
        }
        Insert: {
          equipment_id?: string | null
          id?: string
          question_id: string
          responded_at?: string
          responded_by?: string | null
          response_photo_url?: string | null
          response_value?: string | null
          response_video_url?: string | null
          service_order_id: string
        }
        Update: {
          equipment_id?: string | null
          id?: string
          question_id?: string
          responded_at?: string
          responded_by?: string | null
          response_photo_url?: string | null
          response_value?: string | null
          response_video_url?: string | null
          service_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_responses_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_responses_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "form_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_responses_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "form_responses_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      form_template_service_types: {
        Row: {
          created_at: string
          id: string
          service_type_id: string
          template_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          service_type_id: string
          template_id: string
        }
        Update: {
          created_at?: string
          id?: string
          service_type_id?: string
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_template_service_types_service_type_id_fkey"
            columns: ["service_type_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_template_service_types_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "form_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      form_templates: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          is_pmoc_default: boolean
          name: string
          pmoc_family: string | null
          pmoc_tier: string | null
          service_type_id: string | null
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          is_pmoc_default?: boolean
          name: string
          pmoc_family?: string | null
          pmoc_tier?: string | null
          service_type_id?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          is_pmoc_default?: boolean
          name?: string
          pmoc_family?: string | null
          pmoc_tier?: string | null
          service_type_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_templates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_templates_service_type_id_fkey"
            columns: ["service_type_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
        ]
      }
      guia_chunks: {
        Row: {
          busca: unknown
          capitulo: string | null
          chaves: string[]
          created_at: string
          fase: string | null
          fase_titulo: string | null
          fonte: string | null
          id: string
          palavras: number | null
          prints: string[]
          rotas: string[]
          secao: string
          secao_titulo: string | null
          sinonimos: string | null
          texto: string
          tipo: string
          titulo: string
          updated_at: string
        }
        Insert: {
          busca?: unknown
          capitulo?: string | null
          chaves?: string[]
          created_at?: string
          fase?: string | null
          fase_titulo?: string | null
          fonte?: string | null
          id: string
          palavras?: number | null
          prints?: string[]
          rotas?: string[]
          secao: string
          secao_titulo?: string | null
          sinonimos?: string | null
          texto: string
          tipo: string
          titulo: string
          updated_at?: string
        }
        Update: {
          busca?: unknown
          capitulo?: string | null
          chaves?: string[]
          created_at?: string
          fase?: string | null
          fase_titulo?: string | null
          fonte?: string | null
          id?: string
          palavras?: number | null
          prints?: string[]
          rotas?: string[]
          secao?: string
          secao_titulo?: string | null
          sinonimos?: string | null
          texto?: string
          tipo?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: []
      }
      holidays: {
        Row: {
          company_id: string | null
          created_at: string
          created_by: string | null
          date: string
          id: string
          is_recurring: boolean
          name: string
          updated_at: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          date: string
          id?: string
          is_recurring?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          is_recurring?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "holidays_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      inbound_nfe: {
        Row: {
          cfop_principal: string | null
          chave: string
          company_id: string
          created_at: string
          data_emissao: string | null
          emitente_cnpj: string | null
          emitente_nome: string | null
          fin_nfe: number | null
          financial_transaction_id: string | null
          id: string
          manifestacao: string
          manifestacao_data: string | null
          manifestacao_erro: string | null
          manifestacao_pendente: string | null
          manifestacao_pendente_em: string | null
          natureza: string | null
          nsu: string | null
          numero: number | null
          origem: string
          ref_nfe_key: string | null
          resumo: boolean
          serie: number | null
          situacao_sefaz: string | null
          supplier_id: string | null
          updated_at: string
          valor: number | null
          xml_content: string | null
        }
        Insert: {
          cfop_principal?: string | null
          chave: string
          company_id: string
          created_at?: string
          data_emissao?: string | null
          emitente_cnpj?: string | null
          emitente_nome?: string | null
          fin_nfe?: number | null
          financial_transaction_id?: string | null
          id?: string
          manifestacao?: string
          manifestacao_data?: string | null
          manifestacao_erro?: string | null
          manifestacao_pendente?: string | null
          manifestacao_pendente_em?: string | null
          natureza?: string | null
          nsu?: string | null
          numero?: number | null
          origem?: string
          ref_nfe_key?: string | null
          resumo?: boolean
          serie?: number | null
          situacao_sefaz?: string | null
          supplier_id?: string | null
          updated_at?: string
          valor?: number | null
          xml_content?: string | null
        }
        Update: {
          cfop_principal?: string | null
          chave?: string
          company_id?: string
          created_at?: string
          data_emissao?: string | null
          emitente_cnpj?: string | null
          emitente_nome?: string | null
          fin_nfe?: number | null
          financial_transaction_id?: string | null
          id?: string
          manifestacao?: string
          manifestacao_data?: string | null
          manifestacao_erro?: string | null
          manifestacao_pendente?: string | null
          manifestacao_pendente_em?: string | null
          natureza?: string | null
          nsu?: string | null
          numero?: number | null
          origem?: string
          ref_nfe_key?: string | null
          resumo?: boolean
          serie?: number | null
          situacao_sefaz?: string | null
          supplier_id?: string | null
          updated_at?: string
          valor?: number | null
          xml_content?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inbound_nfe_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbound_nfe_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbound_nfe_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      inbound_nfse: {
        Row: {
          chave_acesso: string | null
          chave_natural: string
          chave_substituta: string | null
          codigo_tributacao_municipal: string | null
          codigo_tributacao_nacional: string | null
          codigo_verificacao: string | null
          company_id: string
          competencia: string | null
          created_at: string
          data_cancelamento: string | null
          data_emissao: string | null
          discriminacao: string | null
          financial_transaction_id: string | null
          id: string
          iss_retido: boolean | null
          municipio_incidencia_ibge: string | null
          nsu: string | null
          numero: string | null
          origem: string
          origem_ref: string | null
          prestador_documento: string | null
          prestador_im: string | null
          prestador_municipio_ibge: string | null
          prestador_nome: string | null
          resumo: boolean
          serie: string | null
          situacao: string
          supplier_id: string | null
          tomador_documento: string | null
          tomador_nome: string | null
          updated_at: string
          valor_iss: number | null
          valor_liquido: number | null
          valor_servico: number | null
          xml_content: string | null
        }
        Insert: {
          chave_acesso?: string | null
          chave_natural?: string
          chave_substituta?: string | null
          codigo_tributacao_municipal?: string | null
          codigo_tributacao_nacional?: string | null
          codigo_verificacao?: string | null
          company_id: string
          competencia?: string | null
          created_at?: string
          data_cancelamento?: string | null
          data_emissao?: string | null
          discriminacao?: string | null
          financial_transaction_id?: string | null
          id?: string
          iss_retido?: boolean | null
          municipio_incidencia_ibge?: string | null
          nsu?: string | null
          numero?: string | null
          origem?: string
          origem_ref?: string | null
          prestador_documento?: string | null
          prestador_im?: string | null
          prestador_municipio_ibge?: string | null
          prestador_nome?: string | null
          resumo?: boolean
          serie?: string | null
          situacao?: string
          supplier_id?: string | null
          tomador_documento?: string | null
          tomador_nome?: string | null
          updated_at?: string
          valor_iss?: number | null
          valor_liquido?: number | null
          valor_servico?: number | null
          xml_content?: string | null
        }
        Update: {
          chave_acesso?: string | null
          chave_natural?: string
          chave_substituta?: string | null
          codigo_tributacao_municipal?: string | null
          codigo_tributacao_nacional?: string | null
          codigo_verificacao?: string | null
          company_id?: string
          competencia?: string | null
          created_at?: string
          data_cancelamento?: string | null
          data_emissao?: string | null
          discriminacao?: string | null
          financial_transaction_id?: string | null
          id?: string
          iss_retido?: boolean | null
          municipio_incidencia_ibge?: string | null
          nsu?: string | null
          numero?: string | null
          origem?: string
          origem_ref?: string | null
          prestador_documento?: string | null
          prestador_im?: string | null
          prestador_municipio_ibge?: string | null
          prestador_nome?: string | null
          resumo?: boolean
          serie?: string | null
          situacao?: string
          supplier_id?: string | null
          tomador_documento?: string | null
          tomador_nome?: string | null
          updated_at?: string
          valor_iss?: number | null
          valor_liquido?: number | null
          valor_servico?: number | null
          xml_content?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inbound_nfse_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbound_nfse_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbound_nfse_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory: {
        Row: {
          archived_at: string | null
          barcode: string | null
          category: string | null
          client_request_id: string | null
          company_id: string
          cost_price: number | null
          created_at: string
          customer_id: string | null
          description: string | null
          fiscal_cest: string | null
          fiscal_cfop_internal: string | null
          fiscal_cfop_interstate: string | null
          fiscal_cfop_entry_internal: string | null
          fiscal_cfop_entry_interstate: string | null
          fiscal_cfop_exit_internal: string | null
          fiscal_cfop_exit_interstate: string | null
          fiscal_cofins_cst: string | null
          fiscal_gtin: string | null
          fiscal_ibs_cbs_cst: string | null
          fiscal_icms_code: string | null
          fiscal_icms_rate: number | null
          fiscal_icms_reduction_rate: number | null
          fiscal_ipi_cst: string | null
          fiscal_ipi_rate: number | null
          fiscal_ncm: string | null
          fiscal_origin: string | null
          fiscal_pis_cst: string | null
          fiscal_pis_rate: number | null
          fiscal_cofins_rate: number | null
          fiscal_tax_unit: string | null
          group_id: string | null
          id: string
          image_url: string | null
          is_pmoc_product: boolean
          is_sellable: boolean
          min_quantity: number | null
          name: string
          notes: string | null
          pmoc_anvisa_registration: string | null
          pmoc_batch_number: string | null
          pmoc_expires_on: string | null
          pmoc_manufactured_on: string | null
          pmoc_manufacturer: string | null
          quantity: number | null
          sale_price: number | null
          sku: string | null
          supplier: string | null
          supplier_id: string | null
          unit: string | null
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          barcode?: string | null
          category?: string | null
          client_request_id?: string | null
          company_id: string
          cost_price?: number | null
          created_at?: string
          customer_id?: string | null
          description?: string | null
          fiscal_cest?: string | null
          fiscal_cfop_internal?: string | null
          fiscal_cfop_interstate?: string | null
          fiscal_cfop_entry_internal?: string | null
          fiscal_cfop_entry_interstate?: string | null
          fiscal_cfop_exit_internal?: string | null
          fiscal_cfop_exit_interstate?: string | null
          fiscal_cofins_cst?: string | null
          fiscal_gtin?: string | null
          fiscal_ibs_cbs_cst?: string | null
          fiscal_icms_code?: string | null
          fiscal_icms_rate?: number | null
          fiscal_icms_reduction_rate?: number | null
          fiscal_ipi_cst?: string | null
          fiscal_ipi_rate?: number | null
          fiscal_ncm?: string | null
          fiscal_origin?: string | null
          fiscal_pis_cst?: string | null
          fiscal_pis_rate?: number | null
          fiscal_cofins_rate?: number | null
          fiscal_tax_unit?: string | null
          group_id?: string | null
          id?: string
          image_url?: string | null
          is_pmoc_product?: boolean
          is_sellable?: boolean
          min_quantity?: number | null
          name: string
          notes?: string | null
          pmoc_anvisa_registration?: string | null
          pmoc_batch_number?: string | null
          pmoc_expires_on?: string | null
          pmoc_manufactured_on?: string | null
          pmoc_manufacturer?: string | null
          quantity?: number | null
          sale_price?: number | null
          sku?: string | null
          supplier?: string | null
          supplier_id?: string | null
          unit?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          barcode?: string | null
          category?: string | null
          client_request_id?: string | null
          company_id?: string
          cost_price?: number | null
          created_at?: string
          customer_id?: string | null
          description?: string | null
          fiscal_cest?: string | null
          fiscal_cfop_internal?: string | null
          fiscal_cfop_interstate?: string | null
          fiscal_cfop_entry_internal?: string | null
          fiscal_cfop_entry_interstate?: string | null
          fiscal_cfop_exit_internal?: string | null
          fiscal_cfop_exit_interstate?: string | null
          fiscal_cofins_cst?: string | null
          fiscal_gtin?: string | null
          fiscal_ibs_cbs_cst?: string | null
          fiscal_icms_code?: string | null
          fiscal_icms_rate?: number | null
          fiscal_icms_reduction_rate?: number | null
          fiscal_ipi_cst?: string | null
          fiscal_ipi_rate?: number | null
          fiscal_ncm?: string | null
          fiscal_origin?: string | null
          fiscal_pis_cst?: string | null
          fiscal_pis_rate?: number | null
          fiscal_cofins_rate?: number | null
          fiscal_tax_unit?: string | null
          group_id?: string | null
          id?: string
          image_url?: string | null
          is_pmoc_product?: boolean
          is_sellable?: boolean
          min_quantity?: number | null
          name?: string
          notes?: string | null
          pmoc_anvisa_registration?: string | null
          pmoc_batch_number?: string | null
          pmoc_expires_on?: string | null
          pmoc_manufactured_on?: string | null
          pmoc_manufacturer?: string | null
          quantity?: number | null
          sale_price?: number | null
          sku?: string | null
          supplier?: string | null
          supplier_id?: string | null
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "material_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_count_items: {
        Row: {
          company_id: string
          count_id: string
          counted_qty: number | null
          created_at: string
          diff: number | null
          expected_qty: number
          id: string
          inventory_id: string
          stock_id: string
          unit_cost: number | null
          updated_at: string
        }
        Insert: {
          company_id: string
          count_id: string
          counted_qty?: number | null
          created_at?: string
          diff?: number | null
          expected_qty: number
          id?: string
          inventory_id: string
          stock_id: string
          unit_cost?: number | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          count_id?: string
          counted_qty?: number | null
          created_at?: string
          diff?: number | null
          expected_qty?: number
          id?: string
          inventory_id?: string
          stock_id?: string
          unit_cost?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_count_items_count_id_fkey"
            columns: ["count_id"]
            isOneToOne: false
            referencedRelation: "inventory_counts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_count_items_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_count_items_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_count_number_counters: {
        Row: {
          company_id: string
          next_value: number
        }
        Insert: {
          company_id: string
          next_value?: number
        }
        Update: {
          company_id?: string
          next_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_count_number_counters_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_count_stocks: {
        Row: {
          company_id: string
          count_id: string
          created_at: string
          id: string
          stock_id: string
        }
        Insert: {
          company_id: string
          count_id: string
          created_at?: string
          id?: string
          stock_id: string
        }
        Update: {
          company_id?: string
          count_id?: string
          created_at?: string
          id?: string
          stock_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_count_stocks_count_id_fkey"
            columns: ["count_id"]
            isOneToOne: false
            referencedRelation: "inventory_counts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_count_stocks_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_counts: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          finalized_at: string | null
          id: string
          notes: string | null
          numero: number | null
          status: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          finalized_at?: string | null
          id?: string
          notes?: string | null
          numero?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          finalized_at?: string | null
          id?: string
          notes?: string | null
          numero?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      inventory_movements: {
        Row: {
          client_request_id: string | null
          company_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          id: string
          inventory_id: string
          movement_type: string
          notes: string | null
          quantity: number
          related_movement_id: string | null
          service_order_id: string | null
          stock_after: number | null
          stock_before: number | null
          stock_id: string
          supplier_id: string | null
          unit_cost: number | null
        }
        Insert: {
          client_request_id?: string | null
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          id?: string
          inventory_id: string
          movement_type: string
          notes?: string | null
          quantity: number
          related_movement_id?: string | null
          service_order_id?: string | null
          stock_after?: number | null
          stock_before?: number | null
          stock_id: string
          supplier_id?: string | null
          unit_cost?: number | null
        }
        Update: {
          client_request_id?: string | null
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          id?: string
          inventory_id?: string
          movement_type?: string
          notes?: string | null
          quantity?: number
          related_movement_id?: string | null
          service_order_id?: string | null
          stock_after?: number | null
          stock_before?: number | null
          stock_id?: string
          supplier_id?: string | null
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_related_movement_id_fkey"
            columns: ["related_movement_id"]
            isOneToOne: false
            referencedRelation: "inventory_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "inventory_movements_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_stock_levels: {
        Row: {
          company_id: string
          created_at: string
          id: string
          inventory_id: string
          is_present: boolean
          min_quantity: number | null
          quantity: number
          stock_id: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          inventory_id: string
          is_present?: boolean
          min_quantity?: number | null
          quantity?: number
          stock_id: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          inventory_id?: string
          is_present?: boolean
          min_quantity?: number | null
          quantity?: number
          stock_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_stock_levels_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_stock_levels_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_assignees: {
        Row: {
          created_at: string
          is_primary: boolean
          lead_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          is_primary?: boolean
          lead_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          is_primary?: boolean
          lead_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_assignees_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_capture_forms: {
        Row: {
          presentation: Json
          customer_id: string | null
          supplier_id: string | null
          company_id: string
          consent_text: string | null
          created_at: string
          created_by: string
          description: string | null
          expires_at: string | null
          field_config: Json
          id: string
          is_active: boolean
          max_submissions: number | null
          purpose: string
          require_consent: boolean
          short_code: string | null
          show_in_customer_portal: boolean
          submission_count: number
          success_message: string | null
          title: string
          updated_at: string
        }
        Insert: {
          presentation?: Json
          customer_id?: string | null
          supplier_id?: string | null
          company_id: string
          consent_text?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          expires_at?: string | null
          field_config?: Json
          id?: string
          is_active?: boolean
          max_submissions?: number | null
          purpose?: string
          require_consent?: boolean
          short_code?: string | null
          show_in_customer_portal?: boolean
          submission_count?: number
          success_message?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          presentation?: Json
          customer_id?: string | null
          supplier_id?: string | null
          company_id?: string
          consent_text?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          expires_at?: string | null
          field_config?: Json
          id?: string
          is_active?: boolean
          max_submissions?: number | null
          purpose?: string
          require_consent?: boolean
          short_code?: string | null
          show_in_customer_portal?: boolean
          submission_count?: number
          success_message?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_capture_forms_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_capture_submissions_log: {
        Row: {
          created_at: string
          form_id: string | null
          id: string
          ip_hash: string | null
          short_code: string
        }
        Insert: {
          created_at?: string
          form_id?: string | null
          id?: string
          ip_hash?: string | null
          short_code: string
        }
        Update: {
          created_at?: string
          form_id?: string | null
          id?: string
          ip_hash?: string | null
          short_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_capture_submissions_log_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "lead_capture_forms"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_interactions: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          interaction_type: string
          lead_id: string
          next_action: string | null
          next_action_date: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          interaction_type: string
          lead_id: string
          next_action?: string | null
          next_action_date?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          interaction_type?: string
          lead_id?: string
          next_action?: string | null
          next_action_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lead_interactions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          assigned_to: string | null
          company_id: string
          created_at: string
          created_by: string | null
          crm_checklists: Json
          crm_label_ids: string[]
          customer_id: string | null
          expected_close_date: string | null
          id: string
          notes: string | null
          pipeline_id: string | null
          probability: number | null
          source: string | null
          stage_id: string | null
          status: Database["public"]["Enums"]["lead_status"]
          title: string
          updated_at: string
          value: number | null
          won_transaction_id: string | null
        }
        Insert: {
          assigned_to?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          crm_checklists?: Json
          crm_label_ids?: string[]
          customer_id?: string | null
          expected_close_date?: string | null
          id?: string
          notes?: string | null
          pipeline_id?: string | null
          probability?: number | null
          source?: string | null
          stage_id?: string | null
          status?: Database["public"]["Enums"]["lead_status"]
          title: string
          updated_at?: string
          value?: number | null
          won_transaction_id?: string | null
        }
        Update: {
          assigned_to?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          crm_checklists?: Json
          crm_label_ids?: string[]
          customer_id?: string | null
          expected_close_date?: string | null
          id?: string
          notes?: string | null
          pipeline_id?: string | null
          probability?: number | null
          source?: string | null
          stage_id?: string | null
          status?: Database["public"]["Enums"]["lead_status"]
          title?: string
          updated_at?: string
          value?: number | null
          won_transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "crm_pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "crm_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_won_transaction_id_fkey"
            columns: ["won_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_asaas: {
        Row: {
          admin_financial_transaction_id: string | null
          amount: number
          asaas_event_type: string | null
          asaas_payment_id: string | null
          asaas_transaction_id: string | null
          category: string | null
          company_id: string | null
          created_at: string
          description: string | null
          direction: string
          id: string
          occurred_at: string
          raw_payload: Json | null
          source: string
          status: string
          updated_at: string
        }
        Insert: {
          admin_financial_transaction_id?: string | null
          amount: number
          asaas_event_type?: string | null
          asaas_payment_id?: string | null
          asaas_transaction_id?: string | null
          category?: string | null
          company_id?: string | null
          created_at?: string
          description?: string | null
          direction: string
          id?: string
          occurred_at: string
          raw_payload?: Json | null
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          admin_financial_transaction_id?: string | null
          amount?: number
          asaas_event_type?: string | null
          asaas_payment_id?: string | null
          asaas_transaction_id?: string | null
          category?: string | null
          company_id?: string | null
          created_at?: string
          description?: string | null
          direction?: string
          id?: string
          occurred_at?: string
          raw_payload?: Json | null
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_asaas_admin_financial_transaction_id_fkey"
            columns: ["admin_financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "admin_financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_asaas_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      master_login_audit: {
        Row: {
          created_at: string
          device_info: string | null
          id: string
          ip_address: string | null
          user_email: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          device_info?: string | null
          id?: string
          ip_address?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          device_info?: string | null
          id?: string
          ip_address?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      material_groups: {
        Row: {
          color: string | null
          company_id: string
          created_at: string
          id: string
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          color?: string | null
          company_id: string
          created_at?: string
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          color?: string | null
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      nfce_documents: {
        Row: {
          access_key: string | null
          authorized_at: string | null
          cancelled_at: string | null
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          danfce_pdf_path: string | null
          draft_payload: NonNullable<Json>
          environment: number
          fiscal_config_id: string | null
          ibscbs_facts: Json | null
          id: string
          last_error_code: string | null
          last_error_message: string | null
          next_action: string | null
          number: number | null
          official_checked_at: string | null
          official_status: string | null
          operation_id: string
          order_id: string | null
          processed_xml_path: string | null
          protocol: string | null
          series: number
          signed_xml_path: string | null
          snapshot: Json | null
          snapshot_hash: string | null
          source_id: string | null
          source_type: string
          status: string
          stock_id: string | null
          uf: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_key?: string | null
          authorized_at?: string | null
          cancelled_at?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          danfce_pdf_path?: string | null
          draft_payload?: NonNullable<Json>
          environment?: number
          fiscal_config_id?: string | null
          ibscbs_facts?: Json | null
          id?: string
          last_error_code?: string | null
          last_error_message?: string | null
          next_action?: string | null
          number?: number | null
          official_checked_at?: string | null
          official_status?: string | null
          operation_id?: string
          order_id?: string | null
          processed_xml_path?: string | null
          protocol?: string | null
          series: number
          signed_xml_path?: string | null
          snapshot?: Json | null
          snapshot_hash?: string | null
          source_id?: string | null
          source_type?: string
          status?: string
          stock_id?: string | null
          uf: string
          updated_at?: string
        }
        Update: {
          access_key?: string | null
          authorized_at?: string | null
          cancelled_at?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          danfce_pdf_path?: string | null
          draft_payload?: NonNullable<Json>
          environment?: number
          fiscal_config_id?: string | null
          ibscbs_facts?: Json | null
          id?: string
          last_error_code?: string | null
          last_error_message?: string | null
          next_action?: string | null
          number?: number | null
          official_checked_at?: string | null
          official_status?: string | null
          operation_id?: string
          order_id?: string | null
          processed_xml_path?: string | null
          protocol?: string | null
          series?: number
          signed_xml_path?: string | null
          snapshot?: Json | null
          snapshot_hash?: string | null
          source_id?: string | null
          source_type?: string
          status?: string
          stock_id?: string | null
          uf?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nfce_documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfce_documents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfce_documents_fiscal_config_id_fkey"
            columns: ["fiscal_config_id"]
            isOneToOne: false
            referencedRelation: "company_fiscal_settings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfce_documents_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pdv_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfce_documents_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      nfe_documents: {
        Row: {
          access_key: string | null
          authorized_at: string | null
          cancelled_at: string | null
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          danfe_pdf_path: string | null
          direction: string
          draft_payload: NonNullable<Json>
          environment: number
          fiscal_config_id: string | null
          ibscbs_facts: Json | null
          id: string
          last_error_code: string | null
          last_error_message: string | null
          next_action: string | null
          number: number | null
          official_checked_at: string | null
          official_status: string | null
          operation_id: string
          processed_xml_path: string | null
          protocol: string | null
          series: number | null
          signed_xml_path: string | null
          snapshot: Json | null
          snapshot_hash: string | null
          source_id: string | null
          source_type: string
          status: string
          stock_id: string | null
          supplier_id: string | null
          uf: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_key?: string | null
          authorized_at?: string | null
          cancelled_at?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          danfe_pdf_path?: string | null
          direction: string
          draft_payload?: NonNullable<Json>
          environment?: number
          fiscal_config_id?: string | null
          ibscbs_facts?: Json | null
          id?: string
          last_error_code?: string | null
          last_error_message?: string | null
          next_action?: string | null
          number?: number | null
          official_checked_at?: string | null
          official_status?: string | null
          operation_id?: string
          processed_xml_path?: string | null
          protocol?: string | null
          series?: number | null
          signed_xml_path?: string | null
          snapshot?: Json | null
          snapshot_hash?: string | null
          source_id?: string | null
          source_type?: string
          status?: string
          stock_id?: string | null
          supplier_id?: string | null
          uf?: string | null
          updated_at?: string
        }
        Update: {
          access_key?: string | null
          authorized_at?: string | null
          cancelled_at?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          danfe_pdf_path?: string | null
          direction?: string
          draft_payload?: NonNullable<Json>
          environment?: number
          fiscal_config_id?: string | null
          ibscbs_facts?: Json | null
          id?: string
          last_error_code?: string | null
          last_error_message?: string | null
          next_action?: string | null
          number?: number | null
          official_checked_at?: string | null
          official_status?: string | null
          operation_id?: string
          processed_xml_path?: string | null
          protocol?: string | null
          series?: number | null
          signed_xml_path?: string | null
          snapshot?: Json | null
          snapshot_hash?: string | null
          source_id?: string | null
          source_type?: string
          status?: string
          stock_id?: string | null
          supplier_id?: string | null
          uf?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nfe_documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfe_documents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfe_documents_fiscal_config_id_fkey"
            columns: ["fiscal_config_id"]
            isOneToOne: false
            referencedRelation: "company_fiscal_settings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfe_documents_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfe_documents_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      nfce_events: {
        Row: {
          company_id: string
          created_at: string
          cstat: string | null
          document_id: string
          event_type: string
          id: string
          message: string | null
          official_status: string | null
          payload: Json | null
          status: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          cstat?: string | null
          document_id: string
          event_type: string
          id?: string
          message?: string | null
          official_status?: string | null
          payload?: Json | null
          status?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          cstat?: string | null
          document_id?: string
          event_type?: string
          id?: string
          message?: string | null
          official_status?: string | null
          payload?: Json | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nfce_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfce_events_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "nfce_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      nfce_outbox: {
        Row: {
          attempts: number
          company_id: string
          created_at: string
          document_id: string
          id: string
          last_error_code: string | null
          last_error_message: string | null
          locked_at: string | null
          locked_by: string | null
          next_attempt_at: string
          state: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          company_id: string
          created_at?: string
          document_id: string
          id?: string
          last_error_code?: string | null
          last_error_message?: string | null
          locked_at?: string | null
          locked_by?: string | null
          next_attempt_at?: string
          state?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          company_id?: string
          created_at?: string
          document_id?: string
          id?: string
          last_error_code?: string | null
          last_error_message?: string | null
          locked_at?: string | null
          locked_by?: string | null
          next_attempt_at?: string
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nfce_outbox_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfce_outbox_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: true
            referencedRelation: "nfce_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      nfe_imports: {
        Row: {
          access_key: string
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          item_count: number | null
          supplier_id: string | null
          supplier_name: string | null
          total: number | null
        }
        Insert: {
          access_key: string
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          item_count?: number | null
          supplier_id?: string | null
          supplier_name?: string | null
          total?: number | null
        }
        Update: {
          access_key?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          item_count?: number | null
          supplier_id?: string | null
          supplier_name?: string | null
          total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "nfe_imports_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      nfse_auto_jobs: {
        Row: {
          attempts: number
          bloqueado_em: string | null
          claim_count: number
          company_id: string
          competencia: string
          contract_id: string
          created_at: string
          emitted_at: string | null
          financial_transaction_id: string
          id: string
          last_error: string | null
          nfse_emission_id: string | null
          proxima_tentativa_em: string | null
          reenfileirado_em: string | null
          reenfileirado_motivo: string | null
          reenfileirado_por: string | null
          scheduled_for: string
          status: string
          trigger_reason: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          bloqueado_em?: string | null
          claim_count?: number
          company_id: string
          competencia: string
          contract_id: string
          created_at?: string
          emitted_at?: string | null
          financial_transaction_id: string
          id?: string
          last_error?: string | null
          nfse_emission_id?: string | null
          proxima_tentativa_em?: string | null
          reenfileirado_em?: string | null
          reenfileirado_motivo?: string | null
          reenfileirado_por?: string | null
          scheduled_for: string
          status?: string
          trigger_reason: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          bloqueado_em?: string | null
          claim_count?: number
          company_id?: string
          competencia?: string
          contract_id?: string
          created_at?: string
          emitted_at?: string | null
          financial_transaction_id?: string
          id?: string
          last_error?: string | null
          nfse_emission_id?: string | null
          proxima_tentativa_em?: string | null
          reenfileirado_em?: string | null
          reenfileirado_motivo?: string | null
          reenfileirado_por?: string | null
          scheduled_for?: string
          status?: string
          trigger_reason?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nfse_auto_jobs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfse_auto_jobs_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_health_status"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "nfse_auto_jobs_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfse_auto_jobs_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfse_auto_jobs_nfse_emission_id_fkey"
            columns: ["nfse_emission_id"]
            isOneToOne: false
            referencedRelation: "nfse_emissions"
            referencedColumns: ["id"]
          },
        ]
      }
      nfse_codigos_nbs: {
        Row: {
          ativo: boolean
          codigo: string
          created_at: string
          descricao: string
          descricao_busca: string | null
          fonte: string
          updated_at: string
          verificado: boolean
        }
        Insert: {
          ativo?: boolean
          codigo: string
          created_at?: string
          descricao: string
          descricao_busca?: string | null
          fonte?: string
          updated_at?: string
          verificado?: boolean
        }
        Update: {
          ativo?: boolean
          codigo?: string
          created_at?: string
          descricao?: string
          descricao_busca?: string | null
          fonte?: string
          updated_at?: string
          verificado?: boolean
        }
        Relationships: []
      }
      nfse_codigos_tributacao: {
        Row: {
          ativo: boolean
          codigo: string
          created_at: string
          descricao: string
          descricao_busca: string | null
          fonte: string
          item_lc116: string | null
          updated_at: string
          verificado: boolean
        }
        Insert: {
          ativo?: boolean
          codigo: string
          created_at?: string
          descricao: string
          descricao_busca?: string | null
          fonte?: string
          item_lc116?: string | null
          updated_at?: string
          verificado?: boolean
        }
        Update: {
          ativo?: boolean
          codigo?: string
          created_at?: string
          descricao?: string
          descricao_busca?: string | null
          fonte?: string
          item_lc116?: string | null
          updated_at?: string
          verificado?: boolean
        }
        Relationships: []
      }
      nfse_emissions: {
        Row: {
          aliquota_issqn: number | null
          chave_acesso: string | null
          codigo_nbs: string | null
          codigo_servico: string | null
          codigo_tributacao_municipal: string | null
          company_id: string
          created_at: string | null
          created_by: string | null
          customer_id: string | null
          data_competencia: string | null
          deducoes: number | null
          desconto_condicionado: number | null
          desconto_incondicionado: number | null
          descricao_servico: string | null
          documento_referencia: string | null
          documento_responsabilidade_tecnica: string | null
          emitida_em: string | null
          error_message: string | null
          financial_transaction_id: string | null
          fiscal_ambiente: string | null
          fisqal_dps_id: string | null
          fisqal_fiscal_request_id: string | null
          id: string
          idempotency_key: string | null
          intermediario_avulso: Json | null
          intermediario_customer_id: string | null
          informacoes_complementares: string | null
          municipio_incidencia_ibge: string | null
          nfse_auto_job_id: string | null
          numero_nfse: string | null
          origem: string
          pdf_url: string | null
          percentual_trib_sn: number | null
          protocolo: string | null
          referencia_fiscal: string | null
          regime_apuracao: string | null
          requisicao_fiscal_id: string | null
          service_type_id: string | null
          status: string
          status_fiscal_confirmado: boolean
          status_fiscal_confirmado_em: string | null
          status_fiscal_evidencia: Json | null
          status_fiscal_fonte: string | null
          tomador_avulso: Json | null
          tp_ret_issqn: string | null
          trib_issqn: string | null
          updated_at: string | null
          valor_cofins: number | null
          valor_csll: number | null
          valor_iss: number | null
          valor_inss: number | null
          valor_irrf: number | null
          valor_pis: number | null
          valor_servico: number | null
          xml_autorizado: string | null
          xml_cancelamento: string | null
          xml_url: string | null
        }
        Insert: {
          aliquota_issqn?: number | null
          chave_acesso?: string | null
          codigo_nbs?: string | null
          codigo_servico?: string | null
          codigo_tributacao_municipal?: string | null
          company_id: string
          created_at?: string | null
          created_by?: string | null
          customer_id?: string | null
          data_competencia?: string | null
          deducoes?: number | null
          desconto_condicionado?: number | null
          desconto_incondicionado?: number | null
          descricao_servico?: string | null
          documento_referencia?: string | null
          documento_responsabilidade_tecnica?: string | null
          emitida_em?: string | null
          error_message?: string | null
          financial_transaction_id?: string | null
          fiscal_ambiente?: string | null
          fisqal_dps_id?: string | null
          fisqal_fiscal_request_id?: string | null
          id?: string
          idempotency_key?: string | null
          intermediario_avulso?: Json | null
          intermediario_customer_id?: string | null
          informacoes_complementares?: string | null
          municipio_incidencia_ibge?: string | null
          nfse_auto_job_id?: string | null
          numero_nfse?: string | null
          origem?: string
          pdf_url?: string | null
          percentual_trib_sn?: number | null
          protocolo?: string | null
          referencia_fiscal?: string | null
          regime_apuracao?: string | null
          requisicao_fiscal_id?: string | null
          service_type_id?: string | null
          status?: string
          status_fiscal_confirmado?: boolean
          status_fiscal_confirmado_em?: string | null
          status_fiscal_evidencia?: Json | null
          status_fiscal_fonte?: string | null
          tomador_avulso?: Json | null
          tp_ret_issqn?: string | null
          trib_issqn?: string | null
          updated_at?: string | null
          valor_cofins?: number | null
          valor_csll?: number | null
          valor_iss?: number | null
          valor_inss?: number | null
          valor_irrf?: number | null
          valor_pis?: number | null
          valor_servico?: number | null
          xml_autorizado?: string | null
          xml_cancelamento?: string | null
          xml_url?: string | null
        }
        Update: {
          aliquota_issqn?: number | null
          chave_acesso?: string | null
          codigo_nbs?: string | null
          codigo_servico?: string | null
          codigo_tributacao_municipal?: string | null
          company_id?: string
          created_at?: string | null
          created_by?: string | null
          customer_id?: string | null
          data_competencia?: string | null
          deducoes?: number | null
          desconto_condicionado?: number | null
          desconto_incondicionado?: number | null
          descricao_servico?: string | null
          documento_referencia?: string | null
          documento_responsabilidade_tecnica?: string | null
          emitida_em?: string | null
          error_message?: string | null
          financial_transaction_id?: string | null
          fiscal_ambiente?: string | null
          fisqal_dps_id?: string | null
          fisqal_fiscal_request_id?: string | null
          id?: string
          idempotency_key?: string | null
          intermediario_avulso?: Json | null
          intermediario_customer_id?: string | null
          informacoes_complementares?: string | null
          municipio_incidencia_ibge?: string | null
          nfse_auto_job_id?: string | null
          numero_nfse?: string | null
          origem?: string
          pdf_url?: string | null
          percentual_trib_sn?: number | null
          protocolo?: string | null
          referencia_fiscal?: string | null
          regime_apuracao?: string | null
          requisicao_fiscal_id?: string | null
          service_type_id?: string | null
          status?: string
          status_fiscal_confirmado?: boolean
          status_fiscal_confirmado_em?: string | null
          status_fiscal_evidencia?: Json | null
          status_fiscal_fonte?: string | null
          tomador_avulso?: Json | null
          tp_ret_issqn?: string | null
          trib_issqn?: string | null
          updated_at?: string | null
          valor_cofins?: number | null
          valor_csll?: number | null
          valor_iss?: number | null
          valor_inss?: number | null
          valor_irrf?: number | null
          valor_pis?: number | null
          valor_servico?: number | null
          xml_autorizado?: string | null
          xml_cancelamento?: string | null
          xml_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nfse_emissions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfse_emissions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfse_emissions_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfse_emissions_intermediario_customer_id_fkey"
            columns: ["intermediario_customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfse_emissions_service_type_id_fkey"
            columns: ["service_type_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
        ]
      }
      nfse_events: {
        Row: {
          company_id: string
          created_at: string | null
          event_type: string
          id: string
          nfse_emission_id: string
          payload: Json | null
          status: string | null
        }
        Insert: {
          company_id: string
          created_at?: string | null
          event_type: string
          id?: string
          nfse_emission_id: string
          payload?: Json | null
          status?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          event_type?: string
          id?: string
          nfse_emission_id?: string
          payload?: Json | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nfse_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfse_events_nfse_emission_id_fkey"
            columns: ["nfse_emission_id"]
            isOneToOne: false
            referencedRelation: "nfse_emissions"
            referencedColumns: ["id"]
          },
        ]
      }
      nfse_tiers: {
        Row: {
          created_at: string
          monthly_limit: number | null
          name: string
          price: number
          tier: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          monthly_limit?: number | null
          name: string
          price: number
          tier: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          monthly_limit?: number | null
          name?: string
          price?: number
          tier?: number
          updated_at?: string
        }
        Relationships: []
      }
      nps_criteria: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          id: string
          label: string
          position: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          id?: string
          label: string
          position?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          id?: string
          label?: string
          position?: number
          updated_at?: string
        }
        Relationships: []
      }
      nps_settings: {
        Row: {
          company_id: string
          created_at: string
          generate_on_finish: boolean
          google_review_min_score: number | null
          google_review_url: string | null
          id: string
          question: string
          require_stars: boolean
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          generate_on_finish?: boolean
          google_review_min_score?: number | null
          google_review_url?: string | null
          id?: string
          question?: string
          require_stars?: boolean
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          generate_on_finish?: boolean
          google_review_min_score?: number | null
          google_review_url?: string | null
          id?: string
          question?: string
          require_stars?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      org_charts: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          data: Json
          id: string
          name: string
          public_short_code: string | null
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          data?: Json
          id?: string
          name: string
          public_short_code?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          data?: Json
          id?: string
          name?: string
          public_short_code?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_charts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      os_config: {
        Row: {
          created_at: string
          id: string
          number_format: string
          number_prefix: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          number_format?: string
          number_prefix?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          number_format?: string
          number_prefix?: string
          updated_at?: string
        }
        Relationships: []
      }
      os_photos: {
        Row: {
          created_at: string
          description: string | null
          id: string
          photo_type: string | null
          photo_url: string
          service_order_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          photo_type?: string | null
          photo_url: string
          service_order_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          photo_type?: string | null
          photo_url?: string
          service_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "os_photos_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "os_photos_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      os_required_fields: {
        Row: {
          created_at: string
          field_name: string
          id: string
          status_key: string
        }
        Insert: {
          created_at?: string
          field_name: string
          id?: string
          status_key: string
        }
        Update: {
          created_at?: string
          field_name?: string
          id?: string
          status_key?: string
        }
        Relationships: []
      }
      os_sla_config: {
        Row: {
          created_at: string
          deadline_hours: number
          id: string
          service_type_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          deadline_hours?: number
          id?: string
          service_type_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          deadline_hours?: number
          id?: string
          service_type_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "os_sla_config_service_type_id_fkey"
            columns: ["service_type_id"]
            isOneToOne: true
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
        ]
      }
      os_statuses: {
        Row: {
          color: string
          company_id: string
          created_at: string
          id: string
          is_default: boolean
          key: string
          label: string
          position: number
          updated_at: string
        }
        Insert: {
          color?: string
          company_id: string
          created_at?: string
          id?: string
          is_default?: boolean
          key: string
          label: string
          position?: number
          updated_at?: string
        }
        Update: {
          color?: string
          company_id?: string
          created_at?: string
          id?: string
          is_default?: boolean
          key?: string
          label?: string
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "os_statuses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      party_field_config: {
        Row: {
          company_id: string
          created_at: string
          entity_type: string
          field_key: string
          field_type: string
          id: string
          is_required: boolean
          is_visible: boolean
          is_visible_in_portal: boolean
          label: string
          options: Json | null
          position: number
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          entity_type: string
          field_key: string
          field_type?: string
          id?: string
          is_required?: boolean
          is_visible?: boolean
          is_visible_in_portal?: boolean
          label: string
          options?: Json | null
          position?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          entity_type?: string
          field_key?: string
          field_type?: string
          id?: string
          is_required?: boolean
          is_visible?: boolean
          is_visible_in_portal?: boolean
          label?: string
          options?: Json | null
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "party_field_config_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      party_labels: {
        Row: {
          color: string
          company_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          scope: string
          show_in_portal: boolean
          updated_at: string
        }
        Insert: {
          color?: string
          company_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          scope?: string
          show_in_portal?: boolean
          updated_at?: string
        }
        Update: {
          color?: string
          company_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          scope?: string
          show_in_portal?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "party_labels_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      password_reset_codes: {
        Row: {
          attempts: number
          code: string
          created_at: string
          email: string
          expires_at: string
          id: string
          ip_address: string | null
          used_at: string | null
          user_agent: string | null
        }
        Insert: {
          attempts?: number
          code: string
          created_at?: string
          email: string
          expires_at: string
          id?: string
          ip_address?: string | null
          used_at?: string | null
          user_agent?: string | null
        }
        Update: {
          attempts?: number
          code?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          ip_address?: string | null
          used_at?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      pdv_coupons: {
        Row: {
          code: string
          company_id: string
          created_at: string
          created_by: string
          customer_ids: string[]
          expires_on: string | null
          id: string
          inventory_ids: string[]
          is_active: boolean
          kind: string
          max_discount_amount: number | null
          minimum_amount: number
          name: string
          per_customer_limit: number | null
          revision: number
          starts_on: string | null
          updated_at: string
          usage_limit: number | null
          value: number
        }
        Insert: {
          code: string
          company_id: string
          created_at?: string
          created_by: string
          customer_ids?: string[]
          expires_on?: string | null
          id?: string
          inventory_ids?: string[]
          is_active?: boolean
          kind: string
          max_discount_amount?: number | null
          minimum_amount?: number
          name: string
          per_customer_limit?: number | null
          revision?: number
          starts_on?: string | null
          updated_at?: string
          usage_limit?: number | null
          value: number
        }
        Update: {
          code?: string
          company_id?: string
          created_at?: string
          created_by?: string
          customer_ids?: string[]
          expires_on?: string | null
          id?: string
          inventory_ids?: string[]
          is_active?: boolean
          kind?: string
          max_discount_amount?: number | null
          minimum_amount?: number
          name?: string
          per_customer_limit?: number | null
          revision?: number
          starts_on?: string | null
          updated_at?: string
          usage_limit?: number | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "pdv_coupons_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_coupon_usages: {
        Row: {
          allocations: Json
          company_id: string
          coupon_id: string
          created_at: string
          customer_id: string | null
          discount_cents: number
          id: string
          order_id: string
          rules_snapshot: Json
        }
        Insert: {
          allocations: Json
          company_id: string
          coupon_id: string
          created_at?: string
          customer_id?: string | null
          discount_cents: number
          id?: string
          order_id: string
          rules_snapshot: Json
        }
        Update: {
          allocations?: Json
          company_id?: string
          coupon_id?: string
          created_at?: string
          customer_id?: string | null
          discount_cents?: number
          id?: string
          order_id?: string
          rules_snapshot?: Json
        }
        Relationships: [
          {
            foreignKeyName: "pdv_coupon_usages_company_id_coupon_id_fkey"
            columns: ["company_id", "coupon_id"]
            isOneToOne: false
            referencedRelation: "pdv_coupons"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "pdv_coupon_usages_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_coupon_usages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "pdv_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_preorders: {
        Row: {
          assigned_to: string | null
          cancelled_at: string | null
          company_id: string
          converted_at: string | null
          converted_order_id: string | null
          coupon_code_v1: string | null
          coupon_discount_amount_v1: number
          coupon_id: string | null
          created_at: string
          created_by: string
          customer_id: string | null
          discount_amount: number
          forwarded_at: string | null
          id: string
          notes: string | null
          number: number
          operation_mode: string
          revision: number
          status: string
          stock_id: string | null
          subtotal: number | null
          target_terminal_id: string | null
          total: number | null
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          cancelled_at?: string | null
          company_id: string
          converted_at?: string | null
          converted_order_id?: string | null
          coupon_code_v1?: string | null
          coupon_discount_amount_v1?: number
          coupon_id?: string | null
          created_at?: string
          created_by?: string
          customer_id?: string | null
          discount_amount?: number
          forwarded_at?: string | null
          id: string
          notes?: string | null
          number: number
          operation_mode?: string
          revision?: number
          status?: string
          stock_id?: string | null
          subtotal?: number | null
          target_terminal_id?: string | null
          total?: number | null
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          cancelled_at?: string | null
          company_id?: string
          converted_at?: string | null
          converted_order_id?: string | null
          coupon_code_v1?: string | null
          coupon_discount_amount_v1?: number
          coupon_id?: string | null
          created_at?: string
          created_by?: string
          customer_id?: string | null
          discount_amount?: number
          forwarded_at?: string | null
          id?: string
          notes?: string | null
          number?: number
          operation_mode?: string
          revision?: number
          status?: string
          stock_id?: string | null
          subtotal?: number | null
          target_terminal_id?: string | null
          total?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdv_preorders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_preorders_converted_order_id_fkey"
            columns: ["converted_order_id"]
            isOneToOne: false
            referencedRelation: "pdv_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_preorders_coupon_company_fk"
            columns: ["company_id", "coupon_id"]
            isOneToOne: false
            referencedRelation: "pdv_coupons"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "pdv_preorders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_preorders_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_preorders_target_terminal_id_fkey"
            columns: ["target_terminal_id"]
            isOneToOne: false
            referencedRelation: "pdv_terminals"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_barcode_counters: {
        Row: {
          company_id: string
          next_value: number
        }
        Insert: {
          company_id: string
          next_value?: number
        }
        Update: {
          company_id?: string
          next_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "pdv_barcode_counters_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_cash_movements: {
        Row: {
          amount: number
          cancelled_at: string | null
          cancelled_by: string | null
          cancelled_reason: string | null
          company_id: string
          created_at: string
          created_by: string | null
          financial_transaction_id: string | null
          id: string
          kind: string
          reason: string | null
          session_id: string
          to_account_id: string | null
        }
        Insert: {
          amount: number
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancelled_reason?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          financial_transaction_id?: string | null
          id?: string
          kind: string
          reason?: string | null
          session_id: string
          to_account_id?: string | null
        }
        Update: {
          amount?: number
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancelled_reason?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          financial_transaction_id?: string | null
          id?: string
          kind?: string
          reason?: string | null
          session_id?: string
          to_account_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pdv_cash_movements_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_cash_movements_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_cash_movements_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "pdv_cash_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_cash_movements_to_account_id_fkey"
            columns: ["to_account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_cash_sessions: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          company_id: string
          counted_amount: number | null
          created_at: string
          difference: number | null
          expected_amount: number | null
          id: string
          notes: string | null
          opened_at: string
          opened_by: string | null
          opening_amount: number
          status: string
          terminal_id: string
          updated_at: string
        }
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          company_id: string
          counted_amount?: number | null
          created_at?: string
          difference?: number | null
          expected_amount?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string | null
          opening_amount?: number
          status?: string
          terminal_id: string
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          company_id?: string
          counted_amount?: number | null
          created_at?: string
          difference?: number | null
          expected_amount?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string | null
          opening_amount?: number
          status?: string
          terminal_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdv_cash_sessions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_cash_sessions_terminal_id_fkey"
            columns: ["terminal_id"]
            isOneToOne: false
            referencedRelation: "pdv_terminals"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_order_attachments: {
        Row: {
          company_id: string
          file_name: string
          id: string
          mime_type: string | null
          order_id: string
          size_bytes: number | null
          storage_path: string
          uploaded_at: string
          uploaded_by: string | null
        }
        Insert: {
          company_id: string
          file_name: string
          id?: string
          mime_type?: string | null
          order_id: string
          size_bytes?: number | null
          storage_path: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          company_id?: string
          file_name?: string
          id?: string
          mime_type?: string | null
          order_id?: string
          size_bytes?: number | null
          storage_path?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pdv_order_attachments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_order_attachments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pdv_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      service_order_number_reservations: {
        Row: { id: string; company_id: string; user_id: string; order_number: number; service_order_id: string | null; consumed_at: string | null; created_at: string; expires_at: string }
        Insert: { id: string; company_id: string; user_id: string; order_number: number; service_order_id?: string | null; consumed_at?: string | null; created_at?: string; expires_at?: string }
        Update: { id?: string; company_id?: string; user_id?: string; order_number?: number; service_order_id?: string | null; consumed_at?: string | null; created_at?: string; expires_at?: string }
        Relationships: [{ foreignKeyName: "service_order_number_reservations_company_id_fkey"; columns: ["company_id"]; isOneToOne: false; referencedRelation: "companies"; referencedColumns: ["id"] }, { foreignKeyName: "service_order_number_reservations_service_order_id_fkey"; columns: ["service_order_id"]; isOneToOne: false; referencedRelation: "service_orders"; referencedColumns: ["id"] }]
      }
      pdv_order_drafts: {
        Row: {
          company_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          draft_type: string
          id: string
          last_client_request_id: string
          last_request_kind: string
          payload: Json
          revision: number
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by: string
          deleted_at?: string | null
          deleted_by?: string | null
          draft_type: string
          id: string
          last_client_request_id: string
          last_request_kind?: string
          payload: Json
          revision?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          deleted_by?: string | null
          draft_type?: string
          id?: string
          last_client_request_id?: string
          last_request_kind?: string
          payload?: Json
          revision?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdv_order_drafts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_order_items: {
        Row: {
          coupon_discount_amount_v1: number
          company_id: string
          description: string
          discount_amount: number
          id: string
          inventory_id: string | null
          order_id: string
          quantity: number
          sort_order: number
          total: number
          unit: string
          unit_cost: number
          unit_factor_snapshot: number
          unit_price: number
        }
        Insert: {
          coupon_discount_amount_v1?: number
          company_id: string
          description: string
          discount_amount?: number
          id?: string
          inventory_id?: string | null
          order_id: string
          quantity?: number
          sort_order?: number
          total?: number
          unit: string
          unit_cost?: number
          unit_factor_snapshot?: number
          unit_price?: number
        }
        Update: {
          coupon_discount_amount_v1?: number
          company_id?: string
          description?: string
          discount_amount?: number
          id?: string
          inventory_id?: string | null
          order_id?: string
          quantity?: number
          sort_order?: number
          total?: number
          unit?: string
          unit_cost?: number
          unit_factor_snapshot?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "pdv_order_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_order_items_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pdv_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_order_number_counters: {
        Row: {
          company_id: string
          next_value: number
        }
        Insert: {
          company_id: string
          next_value?: number
        }
        Update: {
          company_id?: string
          next_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "pdv_order_number_counters_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_order_payments: {
        Row: {
          amount: number
          change_amount: number
          company_id: string
          created_by: string | null
          financial_account_id: string | null
          financial_transaction_id: string | null
          id: string
          method: string
          order_id: string
          received_at: string
          tenant_charge_id: string | null
        }
        Insert: {
          amount: number
          change_amount?: number
          company_id: string
          created_by?: string | null
          financial_account_id?: string | null
          financial_transaction_id?: string | null
          id?: string
          method: string
          order_id: string
          received_at?: string
          tenant_charge_id?: string | null
        }
        Update: {
          amount?: number
          change_amount?: number
          company_id?: string
          created_by?: string | null
          financial_account_id?: string | null
          financial_transaction_id?: string | null
          id?: string
          method?: string
          order_id?: string
          received_at?: string
          tenant_charge_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pdv_order_payments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_order_payments_financial_account_id_fkey"
            columns: ["financial_account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_order_payments_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_order_payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pdv_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_order_payments_tenant_charge_id_fkey"
            columns: ["tenant_charge_id"]
            isOneToOne: false
            referencedRelation: "tenant_charges"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_orders: {
        Row: {
          coupon_discount_amount_v1: number
          coupon_revision_v1: number
          cancelled_at: string | null
          cancelled_by: string | null
          cancelled_reason: string | null
          cash_session_id: string | null
          client_request_id: string | null
          company_id: string
          coupon_id: string | null
          created_at: string
          customer_id: string | null
          delivered_at: string | null
          discount_amount: number
          fulfillment_mode_snapshot: string | null
          id: string
          notes: string | null
          number: number
          paid_at: string | null
          points_redeemed: number
          replaces_order_id: string | null
          salesperson_id: string | null
          status: string
          stock_committed_at: string | null
          stock_id: string | null
          subtotal: number
          terminal_id: string | null
          total: number
          updated_at: string
        }
        Insert: {
          coupon_discount_amount_v1?: number
          coupon_revision_v1?: number
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancelled_reason?: string | null
          cash_session_id?: string | null
          client_request_id?: string | null
          company_id: string
          coupon_id?: string | null
          created_at?: string
          customer_id?: string | null
          delivered_at?: string | null
          discount_amount?: number
          fulfillment_mode_snapshot?: string | null
          id?: string
          notes?: string | null
          number: number
          paid_at?: string | null
          points_redeemed?: number
          replaces_order_id?: string | null
          salesperson_id?: string | null
          status?: string
          stock_committed_at?: string | null
          stock_id?: string | null
          subtotal?: number
          terminal_id?: string | null
          total?: number
          updated_at?: string
        }
        Update: {
          coupon_discount_amount_v1?: number
          coupon_revision_v1?: number
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancelled_reason?: string | null
          cash_session_id?: string | null
          client_request_id?: string | null
          company_id?: string
          coupon_id?: string | null
          created_at?: string
          customer_id?: string | null
          delivered_at?: string | null
          discount_amount?: number
          fulfillment_mode_snapshot?: string | null
          id?: string
          notes?: string | null
          number?: number
          paid_at?: string | null
          points_redeemed?: number
          replaces_order_id?: string | null
          salesperson_id?: string | null
          status?: string
          stock_committed_at?: string | null
          stock_id?: string | null
          subtotal?: number
          terminal_id?: string | null
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdv_orders_coupon_company_fk"
            columns: ["company_id", "coupon_id"]
            isOneToOne: false
            referencedRelation: "pdv_coupons"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "pdv_orders_cash_session_id_fkey"
            columns: ["cash_session_id"]
            isOneToOne: false
            referencedRelation: "pdv_cash_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_orders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_orders_replaces_order_id_fkey"
            columns: ["replaces_order_id"]
            isOneToOne: false
            referencedRelation: "pdv_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_orders_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_orders_terminal_id_fkey"
            columns: ["terminal_id"]
            isOneToOne: false
            referencedRelation: "pdv_terminals"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_terminals: {
        Row: {
          stock_binding_mode: string
          company_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          sort_order: number
          stock_id: string | null
          updated_at: string
        }
        Insert: {
          stock_binding_mode?: string
          company_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          stock_id?: string | null
          updated_at?: string
        }
        Update: {
          stock_binding_mode?: string
          company_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          stock_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdv_terminals_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdv_terminals_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      permission_presets: {
        Row: {
          company_id: string
          created_at: string
          description: string | null
          id: string
          name: string
          permissions: Json
          updated_at: string
        }
        Insert: {
          company_id?: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          permissions?: Json
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          permissions?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "permission_presets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      pmoc_activity_catalog: {
        Row: {
          activity_group: string | null
          component: string | null
          created_at: string
          default_freq_code: string
          description: string
          essential_tier: string | null
          expected_max: number | null
          expected_min: number | null
          guidance: string | null
          id: string
          is_active: boolean
          is_measurement: boolean
          section: string
          sort_order: number
          unit: string | null
          updated_at: string
        }
        Insert: {
          activity_group?: string | null
          component?: string | null
          created_at?: string
          default_freq_code: string
          description: string
          essential_tier?: string | null
          expected_max?: number | null
          expected_min?: number | null
          guidance?: string | null
          id?: string
          is_active?: boolean
          is_measurement?: boolean
          section: string
          sort_order?: number
          unit?: string | null
          updated_at?: string
        }
        Update: {
          activity_group?: string | null
          component?: string | null
          created_at?: string
          default_freq_code?: string
          description?: string
          essential_tier?: string | null
          expected_max?: number | null
          expected_min?: number | null
          guidance?: string | null
          id?: string
          is_active?: boolean
          is_measurement?: boolean
          section?: string
          sort_order?: number
          unit?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      pmoc_certificate_number_counters: {
        Row: {
          company_id: string
          last_number: number
          updated_at: string
        }
        Insert: {
          company_id: string
          last_number?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          last_number?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pmoc_certificate_number_counters_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      pmoc_certificate_validations: {
        Row: {
          certificate_number: number
          company_id: string
          contract_document_id: string | null
          created_at: string
          finalized_at: string | null
          holder_name: string | null
          id: string
          idempotency_key: string
          issued_at: string | null
          issuer_name: string | null
          service_order_document_id: string | null
          source_id: string
          source_kind: string
          source_label: string | null
          status: string
          valid_until: string | null
          validation_token: string
        }
        Insert: {
          certificate_number: number
          company_id: string
          contract_document_id?: string | null
          created_at?: string
          finalized_at?: string | null
          holder_name?: string | null
          id?: string
          idempotency_key: string
          issued_at?: string | null
          issuer_name?: string | null
          service_order_document_id?: string | null
          source_id: string
          source_kind: string
          source_label?: string | null
          status?: string
          valid_until?: string | null
          validation_token?: string
        }
        Update: {
          certificate_number?: number
          company_id?: string
          contract_document_id?: string | null
          created_at?: string
          finalized_at?: string | null
          holder_name?: string | null
          id?: string
          idempotency_key?: string
          issued_at?: string | null
          issuer_name?: string | null
          service_order_document_id?: string | null
          source_id?: string
          source_kind?: string
          source_label?: string | null
          status?: string
          valid_until?: string | null
          validation_token?: string
        }
        Relationships: [
          {
            foreignKeyName: "pmoc_certificate_validations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pmoc_certificate_validations_contract_document_id_fkey"
            columns: ["contract_document_id"]
            isOneToOne: false
            referencedRelation: "pmoc_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pmoc_certificate_validations_service_order_document_id_fkey"
            columns: ["service_order_document_id"]
            isOneToOne: false
            referencedRelation: "service_order_pmoc_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      pmoc_contract_documents_custom: {
        Row: {
          certificado_art_config: Json | null
          certificado_art_slug: string | null
          certificado_content: string | null
          certificado_updated_at: string | null
          certificado_validity_months: number | null
          company_id: string
          contract_id: string
          created_at: string
          termo_rt_content: string | null
          termo_rt_updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          certificado_art_config?: Json | null
          certificado_art_slug?: string | null
          certificado_content?: string | null
          certificado_updated_at?: string | null
          certificado_validity_months?: number | null
          company_id: string
          contract_id: string
          created_at?: string
          termo_rt_content?: string | null
          termo_rt_updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          certificado_art_config?: Json | null
          certificado_art_slug?: string | null
          certificado_content?: string | null
          certificado_updated_at?: string | null
          certificado_validity_months?: number | null
          company_id?: string
          contract_id?: string
          created_at?: string
          termo_rt_content?: string | null
          termo_rt_updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pmoc_contract_documents_custom_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pmoc_contract_documents_custom_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: true
            referencedRelation: "contract_health_status"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "pmoc_contract_documents_custom_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: true
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      pmoc_documents: {
        Row: {
          company_id: string
          content_hash: string
          contract_id: string
          doc_type: string
          generated_at: string
          generated_by: string | null
          id: string
          notes: string | null
          pdf_storage_path: string
          valid_until: string | null
          version: number
        }
        Insert: {
          company_id: string
          content_hash: string
          contract_id: string
          doc_type: string
          generated_at?: string
          generated_by?: string | null
          id?: string
          notes?: string | null
          pdf_storage_path: string
          valid_until?: string | null
          version: number
        }
        Update: {
          company_id?: string
          content_hash?: string
          contract_id?: string
          doc_type?: string
          generated_at?: string
          generated_by?: string | null
          id?: string
          notes?: string | null
          pdf_storage_path?: string
          valid_until?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "pmoc_documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pmoc_documents_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_health_status"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "pmoc_documents_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      pmoc_schedules: {
        Row: {
          contract_id: string
          created_at: string
          equipment_id: string
          id: string
          is_completed: boolean | null
          scheduled_month: number
          scheduled_year: number
          service_order_id: string | null
        }
        Insert: {
          contract_id: string
          created_at?: string
          equipment_id: string
          id?: string
          is_completed?: boolean | null
          scheduled_month: number
          scheduled_year: number
          service_order_id?: string | null
        }
        Update: {
          contract_id?: string
          created_at?: string
          equipment_id?: string
          id?: string
          is_completed?: boolean | null
          scheduled_month?: number
          scheduled_year?: number
          service_order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pmoc_schedules_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pmoc_schedules_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "pmoc_schedules_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_calls: {
        Row: {
          company_id: string
          contract_id: string | null
          created_at: string
          customer_id: string
          description: string
          equipment_id: string | null
          id: string
          protocol_number: number
          resolved_at: string | null
          resolved_by: string | null
          service_order_id: string | null
          source: string
          status: string
          updated_at: string
        }
        Insert: {
          company_id: string
          contract_id?: string | null
          created_at?: string
          customer_id: string
          description: string
          equipment_id?: string | null
          id?: string
          protocol_number?: number
          resolved_at?: string | null
          resolved_by?: string | null
          service_order_id?: string | null
          source: string
          status?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          contract_id?: string | null
          created_at?: string
          customer_id?: string
          description?: string
          equipment_id?: string | null
          id?: string
          protocol_number?: number
          resolved_at?: string | null
          resolved_by?: string | null
          service_order_id?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "portal_calls_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_calls_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_calls_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_calls_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_calls_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: true
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_settings: {
        Row: {
          admin_indirect_rate: number
          card_discount_rate: number
          card_installments: number
          company_id: string
          created_at: string | null
          default_profit_rate: number
          id: string
          km_cost: number
          tax_rate: number
          updated_at: string | null
        }
        Insert: {
          admin_indirect_rate?: number
          card_discount_rate?: number
          card_installments?: number
          company_id: string
          created_at?: string | null
          default_profit_rate?: number
          id?: string
          km_cost?: number
          tax_rate?: number
          updated_at?: string | null
        }
        Update: {
          admin_indirect_rate?: number
          card_discount_rate?: number
          card_installments?: number
          company_id?: string
          created_at?: string | null
          default_profit_rate?: number
          id?: string
          km_cost?: number
          tax_rate?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pricing_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      processes: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          data: Json
          id: string
          meta: Json
          name: string
          public_short_code: string | null
          status: string
          updated_at: string
          version: number
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          data?: Json
          id?: string
          meta?: Json
          name: string
          public_short_code?: string | null
          status?: string
          updated_at?: string
          version?: number
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          data?: Json
          id?: string
          meta?: Json
          name?: string
          public_short_code?: string | null
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "processes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          company_id: string | null
          created_at: string
          deletion_requested_at: string | null
          email: string | null
          full_name: string
          id: string
          is_active: boolean
          navigation_style: string
          phone: string | null
          terms_accepted_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          company_id?: string | null
          created_at?: string
          deletion_requested_at?: string | null
          email?: string | null
          full_name: string
          id?: string
          is_active?: boolean
          navigation_style?: string
          phone?: string | null
          terms_accepted_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          company_id?: string | null
          created_at?: string
          deletion_requested_at?: string | null
          email?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          navigation_style?: string
          phone?: string | null
          terms_accepted_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      project_number_counters: {
        Row: {
          company_id: string
          next_value: number
        }
        Insert: {
          company_id: string
          next_value?: number
        }
        Update: {
          company_id?: string
          next_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_number_counters_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          code: number
          color: string
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          description: string | null
          end_date: string | null
          id: string
          name: string
          responsible_user_id: string | null
          start_date: string | null
          status: string
          updated_at: string
        }
        Insert: {
          code: number
          color?: string
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          name: string
          responsible_user_id?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          code?: number
          color?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          name?: string
          responsible_user_id?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      proposal_templates: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          preview_color: string
          slug: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          preview_color?: string
          slug: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          preview_color?: string
          slug?: string
        }
        Relationships: []
      }
      public_api_external_refs: {
        Row: {
          company_id: string
          created_at: string
          external_id: string
          id: string
          integration_id: string
          resource_id: string
          resource_type: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          external_id: string
          id?: string
          integration_id: string
          resource_id: string
          resource_type: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          external_id?: string
          id?: string
          integration_id?: string
          resource_id?: string
          resource_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_api_external_refs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_api_external_refs_integration_company_fk"
            columns: ["integration_id", "company_id"]
            isOneToOne: false
            referencedRelation: "public_api_integrations"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "public_api_external_refs_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "public_api_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      public_api_idempotency: {
        Row: {
          completed_at: string | null
          created_at: string
          endpoint: string
          expires_at: string
          id: string
          idempotency_key: string
          integration_id: string
          key_id: string | null
          request_hash: string
          resource_id: string | null
          resource_type: string | null
          response_body: Json | null
          response_status: number | null
          state: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          endpoint: string
          expires_at?: string
          id?: string
          idempotency_key: string
          integration_id: string
          key_id?: string | null
          request_hash: string
          resource_id?: string | null
          resource_type?: string | null
          response_body?: Json | null
          response_status?: number | null
          state?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          endpoint?: string
          expires_at?: string
          id?: string
          idempotency_key?: string
          integration_id?: string
          key_id?: string | null
          request_hash?: string
          resource_id?: string | null
          resource_type?: string | null
          response_body?: Json | null
          response_status?: number | null
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_api_idempotency_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "public_api_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_api_idempotency_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "public_api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      public_api_integration_resources: {
        Row: {
          company_id: string
          created_at: string
          id: string
          integration_id: string
          is_active: boolean
          resource_id: string
          resource_type: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          integration_id: string
          is_active?: boolean
          resource_id: string
          resource_type: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          integration_id?: string
          is_active?: boolean
          resource_id?: string
          resource_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_api_integration_resources_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_api_integration_resources_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "public_api_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_api_resources_integration_company_fk"
            columns: ["integration_id", "company_id"]
            isOneToOne: false
            referencedRelation: "public_api_integrations"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      public_api_integrations: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          description: string | null
          disabled_at: string | null
          distribution_mode: string
          id: string
          ip_allowlist: unknown[]
          name: string
          scopes: string[]
          status: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          disabled_at?: string | null
          distribution_mode?: string
          id?: string
          ip_allowlist?: unknown[]
          name: string
          scopes?: string[]
          status?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          disabled_at?: string | null
          distribution_mode?: string
          id?: string
          ip_allowlist?: unknown[]
          name?: string
          scopes?: string[]
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_api_integrations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      public_api_keys: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          integration_id: string
          last_used_at: string | null
          name: string | null
          public_id: string
          revoked_at: string | null
          revoked_by: string | null
          rotated_from_key_id: string | null
          secret_hash: string
          secret_last_four: string
          valid_from: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          integration_id: string
          last_used_at?: string | null
          name?: string | null
          public_id: string
          revoked_at?: string | null
          revoked_by?: string | null
          rotated_from_key_id?: string | null
          secret_hash: string
          secret_last_four: string
          valid_from?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          integration_id?: string
          last_used_at?: string | null
          name?: string | null
          public_id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          rotated_from_key_id?: string | null
          secret_hash?: string
          secret_last_four?: string
          valid_from?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_api_keys_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "public_api_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_api_keys_rotated_from_key_id_fkey"
            columns: ["rotated_from_key_id"]
            isOneToOne: false
            referencedRelation: "public_api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      public_api_rate_limit_buckets: {
        Row: {
          expires_at: string
          key_id: string
          request_count: number
          route: string
          updated_at: string
          window_started_at: string
        }
        Insert: {
          expires_at?: string
          key_id: string
          request_count?: number
          route: string
          updated_at?: string
          window_started_at: string
        }
        Update: {
          expires_at?: string
          key_id?: string
          request_count?: number
          route?: string
          updated_at?: string
          window_started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_api_rate_limit_buckets_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "public_api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      public_api_request_audit: {
        Row: {
          company_id: string | null
          completed_at: string | null
          created_at: string
          duration_ms: number | null
          endpoint: string
          error_code: string | null
          expires_at: string
          id: string
          idempotency_key_hash: string | null
          integration_id: string | null
          ip_hash: string | null
          key_id: string | null
          method: string
          outcome: string
          request_bytes: number | null
          request_id: string
          resource_id: string | null
          resource_type: string | null
          response_bytes: number | null
          route: string
          status_code: number | null
          user_agent_hash: string | null
        }
        Insert: {
          company_id?: string | null
          completed_at?: string | null
          created_at?: string
          duration_ms?: number | null
          endpoint: string
          error_code?: string | null
          expires_at?: string
          id?: string
          idempotency_key_hash?: string | null
          integration_id?: string | null
          ip_hash?: string | null
          key_id?: string | null
          method: string
          outcome?: string
          request_bytes?: number | null
          request_id?: string
          resource_id?: string | null
          resource_type?: string | null
          response_bytes?: number | null
          route: string
          status_code?: number | null
          user_agent_hash?: string | null
        }
        Update: {
          company_id?: string | null
          completed_at?: string | null
          created_at?: string
          duration_ms?: number | null
          endpoint?: string
          error_code?: string | null
          expires_at?: string
          id?: string
          idempotency_key_hash?: string | null
          integration_id?: string | null
          ip_hash?: string | null
          key_id?: string | null
          method?: string
          outcome?: string
          request_bytes?: number | null
          request_id?: string
          resource_id?: string | null
          resource_type?: string | null
          response_bytes?: number | null
          route?: string
          status_code?: number | null
          user_agent_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "public_api_request_audit_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_api_request_audit_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "public_api_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_api_request_audit_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "public_api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      public_form_questions: {
        Row: {
          company_id: string
          created_at: string
          description: string | null
          form_id: string
          id: string
          is_required: boolean
          options: Json
          position: number
          question: string
          question_type: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          description?: string | null
          form_id: string
          id?: string
          is_required?: boolean
          options?: Json
          position?: number
          question: string
          question_type?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          description?: string | null
          form_id?: string
          id?: string
          is_required?: boolean
          options?: Json
          position?: number
          question?: string
          question_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_form_questions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_form_questions_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "lead_capture_forms"
            referencedColumns: ["id"]
          },
        ]
      }
      public_form_submissions: {
        Row: {
          supplier_id: string | null
          questions_snapshot: Json | null
          answers: Json
          company_id: string
          customer_id: string | null
          fields: Json
          form_id: string
          id: string
          ip_hash: string | null
          source: string
          submitted_at: string
        }
        Insert: {
          supplier_id?: string | null
          questions_snapshot?: Json | null
          answers?: Json
          company_id: string
          customer_id?: string | null
          fields?: Json
          form_id: string
          id?: string
          ip_hash?: string | null
          source: string
          submitted_at?: string
        }
        Update: {
          supplier_id?: string | null
          questions_snapshot?: Json | null
          answers?: Json
          company_id?: string
          customer_id?: string | null
          fields?: Json
          form_id?: string
          id?: string
          ip_hash?: string | null
          source?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_form_submissions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_form_submissions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_form_submissions_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "lead_capture_forms"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_form_drafts: {
        Row: {
          company_id: string
          expires_at: string
          last_request_id: string
          payload: Json | null
          revision: number
          updated_at: string
          user_id: string
        }
        Insert: {
          company_id: string
          expires_at?: string
          last_request_id: string
          payload?: Json | null
          revision?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          expires_at?: string
          last_request_id?: string
          payload?: Json | null
          revision?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_form_drafts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_item_materials: {
        Row: {
          id: string
          is_manual: boolean | null
          item_name: string
          purchase_price: number
          quantity: number
          quote_item_id: string | null
          stock_item_id: string | null
          subtotal: number | null
          unit: string
        }
        Insert: {
          id?: string
          is_manual?: boolean | null
          item_name: string
          purchase_price: number
          quantity: number
          quote_item_id?: string | null
          stock_item_id?: string | null
          subtotal?: number | null
          unit?: string
        }
        Update: {
          id?: string
          is_manual?: boolean | null
          item_name?: string
          purchase_price?: number
          quantity?: number
          quote_item_id?: string | null
          stock_item_id?: string | null
          subtotal?: number | null
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_item_materials_quote_item_id_fkey"
            columns: ["quote_item_id"]
            isOneToOne: false
            referencedRelation: "quote_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_item_materials_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_items: {
        Row: {
          bdi: number
          cost_composition: Json | null
          created_at: string
          description: string
          details: string | null
          id: string
          inventory_id: string | null
          item_type: string
          position: number
          price_override: number | null
          pricing_mode: string
          profit_rate: number
          quantity: number
          quote_id: string
          service_type_id: string | null
          total_price: number
          unit_extras_cost: number
          unit_hourly_rate: number
          unit_hours: number
          unit_labor_cost: number
          unit_materials_cost: number
          unit_price: number
          unit_total_cost: number
        }
        Insert: {
          bdi?: number
          cost_composition?: Json | null
          created_at?: string
          description: string
          details?: string | null
          id?: string
          inventory_id?: string | null
          item_type?: string
          position?: number
          price_override?: number | null
          pricing_mode?: string
          profit_rate?: number
          quantity?: number
          quote_id: string
          service_type_id?: string | null
          total_price?: number
          unit_extras_cost?: number
          unit_hourly_rate?: number
          unit_hours?: number
          unit_labor_cost?: number
          unit_materials_cost?: number
          unit_price?: number
          unit_total_cost?: number
        }
        Update: {
          bdi?: number
          cost_composition?: Json | null
          created_at?: string
          description?: string
          details?: string | null
          id?: string
          inventory_id?: string | null
          item_type?: string
          position?: number
          price_override?: number | null
          pricing_mode?: string
          profit_rate?: number
          quantity?: number
          quote_id?: string
          service_type_id?: string | null
          total_price?: number
          unit_extras_cost?: number
          unit_hourly_rate?: number
          unit_hours?: number
          unit_labor_cost?: number
          unit_materials_cost?: number
          unit_price?: number
          unit_total_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "quote_items_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_items_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_items_service_type_id_fkey"
            columns: ["service_type_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_number_reservations: {
        Row: {
          company_id: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          quote_id: string | null
          quote_number: number
          request_hash: string | null
          user_id: string
        }
        Insert: {
          company_id: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id: string
          quote_id?: string | null
          quote_number: number
          request_hash?: string | null
          user_id: string
        }
        Update: {
          company_id?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          quote_id?: string | null
          quote_number?: number
          request_hash?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_number_reservations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_number_reservations_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_views: {
        Row: {
          company_id: string
          fingerprint: string | null
          id: string
          quote_id: string
          user_agent: string | null
          viewed_at: string
        }
        Insert: {
          company_id: string
          fingerprint?: string | null
          id?: string
          quote_id: string
          user_agent?: string | null
          viewed_at?: string
        }
        Update: {
          company_id?: string
          fingerprint?: string | null
          id?: string
          quote_id?: string
          user_agent?: string | null
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_views_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          admin_indirect_rate: number
          assigned_to: string | null
          bdi: number
          card_discount_rate: number
          card_installments: number
          company_id: string
          converted_to_os_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          discount_amount: number | null
          discount_type: string | null
          discount_value: number | null
          displacement_cost: number
          distance_km: number
          financial_generated_at: string | null
          financial_transaction_id: string | null
          id: string
          include_gifts: boolean
          km_cost: number
          last_viewed_at: string | null
          lead_id: string | null
          notes: string | null
          profit_rate: number
          proposal_template_id: string | null
          prospect_email: string | null
          prospect_name: string | null
          prospect_phone: string | null
          quote_number: number
          legacy_quote_number: number | null
          receivable_first_due_date: string | null
          receivable_installments: number
          show_inputs_cost_in_proposal: boolean
          show_labor_cost_in_proposal: boolean
          status: string
          subtotal: number | null
          tax_rate: number
          terms: string | null
          token: string
          total_cost: number
          total_price: number
          total_value: number | null
          updated_at: string
          use_bdi: boolean
          valid_until: string | null
          view_count: number
        }
        Insert: {
          admin_indirect_rate?: number
          assigned_to?: string | null
          bdi?: number
          card_discount_rate?: number
          card_installments?: number
          company_id: string
          converted_to_os_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          discount_amount?: number | null
          discount_type?: string | null
          discount_value?: number | null
          displacement_cost?: number
          distance_km?: number
          financial_generated_at?: string | null
          financial_transaction_id?: string | null
          id?: string
          include_gifts?: boolean
          km_cost?: number
          last_viewed_at?: string | null
          lead_id?: string | null
          notes?: string | null
          profit_rate?: number
          proposal_template_id?: string | null
          prospect_email?: string | null
          prospect_name?: string | null
          prospect_phone?: string | null
          quote_number?: number
          legacy_quote_number?: number | null
          receivable_first_due_date?: string | null
          receivable_installments?: number
          show_inputs_cost_in_proposal?: boolean
          show_labor_cost_in_proposal?: boolean
          status?: string
          subtotal?: number | null
          tax_rate?: number
          terms?: string | null
          token?: string
          total_cost?: number
          total_price?: number
          total_value?: number | null
          updated_at?: string
          use_bdi?: boolean
          valid_until?: string | null
          view_count?: number
        }
        Update: {
          admin_indirect_rate?: number
          assigned_to?: string | null
          bdi?: number
          card_discount_rate?: number
          card_installments?: number
          company_id?: string
          converted_to_os_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          discount_amount?: number | null
          discount_type?: string | null
          discount_value?: number | null
          displacement_cost?: number
          distance_km?: number
          financial_generated_at?: string | null
          financial_transaction_id?: string | null
          id?: string
          include_gifts?: boolean
          km_cost?: number
          last_viewed_at?: string | null
          lead_id?: string | null
          notes?: string | null
          profit_rate?: number
          proposal_template_id?: string | null
          prospect_email?: string | null
          prospect_name?: string | null
          prospect_phone?: string | null
          quote_number?: number
          legacy_quote_number?: number | null
          receivable_first_due_date?: string | null
          receivable_installments?: number
          show_inputs_cost_in_proposal?: boolean
          show_labor_cost_in_proposal?: boolean
          status?: string
          subtotal?: number | null
          tax_rate?: number
          terms?: string | null
          token?: string
          total_cost?: number
          total_price?: number
          total_value?: number | null
          updated_at?: string
          use_bdi?: boolean
          valid_until?: string | null
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_converted_to_os_id_fkey"
            columns: ["converted_to_os_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "quotes_converted_to_os_id_fkey"
            columns: ["converted_to_os_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_proposal_template_id_fkey"
            columns: ["proposal_template_id"]
            isOneToOne: false
            referencedRelation: "proposal_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      reconciliation_matches: {
        Row: {
          card_bill_id: string | null
          company_id: string
          confidence: string
          created_at: string
          created_by: string | null
          employee_movement_id: string | null
          entry_id: string
          financial_transaction_id: string
          id: string
          match_type: string
          transfer_pair_created: boolean
          transfer_pair_id: string | null
          undo_snapshot: Json | null
          value_difference: number
        }
        Insert: {
          card_bill_id?: string | null
          company_id: string
          confidence?: string
          created_at?: string
          created_by?: string | null
          employee_movement_id?: string | null
          entry_id: string
          financial_transaction_id: string
          id?: string
          match_type: string
          transfer_pair_created?: boolean
          transfer_pair_id?: string | null
          undo_snapshot?: Json | null
          value_difference?: number
        }
        Update: {
          card_bill_id?: string | null
          company_id?: string
          confidence?: string
          created_at?: string
          created_by?: string | null
          employee_movement_id?: string | null
          entry_id?: string
          financial_transaction_id?: string
          id?: string
          match_type?: string
          transfer_pair_created?: boolean
          transfer_pair_id?: string | null
          undo_snapshot?: Json | null
          value_difference?: number
        }
        Relationships: [
          {
            foreignKeyName: "reconciliation_matches_card_bill_id_fkey"
            columns: ["card_bill_id"]
            isOneToOne: false
            referencedRelation: "credit_card_bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reconciliation_matches_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reconciliation_matches_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: true
            referencedRelation: "bank_statement_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reconciliation_matches_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      refrigerant_gases: {
        Row: {
          aplicacao: string | null
          classe_seguranca: string | null
          code: string
          composicao: string | null
          cor: string | null
          created_at: string | null
          ficha_url: string | null
          glide_k: number | null
          guia_oficial_url: string | null
          gwp: number | null
          id: string
          name: string | null
          observacoes: string | null
          odp: number | null
          oleo: string | null
          ponto_ebulicao_c: number | null
          sort: number | null
          substitui: string | null
          tipo: string | null
        }
        Insert: {
          aplicacao?: string | null
          classe_seguranca?: string | null
          code: string
          composicao?: string | null
          cor?: string | null
          created_at?: string | null
          ficha_url?: string | null
          glide_k?: number | null
          guia_oficial_url?: string | null
          gwp?: number | null
          id?: string
          name?: string | null
          observacoes?: string | null
          odp?: number | null
          oleo?: string | null
          ponto_ebulicao_c?: number | null
          sort?: number | null
          substitui?: string | null
          tipo?: string | null
        }
        Update: {
          aplicacao?: string | null
          classe_seguranca?: string | null
          code?: string
          composicao?: string | null
          cor?: string | null
          created_at?: string | null
          ficha_url?: string | null
          glide_k?: number | null
          guia_oficial_url?: string | null
          gwp?: number | null
          id?: string
          name?: string | null
          observacoes?: string | null
          odp?: number | null
          oleo?: string | null
          ponto_ebulicao_c?: number | null
          sort?: number | null
          substitui?: string | null
          tipo?: string | null
        }
        Relationships: []
      }
      remote_configs: {
        Row: {
          codigo_universal: string | null
          created_at: string
          desbloqueio: string | null
          instrucoes: string | null
          model_id: string
          modos: string | null
          observacoes: string | null
          reset: string | null
        }
        Insert: {
          codigo_universal?: string | null
          created_at?: string
          desbloqueio?: string | null
          instrucoes?: string | null
          model_id: string
          modos?: string | null
          observacoes?: string | null
          reset?: string | null
        }
        Update: {
          codigo_universal?: string | null
          created_at?: string
          desbloqueio?: string | null
          instrucoes?: string | null
          model_id?: string
          modos?: string | null
          observacoes?: string | null
          reset?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "remote_configs_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: true
            referencedRelation: "equipment_models"
            referencedColumns: ["id"]
          },
        ]
      }
      responsible_technicians: {
        Row: {
          cft_crea: string | null
          company_id: string
          created_at: string
          created_by: string | null
          email: string | null
          full_name: string
          id: string
          is_active: boolean
          modality: string | null
          notes: string | null
          phone: string | null
          registry_number: string | null
          signature_image_url: string | null
          stamp_image_url: string | null
          updated_at: string
        }
        Insert: {
          cft_crea?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          full_name: string
          id?: string
          is_active?: boolean
          modality?: string | null
          notes?: string | null
          phone?: string | null
          registry_number?: string | null
          signature_image_url?: string | null
          stamp_image_url?: string | null
          updated_at?: string
        }
        Update: {
          cft_crea?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          modality?: string | null
          notes?: string | null
          phone?: string | null
          registry_number?: string | null
          signature_image_url?: string | null
          stamp_image_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "responsible_technicians_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      salespeople: {
        Row: {
          created_at: string
          daily_goal_contacts: number
          daily_goal_meetings_scheduled: number
          email: string | null
          can_receive_sales: boolean
          id: string
          in_rotation: boolean
          is_active: boolean
          last_lead_assigned_at: string | null
          monthly_goal: number
          name: string
          no_commission: boolean
          notes: string | null
          phone: string | null
          photo_url: string | null
          person_type: string
          referral_code: string | null
          role: string
          salary: number
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          daily_goal_contacts?: number
          daily_goal_meetings_scheduled?: number
          email?: string | null
          can_receive_sales?: boolean
          id?: string
          in_rotation?: boolean
          is_active?: boolean
          last_lead_assigned_at?: string | null
          monthly_goal?: number
          name: string
          no_commission?: boolean
          notes?: string | null
          phone?: string | null
          photo_url?: string | null
          person_type?: string
          referral_code?: string | null
          role?: string
          salary?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          daily_goal_contacts?: number
          daily_goal_meetings_scheduled?: number
          email?: string | null
          can_receive_sales?: boolean
          id?: string
          in_rotation?: boolean
          is_active?: boolean
          last_lead_assigned_at?: string | null
          monthly_goal?: number
          name?: string
          no_commission?: boolean
          notes?: string | null
          phone?: string | null
          photo_url?: string | null
          person_type?: string
          referral_code?: string | null
          role?: string
          salary?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      salesperson_advances: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          reference_month: string | null
          salesperson_id: string
        }
        Insert: {
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          reference_month?: string | null
          salesperson_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          reference_month?: string | null
          salesperson_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "salesperson_advances_salesperson_id_fkey"
            columns: ["salesperson_id"]
            isOneToOne: false
            referencedRelation: "salespeople"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salesperson_advances_salesperson_id_fkey"
            columns: ["salesperson_id"]
            isOneToOne: false
            referencedRelation: "salespeople_basic"
            referencedColumns: ["id"]
          },
        ]
      }
      salesperson_daily_activity: {
        Row: {
          activity_date: string
          contacts: number
          created_at: string
          created_by: string | null
          id: string
          meetings_held: number
          meetings_scheduled: number
          notes: string | null
          period: string
          sales_count: number
          salesperson_id: string
          trials_started: number
          updated_at: string
        }
        Insert: {
          activity_date: string
          contacts?: number
          created_at?: string
          created_by?: string | null
          id?: string
          meetings_held?: number
          meetings_scheduled?: number
          notes?: string | null
          period: string
          sales_count?: number
          salesperson_id: string
          trials_started?: number
          updated_at?: string
        }
        Update: {
          activity_date?: string
          contacts?: number
          created_at?: string
          created_by?: string | null
          id?: string
          meetings_held?: number
          meetings_scheduled?: number
          notes?: string | null
          period?: string
          sales_count?: number
          salesperson_id?: string
          trials_started?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "salesperson_daily_activity_salesperson_id_fkey"
            columns: ["salesperson_id"]
            isOneToOne: false
            referencedRelation: "salespeople"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salesperson_daily_activity_salesperson_id_fkey"
            columns: ["salesperson_id"]
            isOneToOne: false
            referencedRelation: "salespeople_basic"
            referencedColumns: ["id"]
          },
        ]
      }
      salesperson_payments: {
        Row: {
          advances_deducted: number
          commission_amount: number
          created_by: string | null
          id: string
          notes: string | null
          paid_at: string
          reference_month: string
          salary_amount: number
          salesperson_id: string
          total_amount: number
        }
        Insert: {
          advances_deducted?: number
          commission_amount?: number
          created_by?: string | null
          id?: string
          notes?: string | null
          paid_at?: string
          reference_month: string
          salary_amount?: number
          salesperson_id: string
          total_amount?: number
        }
        Update: {
          advances_deducted?: number
          commission_amount?: number
          created_by?: string | null
          id?: string
          notes?: string | null
          paid_at?: string
          reference_month?: string
          salary_amount?: number
          salesperson_id?: string
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "salesperson_payments_salesperson_id_fkey"
            columns: ["salesperson_id"]
            isOneToOne: false
            referencedRelation: "salespeople"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salesperson_payments_salesperson_id_fkey"
            columns: ["salesperson_id"]
            isOneToOne: false
            referencedRelation: "salespeople_basic"
            referencedColumns: ["id"]
          },
        ]
      }
      salesperson_sales: {
        Row: {
          amount: number
          billing_cycle: string
          closer_commission: number | null
          commission_amount: number
          company_id: string | null
          created_at: string
          created_by: string | null
          customer_company: string | null
          customer_name: string | null
          customer_origin: string | null
          id: string
          notes: string | null
          paid_amount: number
          released_at: string | null
          salesperson_id: string
          sdr_commission: number | null
          sdr_id: string | null
          status: string
        }
        Insert: {
          amount?: number
          billing_cycle?: string
          closer_commission?: number | null
          commission_amount?: number
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_company?: string | null
          customer_name?: string | null
          customer_origin?: string | null
          id?: string
          notes?: string | null
          paid_amount?: number
          released_at?: string | null
          salesperson_id: string
          sdr_commission?: number | null
          sdr_id?: string | null
          status?: string
        }
        Update: {
          amount?: number
          billing_cycle?: string
          closer_commission?: number | null
          commission_amount?: number
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_company?: string | null
          customer_name?: string | null
          customer_origin?: string | null
          id?: string
          notes?: string | null
          paid_amount?: number
          released_at?: string | null
          salesperson_id?: string
          sdr_commission?: number | null
          sdr_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "salesperson_sales_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salesperson_sales_salesperson_id_fkey"
            columns: ["salesperson_id"]
            isOneToOne: false
            referencedRelation: "salespeople"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salesperson_sales_salesperson_id_fkey"
            columns: ["salesperson_id"]
            isOneToOne: false
            referencedRelation: "salespeople_basic"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salesperson_sales_sdr_id_fkey"
            columns: ["sdr_id"]
            isOneToOne: false
            referencedRelation: "salespeople"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salesperson_sales_sdr_id_fkey"
            columns: ["sdr_id"]
            isOneToOne: false
            referencedRelation: "salespeople_basic"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_booking_exceptions: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          is_available: boolean
          reason: string | null
          starts_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          ends_at: string
          id?: string
          is_available?: boolean
          reason?: string | null
          starts_at: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          ends_at?: string
          id?: string
          is_available?: boolean
          reason?: string | null
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_booking_exceptions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_booking_settings: {
        Row: {
          booking_enabled: boolean
          booking_horizon_days: number
          company_id: string
          created_at: string
          default_duration_minutes: number
          minimum_notice_minutes: number
          slot_interval_minutes: number
          updated_at: string
          updated_by: string | null
          weekly_hours: Json
        }
        Insert: {
          booking_enabled?: boolean
          booking_horizon_days?: number
          company_id: string
          created_at?: string
          default_duration_minutes?: number
          minimum_notice_minutes?: number
          slot_interval_minutes?: number
          updated_at?: string
          updated_by?: string | null
          weekly_hours?: Json
        }
        Update: {
          booking_enabled?: boolean
          booking_horizon_days?: number
          company_id?: string
          created_at?: string
          default_duration_minutes?: number
          minimum_notice_minutes?: number
          slot_interval_minutes?: number
          updated_at?: string
          updated_by?: string | null
          weekly_hours?: Json
        }
        Relationships: [
          {
            foreignKeyName: "schedule_booking_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_conflict_overrides: {
        Row: {
          authorized_by: string
          company_id: string
          created_at: string
          id: string
          justification: string
          requested_slot: unknown
          resource_id: string
          resource_type: string
          service_order_id: string
          used_at: string | null
        }
        Insert: {
          authorized_by: string
          company_id: string
          created_at?: string
          id?: string
          justification: string
          requested_slot: unknown
          resource_id: string
          resource_type: string
          service_order_id: string
          used_at?: string | null
        }
        Update: {
          authorized_by?: string
          company_id?: string
          created_at?: string
          id?: string
          justification?: string
          requested_slot?: unknown
          resource_id?: string
          resource_type?: string
          service_order_id?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schedule_conflict_overrides_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_conflict_overrides_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "schedule_conflict_overrides_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      self_registration_attempts: {
        Row: {
          created_at: string
          email_hash: string
          id: string
          ip_hash: string | null
        }
        Insert: {
          created_at?: string
          email_hash: string
          id?: string
          ip_hash?: string | null
        }
        Update: {
          created_at?: string
          email_hash?: string
          id?: string
          ip_hash?: string | null
        }
        Relationships: []
      }
      service_cost_resources: {
        Row: {
          id: string
          override_value: number | null
          resource_id: string
          service_id: string
        }
        Insert: {
          id?: string
          override_value?: number | null
          resource_id: string
          service_id: string
        }
        Update: {
          id?: string
          override_value?: number | null
          resource_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_cost_resources_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "cost_resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_cost_resources_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "cost_resources_with_rate"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_cost_resources_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
        ]
      }
      service_costs: {
        Row: {
          company_id: string
          created_at: string | null
          extra_costs: Json | null
          hourly_rate: number
          hours: number
          id: string
          labor_cost: number | null
          notes: string | null
          service_id: string | null
          updated_at: string | null
        }
        Insert: {
          company_id: string
          created_at?: string | null
          extra_costs?: Json | null
          hourly_rate?: number
          hours?: number
          id?: string
          labor_cost?: number | null
          notes?: string | null
          service_id?: string | null
          updated_at?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          extra_costs?: Json | null
          hourly_rate?: number
          hours?: number
          id?: string
          labor_cost?: number | null
          notes?: string | null
          service_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_costs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_costs_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
        ]
      }
      service_gifts: {
        Row: {
          id: string
          name: string
          quantity: number | null
          resource_id: string | null
          service_id: string
          subtotal: number | null
          unit_cost: number | null
        }
        Insert: {
          id?: string
          name: string
          quantity?: number | null
          resource_id?: string | null
          service_id: string
          subtotal?: number | null
          unit_cost?: number | null
        }
        Update: {
          id?: string
          name?: string
          quantity?: number | null
          resource_id?: string | null
          service_id?: string
          subtotal?: number | null
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "service_gifts_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "cost_resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_gifts_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "cost_resources_with_rate"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_gifts_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
        ]
      }
      service_materials: {
        Row: {
          company_id: string
          created_at: string | null
          id: string
          item_name: string
          purchase_price: number
          quantity: number
          sale_price: number | null
          service_id: string | null
          sort_order: number | null
          stock_item_id: string | null
          subtotal: number | null
          unit: string
        }
        Insert: {
          company_id: string
          created_at?: string | null
          id?: string
          item_name: string
          purchase_price?: number
          quantity?: number
          sale_price?: number | null
          service_id?: string | null
          sort_order?: number | null
          stock_item_id?: string | null
          subtotal?: number | null
          unit?: string
        }
        Update: {
          company_id?: string
          created_at?: string | null
          id?: string
          item_name?: string
          purchase_price?: number
          quantity?: number
          sale_price?: number | null
          service_id?: string | null
          sort_order?: number | null
          stock_item_id?: string | null
          subtotal?: number | null
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_materials_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_materials_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_materials_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      service_order_activities: {
        Row: {
          activity_photos: string | null
          company_id: string
          component: string | null
          conformity_status: string | null
          created_at: string
          description: string
          equipment_id: string | null
          expected_max: number | null
          expected_min: number | null
          form_template_id: string | null
          freq_code: string | null
          guidance: string | null
          id: string
          is_measurement: boolean
          measured_value: number | null
          plan_activity_id: string | null
          responded_at: string | null
          responded_by: string | null
          section: string | null
          service_order_id: string
          sort_order: number
          unit: string | null
          updated_at: string
        }
        Insert: {
          activity_photos?: string | null
          company_id: string
          component?: string | null
          conformity_status?: string | null
          created_at?: string
          description: string
          equipment_id?: string | null
          expected_max?: number | null
          expected_min?: number | null
          form_template_id?: string | null
          freq_code?: string | null
          guidance?: string | null
          id?: string
          is_measurement?: boolean
          measured_value?: number | null
          plan_activity_id?: string | null
          responded_at?: string | null
          responded_by?: string | null
          section?: string | null
          service_order_id: string
          sort_order?: number
          unit?: string | null
          updated_at?: string
        }
        Update: {
          activity_photos?: string | null
          company_id?: string
          component?: string | null
          conformity_status?: string | null
          created_at?: string
          description?: string
          equipment_id?: string | null
          expected_max?: number | null
          expected_min?: number | null
          form_template_id?: string | null
          freq_code?: string | null
          guidance?: string | null
          id?: string
          is_measurement?: boolean
          measured_value?: number | null
          plan_activity_id?: string | null
          responded_at?: string | null
          responded_by?: string | null
          section?: string | null
          service_order_id?: string
          sort_order?: number
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_order_activities_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_activities_form_template_id_fkey"
            columns: ["form_template_id"]
            isOneToOne: false
            referencedRelation: "form_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_activities_plan_activity_id_fkey"
            columns: ["plan_activity_id"]
            isOneToOne: false
            referencedRelation: "contract_plan_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_activities_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "service_order_activities_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      service_order_assignees: {
        Row: {
          created_at: string
          id: string
          service_order_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          service_order_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          service_order_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_order_assignees_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "service_order_assignees_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      service_order_budget_items: {
        Row: {
          bdi: number
          company_id: string
          created_at: string
          description: string
          details: string | null
          id: string
          inventory_id: string | null
          item_type: string
          position: number
          price_override: number | null
          pricing_mode: string
          profit_rate: number
          quantity: number
          service_order_id: string
          service_type_id: string | null
          source_quote_item_id: string | null
          total_price: number
          unit_extras_cost: number
          unit_hourly_rate: number
          unit_hours: number
          unit_labor_cost: number
          unit_materials_cost: number
          unit_price: number
          unit_total_cost: number
          updated_at: string
        }
        Insert: {
          bdi?: number
          company_id: string
          created_at?: string
          description: string
          details?: string | null
          id?: string
          inventory_id?: string | null
          item_type?: string
          position?: number
          price_override?: number | null
          pricing_mode?: string
          profit_rate?: number
          quantity?: number
          service_order_id: string
          service_type_id?: string | null
          source_quote_item_id?: string | null
          total_price?: number
          unit_extras_cost?: number
          unit_hourly_rate?: number
          unit_hours?: number
          unit_labor_cost?: number
          unit_materials_cost?: number
          unit_price?: number
          unit_total_cost?: number
          updated_at?: string
        }
        Update: {
          bdi?: number
          company_id?: string
          created_at?: string
          description?: string
          details?: string | null
          id?: string
          inventory_id?: string | null
          item_type?: string
          position?: number
          price_override?: number | null
          pricing_mode?: string
          profit_rate?: number
          quantity?: number
          service_order_id?: string
          service_type_id?: string | null
          source_quote_item_id?: string | null
          total_price?: number
          unit_extras_cost?: number
          unit_hourly_rate?: number
          unit_hours?: number
          unit_labor_cost?: number
          unit_materials_cost?: number
          unit_price?: number
          unit_total_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_order_budget_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_budget_items_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_budget_items_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "service_order_budget_items_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_budget_items_service_type_id_fkey"
            columns: ["service_type_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_budget_items_source_quote_item_id_fkey"
            columns: ["source_quote_item_id"]
            isOneToOne: false
            referencedRelation: "quote_items"
            referencedColumns: ["id"]
          },
        ]
      }
      service_order_equipment: {
        Row: {
          checklist_position: number
          created_at: string
          equipment_id: string | null
          equipment_position: number
          form_template_id: string | null
          id: string
          service_order_id: string
        }
        Insert: {
          checklist_position?: number
          created_at?: string
          equipment_id?: string | null
          equipment_position?: number
          form_template_id?: string | null
          id?: string
          service_order_id: string
        }
        Update: {
          checklist_position?: number
          created_at?: string
          equipment_id?: string | null
          equipment_position?: number
          form_template_id?: string | null
          id?: string
          service_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_order_equipment_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_equipment_form_template_id_fkey"
            columns: ["form_template_id"]
            isOneToOne: false
            referencedRelation: "form_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_equipment_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "service_order_equipment_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      service_order_equipment_service_types: {
        Row: {
          company_id: string
          created_at: string
          equipment_id: string
          position: number
          service_order_id: string
          service_type_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          equipment_id: string
          position?: number
          service_order_id: string
          service_type_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          equipment_id?: string
          position?: number
          service_order_id?: string
          service_type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_order_equipment_service_types_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_equipment_service_types_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_equipment_service_types_order_service_fkey"
            columns: ["service_order_id", "service_type_id"]
            isOneToOne: false
            referencedRelation: "service_order_service_types"
            referencedColumns: ["service_order_id", "service_type_id"]
          },
          {
            foreignKeyName: "service_order_equipment_service_types_service_type_id_fkey"
            columns: ["service_type_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
        ]
      }
      service_order_materials: {
        Row: {
          committed_quantity: number
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          inventory_id: string
          notes: string | null
          quantity: number
          service_order_id: string
          stock_id: string
          unit_cost: number | null
          updated_at: string
        }
        Insert: {
          committed_quantity?: number
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          inventory_id: string
          notes?: string | null
          quantity: number
          service_order_id: string
          stock_id: string
          unit_cost?: number | null
          updated_at?: string
        }
        Update: {
          committed_quantity?: number
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          inventory_id?: string
          notes?: string | null
          quantity?: number
          service_order_id?: string
          stock_id?: string
          unit_cost?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_order_materials_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_materials_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "service_order_materials_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_materials_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      service_order_pmoc_document_links: {
        Row: {
          company_id: string
          created_at: string
          customer_id: string | null
          equipment_id: string | null
          id: string
          pmoc_document_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          customer_id?: string | null
          equipment_id?: string | null
          id?: string
          pmoc_document_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          customer_id?: string | null
          equipment_id?: string | null
          id?: string
          pmoc_document_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_order_pmoc_document_links_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_pmoc_document_links_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_pmoc_document_links_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_pmoc_document_links_pmoc_document_id_fkey"
            columns: ["pmoc_document_id"]
            isOneToOne: false
            referencedRelation: "service_order_pmoc_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      service_order_pmoc_documents: {
        Row: {
          company_id: string
          content_hash: string
          doc_type: string
          file_name: string
          generated_at: string
          generated_by: string | null
          id: string
          pdf_storage_path: string
          service_order_id: string
          snapshot: Json
          valid_until: string | null
          version: number
        }
        Insert: {
          company_id: string
          content_hash: string
          doc_type: string
          file_name: string
          generated_at?: string
          generated_by?: string | null
          id?: string
          pdf_storage_path: string
          service_order_id: string
          snapshot: Json
          valid_until?: string | null
          version: number
        }
        Update: {
          company_id?: string
          content_hash?: string
          doc_type?: string
          file_name?: string
          generated_at?: string
          generated_by?: string | null
          id?: string
          pdf_storage_path?: string
          service_order_id?: string
          snapshot?: Json
          valid_until?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_order_pmoc_documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_pmoc_documents_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "service_order_pmoc_documents_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      service_order_service_types: {
        Row: {
          company_id: string
          created_at: string
          position: number
          service_order_id: string
          service_type_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          position?: number
          service_order_id: string
          service_type_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          position?: number
          service_order_id?: string
          service_type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_order_service_types_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_service_types_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "service_order_service_types_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_service_types_service_type_id_fkey"
            columns: ["service_type_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
        ]
      }
      service_orders: {
        Row: {
          admin_indirect_rate: number
          bdi: number
          check_in_by: string | null
          check_in_location: Json | null
          check_in_time: string | null
          check_out_by: string | null
          check_out_location: Json | null
          check_out_time: string | null
          client_signature: string | null
          client_signature_at: string | null
          client_signed_by: string | null
          client_signed_location: Json | null
          commercial_adjustment: number
          company_id: string
          completed_at: string | null
          contract_id: string | null
          contract_reference_date: string | null
          contract_visit_customized_at: string | null
          created_at: string
          created_by: string | null
          crm_automation_action_key: string | null
          crm_automation_rule_id: string | null
          crm_checklist_id: string | null
          customer_id: string | null
          description: string | null
          diagnosis: string | null
          displacement_cost: number
          distance_km: number
          duration_minutes: number
          entry_type: string
          equipment_id: string | null
          form_template_id: string | null
          generate_nps_survey: boolean | null
          id: string
          km_cost: number
          labor_hours: number | null
          labor_value: number | null
          lead_id: string | null
          notes: string | null
          order_number: number
          legacy_order_number: number | null
          origin: string
          os_type: Database["public"]["Enums"]["os_type"]
          partial_finish: boolean
          parts_used: Json | null
          parts_value: number | null
          paused_at: string | null
          pmoc_conformity_notes: string | null
          pmoc_conformity_status: string | null
          profit_rate: number
          public_short_code: string | null
          quote_id: string | null
          recurrence_end_date: string | null
          recurrence_group_id: string | null
          recurrence_indeterminate: boolean
          recurrence_interval: number | null
          recurrence_type: string | null
          recurrence_weekdays: number[] | null
          require_client_signature: boolean | null
          require_tech_signature: boolean | null
          resumed_at: string | null
          schedule_plan: Json
          scheduled_date: string | null
          scheduled_days: number | null
          scheduled_time: string | null
          service_address: string | null
          service_address_number: string | null
          service_city: string | null
          service_latitude: number | null
          service_longitude: number | null
          service_neighborhood: string | null
          service_state: string | null
          service_type_id: string | null
          service_zip_code: string | null
          show_in_schedule: boolean
          snapshot_data: Json | null
          solution: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["os_status"]
          task_title: string | null
          task_type_id: string | null
          tax_rate: number
          team_id: string | null
          tech_signature: string | null
          tech_signature_at: string | null
          tech_signed_by: string | null
          tech_signed_location: Json | null
          technician_id: string | null
          total_cost: number
          show_values_to_customer: boolean
          commercial_revision: number
          total_value: number | null
          updated_at: string
          use_bdi: boolean
        }
        Insert: {
          admin_indirect_rate?: number
          bdi?: number
          check_in_by?: string | null
          check_in_location?: Json | null
          check_in_time?: string | null
          check_out_by?: string | null
          check_out_location?: Json | null
          check_out_time?: string | null
          client_signature?: string | null
          client_signature_at?: string | null
          client_signed_by?: string | null
          client_signed_location?: Json | null
          commercial_adjustment?: number
          company_id: string
          completed_at?: string | null
          contract_id?: string | null
          contract_reference_date?: string | null
          contract_visit_customized_at?: string | null
          created_at?: string
          created_by?: string | null
          crm_automation_action_key?: string | null
          crm_automation_rule_id?: string | null
          crm_checklist_id?: string | null
          customer_id?: string | null
          description?: string | null
          diagnosis?: string | null
          displacement_cost?: number
          distance_km?: number
          duration_minutes?: number
          entry_type?: string
          equipment_id?: string | null
          form_template_id?: string | null
          generate_nps_survey?: boolean | null
          id?: string
          km_cost?: number
          labor_hours?: number | null
          labor_value?: number | null
          lead_id?: string | null
          notes?: string | null
          order_number?: number
          legacy_order_number?: number | null
          origin?: string
          os_type?: Database["public"]["Enums"]["os_type"]
          partial_finish?: boolean
          parts_used?: Json | null
          parts_value?: number | null
          paused_at?: string | null
          pmoc_conformity_notes?: string | null
          pmoc_conformity_status?: string | null
          profit_rate?: number
          public_short_code?: string | null
          quote_id?: string | null
          recurrence_end_date?: string | null
          recurrence_group_id?: string | null
          recurrence_indeterminate?: boolean
          recurrence_interval?: number | null
          recurrence_type?: string | null
          recurrence_weekdays?: number[] | null
          require_client_signature?: boolean | null
          require_tech_signature?: boolean | null
          resumed_at?: string | null
          schedule_plan?: Json
          scheduled_date?: string | null
          scheduled_days?: number | null
          scheduled_time?: string | null
          service_address?: string | null
          service_address_number?: string | null
          service_city?: string | null
          service_latitude?: number | null
          service_longitude?: number | null
          service_neighborhood?: string | null
          service_state?: string | null
          service_type_id?: string | null
          service_zip_code?: string | null
          show_in_schedule?: boolean
          snapshot_data?: Json | null
          solution?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["os_status"]
          task_title?: string | null
          task_type_id?: string | null
          tax_rate?: number
          team_id?: string | null
          tech_signature?: string | null
          tech_signature_at?: string | null
          tech_signed_by?: string | null
          tech_signed_location?: Json | null
          technician_id?: string | null
          total_cost?: number
          show_values_to_customer?: boolean
          commercial_revision?: number
          total_value?: number | null
          updated_at?: string
          use_bdi?: boolean
        }
        Update: {
          admin_indirect_rate?: number
          bdi?: number
          check_in_by?: string | null
          check_in_location?: Json | null
          check_in_time?: string | null
          check_out_by?: string | null
          check_out_location?: Json | null
          check_out_time?: string | null
          client_signature?: string | null
          client_signature_at?: string | null
          client_signed_by?: string | null
          client_signed_location?: Json | null
          commercial_adjustment?: number
          company_id?: string
          completed_at?: string | null
          contract_id?: string | null
          contract_reference_date?: string | null
          contract_visit_customized_at?: string | null
          created_at?: string
          created_by?: string | null
          crm_automation_action_key?: string | null
          crm_automation_rule_id?: string | null
          crm_checklist_id?: string | null
          customer_id?: string | null
          description?: string | null
          diagnosis?: string | null
          displacement_cost?: number
          distance_km?: number
          duration_minutes?: number
          entry_type?: string
          equipment_id?: string | null
          form_template_id?: string | null
          generate_nps_survey?: boolean | null
          id?: string
          km_cost?: number
          labor_hours?: number | null
          labor_value?: number | null
          lead_id?: string | null
          notes?: string | null
          order_number?: number
          legacy_order_number?: number | null
          origin?: string
          os_type?: Database["public"]["Enums"]["os_type"]
          partial_finish?: boolean
          parts_used?: Json | null
          parts_value?: number | null
          paused_at?: string | null
          pmoc_conformity_notes?: string | null
          pmoc_conformity_status?: string | null
          profit_rate?: number
          public_short_code?: string | null
          quote_id?: string | null
          recurrence_end_date?: string | null
          recurrence_group_id?: string | null
          recurrence_indeterminate?: boolean
          recurrence_interval?: number | null
          recurrence_type?: string | null
          recurrence_weekdays?: number[] | null
          require_client_signature?: boolean | null
          require_tech_signature?: boolean | null
          resumed_at?: string | null
          schedule_plan?: Json
          scheduled_date?: string | null
          scheduled_days?: number | null
          scheduled_time?: string | null
          service_address?: string | null
          service_address_number?: string | null
          service_city?: string | null
          service_latitude?: number | null
          service_longitude?: number | null
          service_neighborhood?: string | null
          service_state?: string | null
          service_type_id?: string | null
          service_zip_code?: string | null
          show_in_schedule?: boolean
          snapshot_data?: Json | null
          solution?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["os_status"]
          task_title?: string | null
          task_type_id?: string | null
          tax_rate?: number
          team_id?: string | null
          tech_signature?: string | null
          tech_signature_at?: string | null
          tech_signed_by?: string | null
          tech_signed_location?: Json | null
          technician_id?: string | null
          total_cost?: number
          show_values_to_customer?: boolean
          commercial_revision?: number
          total_value?: number | null
          updated_at?: string
          use_bdi?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "service_orders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_health_status"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "service_orders_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_crm_automation_rule_id_fkey"
            columns: ["crm_automation_rule_id"]
            isOneToOne: false
            referencedRelation: "crm_automation_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_form_template_id_fkey"
            columns: ["form_template_id"]
            isOneToOne: false
            referencedRelation: "form_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_service_type_id_fkey"
            columns: ["service_type_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_task_type_id_fkey"
            columns: ["task_type_id"]
            isOneToOne: false
            referencedRelation: "task_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      service_rating_criteria: {
        Row: {
          created_at: string
          criterion_id: string | null
          id: string
          label_snapshot: string
          rating_id: string
          value: number
        }
        Insert: {
          created_at?: string
          criterion_id?: string | null
          id?: string
          label_snapshot: string
          rating_id: string
          value: number
        }
        Update: {
          created_at?: string
          criterion_id?: string | null
          id?: string
          label_snapshot?: string
          rating_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_rating_criteria_criterion_id_fkey"
            columns: ["criterion_id"]
            isOneToOne: false
            referencedRelation: "nps_criteria"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_rating_criteria_rating_id_fkey"
            columns: ["rating_id"]
            isOneToOne: false
            referencedRelation: "service_ratings"
            referencedColumns: ["id"]
          },
        ]
      }
      service_ratings: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          nps_score: number | null
          professionalism_rating: number | null
          punctuality_rating: number | null
          quality_rating: number | null
          rated_at: string | null
          rated_by_name: string | null
          service_order_id: string
          token: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          nps_score?: number | null
          professionalism_rating?: number | null
          punctuality_rating?: number | null
          quality_rating?: number | null
          rated_at?: string | null
          rated_by_name?: string | null
          service_order_id: string
          token?: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          nps_score?: number | null
          professionalism_rating?: number | null
          punctuality_rating?: number | null
          quality_rating?: number | null
          rated_at?: string | null
          rated_by_name?: string | null
          service_order_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_ratings_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: true
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "service_ratings_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: true
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      service_type_categories: {
        Row: {
          color: string | null
          company_id: string
          created_at: string
          id: string
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          color?: string | null
          company_id: string
          created_at?: string
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          color?: string | null
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      service_types: {
        Row: {
          category_id: string | null
          codigo_nbs: string | null
          codigo_servico: string | null
          codigo_tributacao_municipal: string | null
          color: string
          company_id: string
          created_at: string
          default_price: number | null
          description: string | null
          id: string
          is_active: boolean
          iss_aliquota: number | null
          item_lc116: string | null
          name: string
          number_prefix: string | null
          requires_equipment: boolean
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          codigo_nbs?: string | null
          codigo_servico?: string | null
          codigo_tributacao_municipal?: string | null
          color?: string
          company_id: string
          created_at?: string
          default_price?: number | null
          description?: string | null
          id?: string
          is_active?: boolean
          iss_aliquota?: number | null
          item_lc116?: string | null
          name: string
          number_prefix?: string | null
          requires_equipment?: boolean
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          codigo_nbs?: string | null
          codigo_servico?: string | null
          codigo_tributacao_municipal?: string | null
          color?: string
          company_id?: string
          created_at?: string
          default_price?: number | null
          description?: string | null
          id?: string
          is_active?: boolean
          iss_aliquota?: number | null
          item_lc116?: string | null
          name?: string
          number_prefix?: string | null
          requires_equipment?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_types_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "service_type_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_types_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_access: {
        Row: {
          company_id: string
          created_at: string
          id: string
          stock_id: string
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          stock_id: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          stock_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_access_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      stocks: {
        Row: {
          company_id: string
          created_at: string
          customer_id: string | null
          id: string
          is_default: boolean
          name: string
          purpose: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          customer_id?: string | null
          id?: string
          is_default?: boolean
          name: string
          purpose?: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          customer_id?: string | null
          id?: string
          is_default?: boolean
          name?: string
          purpose?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stocks_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_cancellation_requests: {
        Row: {
          admin_notes: string | null
          company_id: string
          created_at: string
          id: string
          processed_at: string | null
          processed_by: string | null
          reason: string
          reason_details: string | null
          requested_by: string | null
          scheduled_cancellation_date: string | null
          status: string
          updated_at: string
        }
        Insert: {
          admin_notes?: string | null
          company_id: string
          created_at?: string
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          reason: string
          reason_details?: string | null
          requested_by?: string | null
          scheduled_cancellation_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          company_id?: string
          created_at?: string
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          reason?: string
          reason_details?: string | null
          requested_by?: string | null
          scheduled_cancellation_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_cancellation_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_change_requests: {
        Row: {
          initial_activation: boolean
          source_company_snapshot: Json | null
          payment_creation_state: string
          amount_due: number
          applied_at: string | null
          asaas_payment_id: string | null
          change_kind: string
          company_id: string
          created_at: string
          credit_amount: number
          expires_at: string
          id: string
          next_renewal_at: string
          paid_at: string | null
          period_ends_at: string
          period_started_at: string
          remaining_ratio: number
          request_fingerprint: string
          requested_by: string | null
          resets_billing_anchor: boolean
          source_billing_cycle: string
          source_monthly_value: number
          source_nfse_tier: number | null
          source_period_value: number
          source_plan_code: string | null
          source_subscription_value: number
          source_whatsapp_tier: number | null
          status: string
          target_billing_cycle: string
          target_extra_users: number
          target_label: string | null
          target_max_users: number
          target_modules: string[]
          target_monthly_value: number
          target_nfse_tier: number | null
          target_period_value: number
          target_plan_code: string
          target_whatsapp_tier: number | null
          updated_at: string
        }
        Insert: {
          initial_activation?: boolean
          source_company_snapshot?: Json | null
          payment_creation_state?: string
          amount_due: number
          applied_at?: string | null
          asaas_payment_id?: string | null
          change_kind?: string
          company_id: string
          created_at?: string
          credit_amount?: number
          expires_at?: string
          id?: string
          next_renewal_at: string
          paid_at?: string | null
          period_ends_at: string
          period_started_at: string
          remaining_ratio: number
          request_fingerprint: string
          requested_by?: string | null
          resets_billing_anchor?: boolean
          source_billing_cycle: string
          source_monthly_value: number
          source_nfse_tier?: number | null
          source_period_value: number
          source_plan_code?: string | null
          source_subscription_value: number
          source_whatsapp_tier?: number | null
          status?: string
          target_billing_cycle: string
          target_extra_users?: number
          target_label?: string | null
          target_max_users: number
          target_modules?: string[]
          target_monthly_value: number
          target_nfse_tier?: number | null
          target_period_value: number
          target_plan_code: string
          target_whatsapp_tier?: number | null
          updated_at?: string
        }
        Update: {
          initial_activation?: boolean
          source_company_snapshot?: Json | null
          payment_creation_state?: string
          amount_due?: number
          applied_at?: string | null
          asaas_payment_id?: string | null
          change_kind?: string
          company_id?: string
          created_at?: string
          credit_amount?: number
          expires_at?: string
          id?: string
          next_renewal_at?: string
          paid_at?: string | null
          period_ends_at?: string
          period_started_at?: string
          remaining_ratio?: number
          request_fingerprint?: string
          requested_by?: string | null
          resets_billing_anchor?: boolean
          source_billing_cycle?: string
          source_monthly_value?: number
          source_nfse_tier?: number | null
          source_period_value?: number
          source_plan_code?: string | null
          source_subscription_value?: number
          source_whatsapp_tier?: number | null
          status?: string
          target_billing_cycle?: string
          target_extra_users?: number
          target_label?: string | null
          target_max_users?: number
          target_modules?: string[]
          target_monthly_value?: number
          target_nfse_tier?: number | null
          target_period_value?: number
          target_plan_code?: string
          target_whatsapp_tier?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_change_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_history: {
        Row: {
          changed_by: string | null
          company_id: string
          created_at: string
          id: string
          new_plan: string | null
          new_status: string | null
          new_value: number | null
          previous_plan: string | null
          previous_status: string | null
          previous_value: number | null
          reason: string | null
        }
        Insert: {
          changed_by?: string | null
          company_id: string
          created_at?: string
          id?: string
          new_plan?: string | null
          new_status?: string | null
          new_value?: number | null
          previous_plan?: string | null
          previous_status?: string | null
          previous_value?: number | null
          reason?: string | null
        }
        Update: {
          changed_by?: string | null
          company_id?: string
          created_at?: string
          id?: string
          new_plan?: string | null
          new_status?: string | null
          new_value?: number | null
          previous_plan?: string | null
          previous_status?: string | null
          previous_value?: number | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscription_history_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_modules: {
        Row: {
          code: string
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          price: number | null
          sort_order: number | null
          type: string | null
        }
        Insert: {
          code: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          price?: number | null
          sort_order?: number | null
          type?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          price?: number | null
          sort_order?: number | null
          type?: string | null
        }
        Relationships: []
      }
      subscription_checkout_attempts: {
        Row: {
          amount: number
          asaas_authorization_id: string | null
          asaas_payment_id: string | null
          asaas_subscription_id: string | null
          authorization_status: string | null
          billing_cycle: string
          checkout_status: string
          company_id: string
          completed_at: string | null
          created_at: string
          due_date: string
          gateway_correlation_ref: string
          id: string
          last_error_code: string | null
          payment_mode: string
          pix_conciliation_identifier: string | null
          pix_copy_paste: string | null
          pix_end_to_end_identifier: string | null
          pix_expiration_date: string | null
          pix_qr_code: string | null
          pix_qr_code_id: string | null
          purpose: string
          subscription_change_request_id: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          asaas_authorization_id?: string | null
          asaas_payment_id?: string | null
          asaas_subscription_id?: string | null
          authorization_status?: string | null
          billing_cycle: string
          checkout_status?: string
          company_id: string
          completed_at?: string | null
          created_at?: string
          due_date: string
          gateway_correlation_ref: string
          id?: string
          last_error_code?: string | null
          payment_mode: string
          pix_conciliation_identifier?: string | null
          pix_copy_paste?: string | null
          pix_end_to_end_identifier?: string | null
          pix_expiration_date?: string | null
          pix_qr_code?: string | null
          pix_qr_code_id?: string | null
          purpose?: string
          subscription_change_request_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          asaas_authorization_id?: string | null
          asaas_payment_id?: string | null
          asaas_subscription_id?: string | null
          authorization_status?: string | null
          billing_cycle?: string
          checkout_status?: string
          company_id?: string
          completed_at?: string | null
          created_at?: string
          due_date?: string
          gateway_correlation_ref?: string
          id?: string
          last_error_code?: string | null
          payment_mode?: string
          pix_conciliation_identifier?: string | null
          pix_copy_paste?: string | null
          pix_end_to_end_identifier?: string | null
          pix_expiration_date?: string | null
          pix_qr_code?: string | null
          pix_qr_code_id?: string | null
          purpose?: string
          subscription_change_request_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_checkout_attempts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_checkout_attempts_subscription_change_request_id_fkey"
            columns: ["subscription_change_request_id"]
            isOneToOne: false
            referencedRelation: "subscription_change_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_payments: {
        Row: {
          amount: number
          asaas_customer_id: string | null
          asaas_payment_id: string | null
          billing_cycle: string | null
          billing_type: string | null
          company_id: string
          created_at: string
          due_date: string | null
          id: string
          invoice_url: string | null
          ltv_credited_at: string | null
          nfse_error: string | null
          nfse_invoice_id: string | null
          nfse_number: string | null
          nfse_pdf_url: string | null
          nfse_requested_at: string | null
          nfse_status: string | null
          nfse_xml_url: string | null
          paid_at: string | null
          payment_method: string | null
          pix_copy_paste: string | null
          pix_expiration_date: string | null
          pix_qr_code: string | null
          status: string
          subscription_change_request_id: string | null
          type: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          asaas_customer_id?: string | null
          asaas_payment_id?: string | null
          billing_cycle?: string | null
          billing_type?: string | null
          company_id: string
          created_at?: string
          due_date?: string | null
          id?: string
          invoice_url?: string | null
          ltv_credited_at?: string | null
          nfse_error?: string | null
          nfse_invoice_id?: string | null
          nfse_number?: string | null
          nfse_pdf_url?: string | null
          nfse_requested_at?: string | null
          nfse_status?: string | null
          nfse_xml_url?: string | null
          paid_at?: string | null
          payment_method?: string | null
          pix_copy_paste?: string | null
          pix_expiration_date?: string | null
          pix_qr_code?: string | null
          status?: string
          subscription_change_request_id?: string | null
          type?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          asaas_customer_id?: string | null
          asaas_payment_id?: string | null
          billing_cycle?: string | null
          billing_type?: string | null
          company_id?: string
          created_at?: string
          due_date?: string | null
          id?: string
          invoice_url?: string | null
          ltv_credited_at?: string | null
          nfse_error?: string | null
          nfse_invoice_id?: string | null
          nfse_number?: string | null
          nfse_pdf_url?: string | null
          nfse_requested_at?: string | null
          nfse_status?: string | null
          nfse_xml_url?: string | null
          paid_at?: string | null
          payment_method?: string | null
          pix_copy_paste?: string | null
          pix_expiration_date?: string | null
          pix_qr_code?: string | null
          status?: string
          subscription_change_request_id?: string | null
          type?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_payments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_subscription_change_request_id_fkey"
            columns: ["subscription_change_request_id"]
            isOneToOne: false
            referencedRelation: "subscription_change_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          business_core: string
          code: string
          created_at: string | null
          description: string | null
          features: Json | null
          id: string
          included_modules: Json | null
          is_active: boolean | null
          max_users: number | null
          monthly_customer_email_limit: number
          max_video_questions: number
          name: string
          price: number
        }
        Insert: {
          business_core?: string
          code: string
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          included_modules?: Json | null
          is_active?: boolean | null
          max_users?: number | null
          monthly_customer_email_limit?: number
          max_video_questions?: number
          name: string
          price?: number
        }
        Update: {
          business_core?: string
          code?: string
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          included_modules?: Json | null
          is_active?: boolean | null
          max_users?: number | null
          monthly_customer_email_limit?: number
          max_video_questions?: number
          name?: string
          price?: number
        }
        Relationships: []
      }
      supplier_label_assignments: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          label_id: string
          position: number
          supplier_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          label_id: string
          position?: number
          supplier_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          label_id?: string
          position?: number
          supplier_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_label_assignments_label_id_company_id_fkey"
            columns: ["label_id", "company_id"]
            isOneToOne: false
            referencedRelation: "party_labels"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "supplier_label_assignments_supplier_id_company_id_fkey"
            columns: ["supplier_id", "company_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          company_id: string
          contact_name: string | null
          cpf_cnpj: string | null
          created_at: string
          created_by: string | null
          custom_fields: Json
          email: string | null
          id: string
          label_id: string | null
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          company_id: string
          contact_name?: string | null
          cpf_cnpj?: string | null
          created_at?: string
          created_by?: string | null
          custom_fields?: Json
          email?: string | null
          id?: string
          label_id?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          company_id?: string
          contact_name?: string | null
          cpf_cnpj?: string | null
          created_at?: string
          created_by?: string | null
          custom_fields?: Json
          email?: string | null
          id?: string
          label_id?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_label_id_fkey"
            columns: ["label_id"]
            isOneToOne: false
            referencedRelation: "party_labels"
            referencedColumns: ["id"]
          },
        ]
      }
      task_types: {
        Row: {
          color: string
          company_id: string
          created_at: string
          description: string | null
          icon: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          color?: string
          company_id: string
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          color?: string
          company_id?: string
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_types_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          created_at: string | null
          id: string
          team_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          team_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          color: string | null
          company_id: string
          created_at: string | null
          created_by: string | null
          description: string | null
          icon_name: string | null
          id: string
          is_active: boolean | null
          name: string
          photo_url: string | null
          updated_at: string | null
        }
        Insert: {
          color?: string | null
          company_id: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          icon_name?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          photo_url?: string | null
          updated_at?: string | null
        }
        Update: {
          color?: string | null
          company_id?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          icon_name?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          photo_url?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teams_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      technician_locations: {
        Row: {
          address: string | null
          company_id: string
          created_at: string
          event_type: string
          id: string
          lat: number
          lng: number
          service_order_id: string | null
          user_id: string
        }
        Insert: {
          address?: string | null
          company_id: string
          created_at?: string
          event_type?: string
          id?: string
          lat: number
          lng: number
          service_order_id?: string | null
          user_id: string
        }
        Update: {
          address?: string | null
          company_id?: string
          created_at?: string
          event_type?: string
          id?: string
          lat?: number
          lng?: number
          service_order_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "technician_locations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "technician_locations_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "technician_locations_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_charge_batches: {
        Row: {
          billing_type: string
          category: string | null
          client_request_id: string
          company_id: string
          cost_center_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          description: string | null
          discount_days: number
          discount_percent: number
          finance_account_id: string | null
          fine_type: string
          fine_value: number
          first_due_date: string
          id: string
          installment_count: number
          interest_percent: number
          payload_hash: string
          post_to_finance: boolean
          status: string
          total_value: number
          updated_at: string
        }
        Insert: {
          billing_type: string
          category?: string | null
          client_request_id: string
          company_id: string
          cost_center_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          description?: string | null
          discount_days?: number
          discount_percent?: number
          finance_account_id?: string | null
          fine_type?: string
          fine_value?: number
          first_due_date: string
          id?: string
          installment_count: number
          interest_percent?: number
          payload_hash: string
          post_to_finance?: boolean
          status?: string
          total_value: number
          updated_at?: string
        }
        Update: {
          billing_type?: string
          category?: string | null
          client_request_id?: string
          company_id?: string
          cost_center_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          description?: string | null
          discount_days?: number
          discount_percent?: number
          finance_account_id?: string | null
          fine_type?: string
          fine_value?: number
          first_due_date?: string
          id?: string
          installment_count?: number
          interest_percent?: number
          payload_hash?: string
          post_to_finance?: boolean
          status?: string
          total_value?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_charge_batches_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_charge_batches_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_charge_batches_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_charge_batches_finance_account_id_fkey"
            columns: ["finance_account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_charges: {
        Row: {
          asaas_installment_id: string | null
          asaas_payment_id: string | null
          base_value: number | null
          batch_id: string | null
          billing_type: string | null
          boleto_url: string | null
          card_fee_payer: string | null
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_max_installments: number | null
          description: string | null
          due_date: string | null
          finance_sync_checked_at: string | null
          finance_sync_error: string | null
          finance_sync_status: string | null
          gateway_creation_claim_token: string | null
          gateway_creation_claimed_at: string | null
          id: string
          installment_number: number | null
          installment_total: number | null
          invoice_url: string | null
          net_value: number | null
          payment_date: string | null
          pix_copy_paste: string | null
          post_to_finance: boolean
          public_short_code: string | null
          source_id: string | null
          source_type: string
          status: string
          subscription_id: string | null
          superseded_asaas_payment_ids: string[]
          updated_at: string
          value: number
        }
        Insert: {
          asaas_installment_id?: string | null
          asaas_payment_id?: string | null
          base_value?: number | null
          batch_id?: string | null
          billing_type?: string | null
          boleto_url?: string | null
          card_fee_payer?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_max_installments?: number | null
          description?: string | null
          due_date?: string | null
          finance_sync_checked_at?: string | null
          finance_sync_error?: string | null
          finance_sync_status?: string | null
          gateway_creation_claim_token?: string | null
          gateway_creation_claimed_at?: string | null
          id?: string
          installment_number?: number | null
          installment_total?: number | null
          invoice_url?: string | null
          net_value?: number | null
          payment_date?: string | null
          pix_copy_paste?: string | null
          post_to_finance?: boolean
          public_short_code?: string | null
          source_id?: string | null
          source_type?: string
          status?: string
          subscription_id?: string | null
          superseded_asaas_payment_ids?: string[]
          updated_at?: string
          value: number
        }
        Update: {
          asaas_installment_id?: string | null
          asaas_payment_id?: string | null
          base_value?: number | null
          batch_id?: string | null
          billing_type?: string | null
          boleto_url?: string | null
          card_fee_payer?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_max_installments?: number | null
          description?: string | null
          due_date?: string | null
          finance_sync_checked_at?: string | null
          finance_sync_error?: string | null
          finance_sync_status?: string | null
          gateway_creation_claim_token?: string | null
          gateway_creation_claimed_at?: string | null
          id?: string
          installment_number?: number | null
          installment_total?: number | null
          invoice_url?: string | null
          net_value?: number | null
          payment_date?: string | null
          pix_copy_paste?: string | null
          post_to_finance?: boolean
          public_short_code?: string | null
          source_id?: string | null
          source_type?: string
          status?: string
          subscription_id?: string | null
          superseded_asaas_payment_ids?: string[]
          updated_at?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "tenant_charges_batch_company_fkey"
            columns: ["batch_id", "company_id"]
            isOneToOne: false
            referencedRelation: "tenant_charge_batches"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "tenant_charges_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_charges_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_charges_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "tenant_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_payment_accounts: {
        Row: {
          allow_boleto: boolean
          allow_card: boolean
          allow_pix: boolean
          asaas_account_id: string | null
          asaas_webhook_id: string | null
          auto_post_fees: boolean
          auto_post_to_finance: boolean
          card_fee_override: Json | null
          card_fee_payer: string
          card_fees_cache: Json | null
          card_fees_synced_at: string | null
          card_recurring_enabled: boolean
          company_id: string
          created_at: string
          created_by: string | null
          default_description: string | null
          default_discount_days: number | null
          default_discount_percent: number | null
          default_due_days: number
          default_fee_category: string
          default_finance_account_id: string | null
          default_fine_percent: number
          default_income_category: string | null
          default_interest_percent: number
          default_max_installments: number
          id: string
          mode: string
          pix_auto_enabled: boolean
          provider: string
          status: string
          updated_at: string
          vault_secret_name: string | null
          wallet_id: string | null
          webhook_auth_token_name: string | null
        }
        Insert: {
          allow_boleto?: boolean
          allow_card?: boolean
          allow_pix?: boolean
          asaas_account_id?: string | null
          asaas_webhook_id?: string | null
          auto_post_fees?: boolean
          auto_post_to_finance?: boolean
          card_fee_override?: Json | null
          card_fee_payer?: string
          card_fees_cache?: Json | null
          card_fees_synced_at?: string | null
          card_recurring_enabled?: boolean
          company_id: string
          created_at?: string
          created_by?: string | null
          default_description?: string | null
          default_discount_days?: number | null
          default_discount_percent?: number | null
          default_due_days?: number
          default_fee_category?: string
          default_finance_account_id?: string | null
          default_fine_percent?: number
          default_income_category?: string | null
          default_interest_percent?: number
          default_max_installments?: number
          id?: string
          mode?: string
          pix_auto_enabled?: boolean
          provider?: string
          status?: string
          updated_at?: string
          vault_secret_name?: string | null
          wallet_id?: string | null
          webhook_auth_token_name?: string | null
        }
        Update: {
          allow_boleto?: boolean
          allow_card?: boolean
          allow_pix?: boolean
          asaas_account_id?: string | null
          asaas_webhook_id?: string | null
          auto_post_fees?: boolean
          auto_post_to_finance?: boolean
          card_fee_override?: Json | null
          card_fee_payer?: string
          card_fees_cache?: Json | null
          card_fees_synced_at?: string | null
          card_recurring_enabled?: boolean
          company_id?: string
          created_at?: string
          created_by?: string | null
          default_description?: string | null
          default_discount_days?: number | null
          default_discount_percent?: number | null
          default_due_days?: number
          default_fee_category?: string
          default_finance_account_id?: string | null
          default_fine_percent?: number
          default_income_category?: string | null
          default_interest_percent?: number
          default_max_installments?: number
          id?: string
          mode?: string
          pix_auto_enabled?: boolean
          provider?: string
          status?: string
          updated_at?: string
          vault_secret_name?: string | null
          wallet_id?: string | null
          webhook_auth_token_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_payment_accounts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_payment_accounts_default_finance_account_id_fkey"
            columns: ["default_finance_account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_payment_webhook_events: {
        Row: {
          asaas_payment_id: string | null
          company_id: string | null
          event_id: string
          event_type: string | null
          last_error: string | null
          payload_hash: string | null
          raw_payload: Json | null
          received_at: string
          retry_count: number
          status: string
        }
        Insert: {
          asaas_payment_id?: string | null
          company_id?: string | null
          event_id: string
          event_type?: string | null
          last_error?: string | null
          payload_hash?: string | null
          raw_payload?: Json | null
          received_at?: string
          retry_count?: number
          status?: string
        }
        Update: {
          asaas_payment_id?: string | null
          company_id?: string | null
          event_id?: string
          event_type?: string | null
          last_error?: string | null
          payload_hash?: string | null
          raw_payload?: Json | null
          received_at?: string
          retry_count?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_payment_webhook_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_subscriptions: {
        Row: {
          archived_at: string | null
          asaas_subscription_id: string | null
          billing_type: string
          category: string | null
          checkout_expires_at: string | null
          checkout_id: string | null
          checkout_status: string | null
          checkout_url: string | null
          company_id: string
          cost_center_id: string | null
          created_at: string
          created_by: string | null
          credit_card_brand: string | null
          credit_card_last4: string | null
          credit_card_token_name: string | null
          customer_id: string | null
          cycle: string
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          fine_percent: number | null
          fine_type: string | null
          fine_value: number | null
          gateway_correlation_ref: string | null
          id: string
          interest_percent: number | null
          max_payments: number | null
          next_due_date: string | null
          pix_auto_authorization_id: string | null
          pix_auto_copy_paste: string | null
          pix_auto_qr_code: string | null
          pix_auto_status: string | null
          public_short_code: string | null
          source_id: string | null
          source_type: string | null
          status: string
          updated_at: string
          value: number
        }
        Insert: {
          archived_at?: string | null
          asaas_subscription_id?: string | null
          billing_type: string
          category?: string | null
          checkout_expires_at?: string | null
          checkout_id?: string | null
          checkout_status?: string | null
          checkout_url?: string | null
          company_id: string
          cost_center_id?: string | null
          created_at?: string
          created_by?: string | null
          credit_card_brand?: string | null
          credit_card_last4?: string | null
          credit_card_token_name?: string | null
          customer_id?: string | null
          cycle: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          fine_percent?: number | null
          fine_type?: string | null
          fine_value?: number | null
          gateway_correlation_ref?: string | null
          id?: string
          interest_percent?: number | null
          max_payments?: number | null
          next_due_date?: string | null
          pix_auto_authorization_id?: string | null
          pix_auto_copy_paste?: string | null
          pix_auto_qr_code?: string | null
          pix_auto_status?: string | null
          public_short_code?: string | null
          source_id?: string | null
          source_type?: string | null
          status?: string
          updated_at?: string
          value: number
        }
        Update: {
          archived_at?: string | null
          asaas_subscription_id?: string | null
          billing_type?: string
          category?: string | null
          checkout_expires_at?: string | null
          checkout_id?: string | null
          checkout_status?: string | null
          checkout_url?: string | null
          company_id?: string
          cost_center_id?: string | null
          created_at?: string
          created_by?: string | null
          credit_card_brand?: string | null
          credit_card_last4?: string | null
          credit_card_token_name?: string | null
          customer_id?: string | null
          cycle?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          fine_percent?: number | null
          fine_type?: string | null
          fine_value?: number | null
          gateway_correlation_ref?: string | null
          id?: string
          interest_percent?: number | null
          max_payments?: number | null
          next_due_date?: string | null
          pix_auto_authorization_id?: string | null
          pix_auto_copy_paste?: string | null
          pix_auto_qr_code?: string | null
          pix_auto_status?: string | null
          public_short_code?: string | null
          source_id?: string | null
          source_type?: string | null
          status?: string
          updated_at?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "tenant_subscriptions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_subscriptions_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_subscriptions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_tasks: {
        Row: {
          assigned_to: string | null
          company_id: string
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          status: string
          task_date: string
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          company_id: string
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          status?: string
          task_date: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          company_id?: string
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          status?: string
          task_date?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      terms_update_broadcasts: {
        Row: {
          broadcast_at: string
          version: string
        }
        Insert: {
          broadcast_at?: string
          version: string
        }
        Update: {
          broadcast_at?: string
          version?: string
        }
        Relationships: []
      }
      time_day_allowances: {
        Row: {
          company_id: string
          created_at: string
          created_by: string
          date: string
          employee_id: string
          id: string
          reason: string
          revoke_reason: string | null
          revoked_at: string | null
          revoked_by: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by: string
          date: string
          employee_id: string
          id?: string
          reason: string
          revoke_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string
          date?: string
          employee_id?: string
          id?: string
          reason?: string
          revoke_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "time_day_allowances_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_day_allowances_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      time_records: {
        Row: {
          address: string | null
          company_id: string
          created_at: string | null
          date: string
          device_info: Json | null
          edited_at: string | null
          edited_by: string | null
          employee_id: string | null
          face_match: boolean | null
          face_model_version: string | null
          face_score: number | null
          id: string
          invalidated_at: string | null
          invalidated_by: string | null
          invalidation_reason: string | null
          is_valid: boolean | null
          latitude: number | null
          longitude: number | null
          notes: string | null
          original_recorded_at: string | null
          photo_url: string | null
          recorded_at: string
          source: string | null
          type: string
          user_id: string | null
        }
        Insert: {
          address?: string | null
          company_id: string
          created_at?: string | null
          date: string
          device_info?: Json | null
          edited_at?: string | null
          edited_by?: string | null
          employee_id?: string | null
          face_match?: boolean | null
          face_model_version?: string | null
          face_score?: number | null
          id?: string
          invalidated_at?: string | null
          invalidated_by?: string | null
          invalidation_reason?: string | null
          is_valid?: boolean | null
          latitude?: number | null
          longitude?: number | null
          notes?: string | null
          original_recorded_at?: string | null
          photo_url?: string | null
          recorded_at?: string
          source?: string | null
          type: string
          user_id?: string | null
        }
        Update: {
          address?: string | null
          company_id?: string
          created_at?: string | null
          date?: string
          device_info?: Json | null
          edited_at?: string | null
          edited_by?: string | null
          employee_id?: string | null
          face_match?: boolean | null
          face_model_version?: string | null
          face_score?: number | null
          id?: string
          invalidated_at?: string | null
          invalidated_by?: string | null
          invalidation_reason?: string | null
          is_valid?: boolean | null
          latitude?: number | null
          longitude?: number | null
          notes?: string | null
          original_recorded_at?: string | null
          photo_url?: string | null
          recorded_at?: string
          source?: string | null
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "time_records_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_records_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      time_schedules: {
        Row: {
          break_minutes: number | null
          company_id: string
          employee_id: string | null
          expected_in: string
          expected_out: string
          id: string
          is_work_day: boolean | null
          user_id: string | null
          weekday: number
        }
        Insert: {
          break_minutes?: number | null
          company_id: string
          employee_id?: string | null
          expected_in: string
          expected_out: string
          id?: string
          is_work_day?: boolean | null
          user_id?: string | null
          weekday: number
        }
        Update: {
          break_minutes?: number | null
          company_id?: string
          employee_id?: string | null
          expected_in?: string
          expected_out?: string
          id?: string
          is_work_day?: boolean | null
          user_id?: string | null
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "time_schedules_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_schedules_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      time_settings: {
        Row: {
          allow_off_hours: boolean | null
          company_id: string
          created_at: string | null
          default_break_min: number | null
          default_in: string
          default_out: string
          id: string
          kiosk_require_face: boolean
          late_tolerance_min: number | null
          max_radius_meters: number | null
          overnight_until: string
          require_geolocation: boolean | null
          require_selfie: boolean | null
          updated_at: string | null
        }
        Insert: {
          allow_off_hours?: boolean | null
          company_id: string
          created_at?: string | null
          default_break_min?: number | null
          default_in?: string
          default_out?: string
          id?: string
          kiosk_require_face?: boolean
          late_tolerance_min?: number | null
          max_radius_meters?: number | null
          overnight_until?: string
          require_geolocation?: boolean | null
          require_selfie?: boolean | null
          updated_at?: string | null
        }
        Update: {
          allow_off_hours?: boolean | null
          company_id?: string
          created_at?: string | null
          default_break_min?: number | null
          default_in?: string
          default_out?: string
          id?: string
          kiosk_require_face?: boolean
          late_tolerance_min?: number | null
          max_radius_meters?: number | null
          overnight_until?: string
          require_geolocation?: boolean | null
          require_selfie?: boolean | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "time_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      time_sheets: {
        Row: {
          balance_min: number | null
          company_id: string
          created_at: string | null
          date: string
          employee_id: string | null
          expected_min: number | null
          first_clock_in: string | null
          id: string
          justification: string | null
          justified_by: string | null
          last_clock_out: string | null
          status: string | null
          total_break_min: number | null
          total_worked_min: number | null
          user_id: string | null
        }
        Insert: {
          balance_min?: number | null
          company_id: string
          created_at?: string | null
          date: string
          employee_id?: string | null
          expected_min?: number | null
          first_clock_in?: string | null
          id?: string
          justification?: string | null
          justified_by?: string | null
          last_clock_out?: string | null
          status?: string | null
          total_break_min?: number | null
          total_worked_min?: number | null
          user_id?: string | null
        }
        Update: {
          balance_min?: number | null
          company_id?: string
          created_at?: string | null
          date?: string
          employee_id?: string | null
          expected_min?: number | null
          first_clock_in?: string | null
          id?: string
          justification?: string | null
          justified_by?: string | null
          last_clock_out?: string | null
          status?: string | null
          total_break_min?: number | null
          total_worked_min?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "time_sheets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_sheets_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_events: {
        Row: {
          company_id: string
          created_at: string
          event_type: string
          id: string
          metadata: Json | null
          user_id: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          event_type: string
          id?: string
          metadata?: Json | null
          user_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "usage_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_notification_rules: {
        Row: {
          company_id: string
          created_at: string
          enabled: boolean
          event_type: string
          id: string
          in_app_enabled: boolean
          push_enabled: boolean
          recipient_policy: Json
          reminder_minutes: number | null
          schedule_time: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          enabled?: boolean
          event_type: string
          id?: string
          in_app_enabled?: boolean
          push_enabled?: boolean
          recipient_policy?: Json
          reminder_minutes?: number | null
          schedule_time?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          enabled?: boolean
          event_type?: string
          id?: string
          in_app_enabled?: boolean
          push_enabled?: boolean
          recipient_policy?: Json
          reminder_minutes?: number | null
          schedule_time?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_notification_rules_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_events: {
        Row: {
          action_url: string | null
          category: string
          company_id: string
          created_at: string
          dedupe_key: string
          event_type: string
          icon: string
          id: string
          last_error: string | null
          message: string | null
          occurred_at: string
          payload: Json
          priority: string
          recipient_user_ids: string[]
          routed_at: string | null
          source_id: string | null
          source_type: string
          title: string
        }
        Insert: {
          action_url?: string | null
          category?: string
          company_id: string
          created_at?: string
          dedupe_key: string
          event_type: string
          icon?: string
          id?: string
          last_error?: string | null
          message?: string | null
          occurred_at?: string
          payload?: Json
          priority?: string
          recipient_user_ids?: string[]
          routed_at?: string | null
          source_id?: string | null
          source_type: string
          title: string
        }
        Update: {
          action_url?: string | null
          category?: string
          company_id?: string
          created_at?: string
          dedupe_key?: string
          event_type?: string
          icon?: string
          id?: string
          last_error?: string | null
          message?: string | null
          occurred_at?: string
          payload?: Json
          priority?: string
          recipient_user_ids?: string[]
          routed_at?: string | null
          source_id?: string | null
          source_type?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_deliveries: {
        Row: {
          attempts: number
          channel: string
          claimed_at: string | null
          created_at: string
          id: string
          last_error: string | null
          next_attempt_at: string
          notification_id: string
          provider_status: number | null
          sent_at: string | null
          status: string
          subscription_id: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          channel?: string
          claimed_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          notification_id: string
          provider_status?: number | null
          sent_at?: string | null
          status?: string
          subscription_id: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          channel?: string
          claimed_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          notification_id?: string
          provider_status?: number | null
          sent_at?: string | null
          status?: string
          subscription_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "user_notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_deliveries_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "push_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          active: boolean
          auth: string
          company_id: string
          created_at: string
          device_label: string | null
          endpoint: string
          failure_count: number
          id: string
          last_failure_at: string | null
          last_seen_at: string
          last_success_at: string | null
          p256dh: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          active?: boolean
          auth: string
          company_id: string
          created_at?: string
          device_label?: string | null
          endpoint: string
          failure_count?: number
          id?: string
          last_failure_at?: string | null
          last_seen_at?: string
          last_success_at?: string | null
          p256dh: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          active?: boolean
          auth?: string
          company_id?: string
          created_at?: string
          device_label?: string | null
          endpoint?: string
          failure_count?: number
          id?: string
          last_failure_at?: string | null
          last_seen_at?: string
          last_success_at?: string | null
          p256dh?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notification_preferences: {
        Row: {
          company_id: string
          created_at: string
          event_type: string
          id: string
          in_app_enabled: boolean | null
          push_enabled: boolean | null
          quiet_end: string | null
          quiet_start: string | null
          timezone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          event_type: string
          id?: string
          in_app_enabled?: boolean | null
          push_enabled?: boolean | null
          quiet_end?: string | null
          quiet_start?: string | null
          timezone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          event_type?: string
          id?: string
          in_app_enabled?: boolean | null
          push_enabled?: boolean | null
          quiet_end?: string | null
          quiet_start?: string | null
          timezone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_notification_preferences_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notifications: {
        Row: {
          action_url: string | null
          category: string
          company_id: string | null
          created_at: string
          dedupe_key: string | null
          dismissed_at: string | null
          entity_id: string | null
          entity_type: string | null
          event_id: string | null
          expires_at: string | null
          icon: string | null
          id: string
          in_app_visible: boolean
          message: string | null
          metadata: Json
          priority: string
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          action_url?: string | null
          category?: string
          company_id?: string | null
          created_at?: string
          dedupe_key?: string | null
          dismissed_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          event_id?: string | null
          expires_at?: string | null
          icon?: string | null
          id?: string
          in_app_visible?: boolean
          message?: string | null
          metadata?: Json
          priority?: string
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          category?: string
          company_id?: string | null
          created_at?: string
          dedupe_key?: string | null
          dismissed_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          event_id?: string | null
          expires_at?: string | null
          icon?: string | null
          id?: string
          in_app_visible?: boolean
          message?: string | null
          metadata?: Json
          priority?: string
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_notifications_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_notifications_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "notification_events"
            referencedColumns: ["id"]
          },
        ]
      }
      user_permissions: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          permissions: Json
          preset_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          permissions?: Json
          preset_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          permissions?: Json
          preset_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_permissions_preset_id_fkey"
            columns: ["preset_id"]
            isOneToOne: false
            referencedRelation: "permission_presets"
            referencedColumns: ["id"]
          },
        ]
      }
      user_preferences: {
        Row: {
          finance_movements_include_card_purchases: boolean
          language: string
          schedule_entry_type_filter: string[]
          schedule_view_mode_desktop: string
          schedule_view_mode_mobile: string
          sidebar_pinned_open: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          finance_movements_include_card_purchases?: boolean
          language?: string
          schedule_entry_type_filter?: string[]
          schedule_view_mode_desktop?: string
          schedule_view_mode_mobile?: string
          sidebar_pinned_open?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          finance_movements_include_card_purchases?: boolean
          language?: string
          schedule_entry_type_filter?: string[]
          schedule_view_mode_desktop?: string
          schedule_view_mode_mobile?: string
          sidebar_pinned_open?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_connections: {
        Row: {
          company_id: string
          connected_at: string | null
          consecutive_failures: number
          created_at: string
          display_number: string | null
          id: string
          instance_name: string | null
          last_error: string | null
          last_seen_at: string | null
          meta_business_id: string | null
          meta_phone_number_id: string | null
          meta_quality_rating: string | null
          meta_waba_id: string | null
          next_send_at: string | null
          provider: string
          proxy_checked_at: string | null
          proxy_health_ok: boolean | null
          proxy_id: string | null
          risk_accepted_at: string | null
          risk_accepted_by: string | null
          risk_terms_version: string | null
          secret_name: string | null
          status: string
          updated_at: string
          warmup_started_at: string | null
          webhook_config_version: string | null
        }
        Insert: {
          company_id: string
          connected_at?: string | null
          consecutive_failures?: number
          created_at?: string
          display_number?: string | null
          id?: string
          instance_name?: string | null
          last_error?: string | null
          last_seen_at?: string | null
          meta_business_id?: string | null
          meta_phone_number_id?: string | null
          meta_quality_rating?: string | null
          meta_waba_id?: string | null
          next_send_at?: string | null
          provider: string
          proxy_checked_at?: string | null
          proxy_health_ok?: boolean | null
          proxy_id?: string | null
          risk_accepted_at?: string | null
          risk_accepted_by?: string | null
          risk_terms_version?: string | null
          secret_name?: string | null
          status?: string
          updated_at?: string
          warmup_started_at?: string | null
          webhook_config_version?: string | null
        }
        Update: {
          company_id?: string
          connected_at?: string | null
          consecutive_failures?: number
          created_at?: string
          display_number?: string | null
          id?: string
          instance_name?: string | null
          last_error?: string | null
          last_seen_at?: string | null
          meta_business_id?: string | null
          meta_phone_number_id?: string | null
          meta_quality_rating?: string | null
          meta_waba_id?: string | null
          next_send_at?: string | null
          provider?: string
          proxy_checked_at?: string | null
          proxy_health_ok?: boolean | null
          proxy_id?: string | null
          risk_accepted_at?: string | null
          risk_accepted_by?: string | null
          risk_terms_version?: string | null
          secret_name?: string | null
          status?: string
          updated_at?: string
          warmup_started_at?: string | null
          webhook_config_version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_connections_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_connections_proxy_id_fkey"
            columns: ["proxy_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_proxies"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_events: {
        Row: {
          company_id: string
          connection_id: string | null
          cost_estimate: number | null
          customer_contact_id: string | null
          delivered_at: string | null
          error: string | null
          id: string
          job_id: string | null
          os_id: string | null
          phone: string | null
          provider: string | null
          provider_message_id: string | null
          read_at: string | null
          recipient_kind: string
          recipient_route_id: string | null
          sent_at: string
          status: string
          template_id: string | null
          trigger: string | null
        }
        Insert: {
          company_id: string
          connection_id?: string | null
          cost_estimate?: number | null
          customer_contact_id?: string | null
          delivered_at?: string | null
          error?: string | null
          id?: string
          job_id?: string | null
          os_id?: string | null
          phone?: string | null
          provider?: string | null
          provider_message_id?: string | null
          read_at?: string | null
          recipient_kind?: string
          recipient_route_id?: string | null
          sent_at?: string
          status: string
          template_id?: string | null
          trigger?: string | null
        }
        Update: {
          company_id?: string
          connection_id?: string | null
          cost_estimate?: number | null
          customer_contact_id?: string | null
          delivered_at?: string | null
          error?: string | null
          id?: string
          job_id?: string | null
          os_id?: string | null
          phone?: string | null
          provider?: string | null
          provider_message_id?: string | null
          read_at?: string | null
          recipient_kind?: string
          recipient_route_id?: string | null
          sent_at?: string
          status?: string
          template_id?: string | null
          trigger?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_events_customer_contact_id_fkey"
            columns: ["customer_contact_id"]
            isOneToOne: false
            referencedRelation: "customer_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_events_recipient_route_id_fkey"
            columns: ["recipient_route_id"]
            isOneToOne: false
            referencedRelation: "customer_whatsapp_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_events_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_send_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_events_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "contract_activity_execution"
            referencedColumns: ["service_order_id"]
          },
          {
            foreignKeyName: "whatsapp_events_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_events_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_inbound_keys: {
        Row: {
          company_id: string
          connection_id: string | null
          id: string
          message_id: string
          phone: string
          read_at: string | null
          received_at: string
          remote_jid: string
        }
        Insert: {
          company_id: string
          connection_id?: string | null
          id?: string
          message_id: string
          phone: string
          read_at?: string | null
          received_at?: string
          remote_jid: string
        }
        Update: {
          company_id?: string
          connection_id?: string | null
          id?: string
          message_id?: string
          phone?: string
          read_at?: string | null
          received_at?: string
          remote_jid?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_inbound_keys_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_inbound_keys_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_number_checks: {
        Row: {
          checked_at: string
          company_id: string
          exists_on_whatsapp: boolean
          id: string
          phone: string
        }
        Insert: {
          checked_at?: string
          company_id: string
          exists_on_whatsapp: boolean
          id?: string
          phone: string
        }
        Update: {
          checked_at?: string
          company_id?: string
          exists_on_whatsapp?: boolean
          id?: string
          phone?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_number_checks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_opt_outs: {
        Row: {
          company_id: string
          id: string
          opted_out_at: string
          phone: string
        }
        Insert: {
          company_id: string
          id?: string
          opted_out_at?: string
          phone: string
        }
        Update: {
          company_id?: string
          id?: string
          opted_out_at?: string
          phone?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_opt_outs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_proxies: {
        Row: {
          assigned_connection_id: string | null
          created_at: string
          host: string
          id: string
          kind: string
          label: string
          last_check_at: string | null
          last_check_ok: boolean | null
          last_error: string | null
          monthly_cost: number | null
          notes: string | null
          port: number
          protocol: string
          region: string | null
          secret_name: string | null
          status: string
          updated_at: string
        }
        Insert: {
          assigned_connection_id?: string | null
          created_at?: string
          host: string
          id?: string
          kind?: string
          label: string
          last_check_at?: string | null
          last_check_ok?: boolean | null
          last_error?: string | null
          monthly_cost?: number | null
          notes?: string | null
          port: number
          protocol?: string
          region?: string | null
          secret_name?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_connection_id?: string | null
          created_at?: string
          host?: string
          id?: string
          kind?: string
          label?: string
          last_check_at?: string | null
          last_check_ok?: boolean | null
          last_error?: string | null
          monthly_cost?: number | null
          notes?: string | null
          port?: number
          protocol?: string
          region?: string | null
          secret_name?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_proxies_assigned_connection_id_fkey"
            columns: ["assigned_connection_id"]
            isOneToOne: true
            referencedRelation: "whatsapp_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_send_jobs: {
        Row: {
          attempts: number
          company_id: string
          connection_id: string
          created_at: string
          customer_id: string | null
          customer_contact_id: string | null
          dedupe_key: string
          defers: number
          dispatch_started_at: string | null
          event_key: string
          id: string
          last_error: string | null
          last_error_code: string | null
          locked_at: string | null
          next_attempt_at: string
          provider: string
          provider_message_id: string | null
          recipient_kind: string
          recipient_route_id: string | null
          schedule_snapshot_at: string | null
          schedule_snapshot_timing: string | null
          sent_at: string | null
          source_id: string
          source_type: string
          status: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          company_id: string
          connection_id: string
          created_at?: string
          customer_id?: string | null
          customer_contact_id?: string | null
          dedupe_key: string
          defers?: number
          dispatch_started_at?: string | null
          event_key: string
          id?: string
          last_error?: string | null
          last_error_code?: string | null
          locked_at?: string | null
          next_attempt_at?: string
          provider: string
          provider_message_id?: string | null
          recipient_kind?: string
          recipient_route_id?: string | null
          schedule_snapshot_at?: string | null
          schedule_snapshot_timing?: string | null
          sent_at?: string | null
          source_id: string
          source_type: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          company_id?: string
          connection_id?: string
          created_at?: string
          customer_id?: string | null
          customer_contact_id?: string | null
          dedupe_key?: string
          defers?: number
          dispatch_started_at?: string | null
          event_key?: string
          id?: string
          last_error?: string | null
          last_error_code?: string | null
          locked_at?: string | null
          next_attempt_at?: string
          provider?: string
          provider_message_id?: string | null
          recipient_kind?: string
          recipient_route_id?: string | null
          schedule_snapshot_at?: string | null
          schedule_snapshot_timing?: string | null
          sent_at?: string | null
          source_id?: string
          source_type?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_send_jobs_customer_contact_id_fkey"
            columns: ["customer_contact_id"]
            isOneToOne: false
            referencedRelation: "customer_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_send_jobs_recipient_route_id_fkey"
            columns: ["recipient_route_id"]
            isOneToOne: false
            referencedRelation: "customer_whatsapp_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_send_jobs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_send_jobs_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_send_jobs_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_template_bindings: {
        Row: {
          approval_status: string
          body: string
          category: string
          company_id: string
          connection_id: string
          created_at: string
          event_key: string
          external_template_id: string | null
          id: string
          language_code: string
          last_synced_at: string | null
          rejection_reason: string | null
          template_name: string
          updated_at: string
          variable_keys: Json
        }
        Insert: {
          approval_status?: string
          body: string
          category?: string
          company_id: string
          connection_id: string
          created_at?: string
          event_key: string
          external_template_id?: string | null
          id?: string
          language_code?: string
          last_synced_at?: string | null
          rejection_reason?: string | null
          template_name: string
          updated_at?: string
          variable_keys?: Json
        }
        Update: {
          approval_status?: string
          body?: string
          category?: string
          company_id?: string
          connection_id?: string
          created_at?: string
          event_key?: string
          external_template_id?: string | null
          id?: string
          language_code?: string
          last_synced_at?: string | null
          rejection_reason?: string | null
          template_name?: string
          updated_at?: string
          variable_keys?: Json
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_template_bindings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_template_bindings_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_templates: {
        Row: {
          active: boolean
          body: string
          context: string
          created_at: string
          id: string
          requires_eta: boolean
          trigger: string
        }
        Insert: {
          active?: boolean
          body: string
          context?: string
          created_at?: string
          id?: string
          requires_eta?: boolean
          trigger: string
        }
        Update: {
          active?: boolean
          body?: string
          context?: string
          created_at?: string
          id?: string
          requires_eta?: boolean
          trigger?: string
        }
        Relationships: []
      }
      whatsapp_tiers: {
        Row: {
          created_at: string
          monthly_limit: number | null
          name: string
          price: number
          tier: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          monthly_limit?: number | null
          name: string
          price: number
          tier: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          monthly_limit?: number | null
          name?: string
          price?: number
          tier?: number
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      admin_realized_asaas_movements: {
        Row: Database["public"]["Tables"]["ledger_asaas"]["Row"]
        Relationships: []
      }


      contract_activity_execution: {
        Row: {
          activity_id: string | null
          company_id: string | null
          component: string | null
          conformity_status: string | null
          contract_id: string | null
          contract_item_id: string | null
          contract_name: string | null
          description: string | null
          equipment_id: string | null
          equipment_name: string | null
          freq_code: string | null
          is_measurement: boolean | null
          measured_value: number | null
          order_number: number | null
          plan_activity_id: string | null
          responded_at: string | null
          responded_by: string | null
          responded_by_name: string | null
          scheduled_date: string | null
          section: string | null
          service_order_id: string | null
          sort_order: number | null
          unit: string | null
          visit_conformity: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_plan_activities_contract_item_id_fkey"
            columns: ["contract_item_id"]
            isOneToOne: false
            referencedRelation: "contract_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_activities_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_activities_plan_activity_id_fkey"
            columns: ["plan_activity_id"]
            isOneToOne: false
            referencedRelation: "contract_plan_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_health_status"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "service_orders_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_health_status: {
        Row: {
          company_id: string | null
          contract_id: string | null
          health_status: string | null
          overdue_count: number | null
        }
        Relationships: [
          {
            foreignKeyName: "contracts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_resources_with_rate: {
        Row: {
          category: string | null
          company_id: string | null
          created_at: string | null
          hourly_rate: number | null
          id: string | null
          is_active: boolean | null
          monthly_hours: number | null
          name: string | null
          notes: string | null
          photo_url: string | null
          total_monthly_cost: number | null
          updated_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cost_resources_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_count_divergences: {
        Row: {
          company_id: string | null
          count_id: string | null
          count_numero: number | null
          count_status: string | null
          counted_qty: number | null
          diff: number | null
          diff_value: number | null
          expected_qty: number | null
          inventory_id: string | null
          item_id: string | null
          material_name: string | null
          material_sku: string | null
          material_unit: string | null
          stock_id: string | null
          stock_name: string | null
          unit_cost: number | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_count_items_count_id_fkey"
            columns: ["count_id"]
            isOneToOne: false
            referencedRelation: "inventory_counts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_count_items_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_count_items_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_low_stock: {
        Row: {
          company_id: string | null
          cost_price: number | null
          deficit: number | null
          inventory_id: string | null
          material_name: string | null
          material_sku: string | null
          min_quantity: number | null
          quantity: number | null
          stock_id: string | null
          stock_name: string | null
          unit: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_stock_levels_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_stock_levels_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      salespeople_basic: {
        Row: {
          daily_goal_contacts: number | null
          daily_goal_meetings_scheduled: number | null
          email: string | null
          can_receive_sales: boolean | null
          id: string | null
          is_active: boolean | null
          name: string | null
          photo_url: string | null
          person_type: string | null
          referral_code: string | null
          role: string | null
          user_id: string | null
        }
        Insert: {
          daily_goal_contacts?: number | null
          daily_goal_meetings_scheduled?: number | null
          email?: string | null
          can_receive_sales?: boolean | null
          id?: string | null
          is_active?: boolean | null
          name?: string | null
          photo_url?: string | null
          person_type?: string | null
          referral_code?: string | null
          role?: string | null
          user_id?: string | null
        }
        Update: {
          daily_goal_contacts?: number | null
          daily_goal_meetings_scheduled?: number | null
          email?: string | null
          can_receive_sales?: boolean | null
          id?: string | null
          is_active?: boolean | null
          name?: string | null
          photo_url?: string | null
          person_type?: string | null
          referral_code?: string | null
          role?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      create_os_remote_signature_request: {
        Args: {
          p_equipment_id?: string
          p_question_id?: string
          p_service_order_id: string
          p_target: string
        }
        Returns: Json
      }
      get_os_remote_signature_request: {
        Args: { p_token: string }
        Returns: Json
      }
      get_os_remote_signatures: {
        Args: { p_service_order_id: string }
        Returns: Json
      }
      save_lead_capture_form_atomic: {
        Args: { p_form_id: string; p_form: Json; p_questions: Json; p_expected_updated_at?: string | null }
        Returns: Json
      }
      fiscal_goods_assessment: {
        Args: {
          p_environment?: number
          p_fiscal_config_id?: string
          p_month: string
        }
        Returns: Json
      }
      fiscal_goods_rtc_xml: { Args: { p_xml: string }; Returns: Json }
      generate_service_order_from_quote_prepared: {
        Args: { p_quote_id: string; p_execution?: Json; p_show_values?: boolean }
        Returns: Database["public"]["Tables"]["service_orders"]["Row"]
      }
      get_charge_payment_receipt: {
        Args: { p_charge_id: string }
        Returns: Json
      }
      get_customer_portal_payments: {
        Args: { p_token: string; p_session_token?: string }
        Returns: Json
      }
      get_customer_portal_payment_receipt: {
        Args: { p_token: string; p_session_token: string; p_kind: string; p_id: string }
        Returns: Json
      }
      get_financial_payment_receipt: {
        Args: { p_transaction_id: string }
        Returns: Json
      }
      generate_service_order_from_quote_with_values: {
        Args: { p_quote_id: string; p_equipment_services?: Json; p_show_values?: boolean }
        Returns: Database["public"]["Tables"]["service_orders"]["Row"]
      }
      get_os_commercial_document: {
        Args: { p_os_id: string; p_public?: boolean }
        Returns: Json
      }
      os_commercial_is_billed: { Args: { p_os_id: string }; Returns: boolean }
      get_os_manual_receivables: { Args: { p_os_id: string }; Returns: Json }
      complement_os_manual_billing: {
        Args: { p_os_id: string; p_request_id: string; p_expected_total: number; p_expected_billed: number; p_due_date: string; p_category: string }
        Returns: Json
      }
      approve_quote_financial_atomic: {
        Args: { p_quote_id: string; p_request_id: string; p_mode: string; p_rows: Json; p_fee?: number; p_fee_category?: string | null }
        Returns: Json
      }
      reserve_commercial_charge: {
        Args: { p_company_id: string; p_source_type: string; p_source_id: string; p_request_id: string }
        Returns: boolean
      }
      release_commercial_charge: { Args: { p_company_id: string; p_request_id: string }; Returns: undefined }
      validate_os_charge_origin: { Args: { p_company_id: string; p_os_id: string }; Returns: boolean }
      get_os_field_budget: {
        Args: { p_os_id: string }
        Returns: Json
      }
      save_os_field_budget: {
        Args: { p_os_id: string; p_revision: number; p_request_id: string; p_items: Json; p_show_values: boolean }
        Returns: Json
      }
      bill_os_receive_payment: {
        Args: { p_os_id: string; p_request_id: string; p_transaction_id?: string; p_total?: number; p_received?: number; p_expected_received?: number; p_account_id?: string; p_method?: string; p_paid_date?: string; p_due_date?: string; p_category?: string; p_fee?: number; p_fee_category?: string; p_notes?: string; p_from_finance?: boolean }
        Returns: Json
      }

      create_registration_core_offer_v1: {
        Args: { p_business_core: string; p_configuration?: Json }
        Returns: Json
      }
      get_public_registration_core_offer_v1: {
        Args: { p_token: string }
        Returns: Json
      }
      stock_can_manage_access_v1: {
        Args: { p_company_id: string }
        Returns: boolean
      }
      pdv_can_manage_stock_v3: {
        Args: {
          p_company_id: string
        }
        Returns: boolean
      }
      pdv_set_store_stock_v1: {
        Args: {
          p_stock_id: string
          p_expected_revision: number
        }
        Returns: Json
      }
      pdv_create_store_stock_v1: {
        Args: {
          p_name: string
          p_expected_revision: number
        }
        Returns: Json
      }
      pdv_save_cash_terminal_v3: {
        Args: {
          p_terminal_id: string
          p_name: string
          p_stock_id: string
          p_is_active: boolean
          p_sort_order: number
          p_stock_binding_mode: string
        }
        Returns: Json
      }
      pdv_save_cash_terminal_base_016_v2: {
        Args: {
          p_terminal_id: string
          p_name: string
          p_stock_id: string
          p_is_active: boolean
          p_sort_order: number
        }
        Returns: Json
      }
      pdv_store_stock_projection_internal_v1: {
        Args: {
          p_company_id: string
        }
        Returns: Json
      }
      pdv_lock_stock_settings_internal_v1: {
        Args: {
          p_company_id: string
        }
        Returns: undefined
      }
      pdv_assert_terminal_stock_idle_internal_v1: {
        Args: {
          p_company_id: string
          p_terminal_id: string
        }
        Returns: undefined
      }
      pdv_assert_store_stock_manager_internal_v1: {
        Args: {
          p_actor_id: string
        }
        Returns: undefined
      }
      admin_categorize_ledger: { Args: { p_ledger_id: string; p_category: string }; Returns: undefined }
      set_catalog_model_favorite: {
        Args: { p_company_id: string; p_model_id: string; p_is_favorite: boolean; p_expected_revision: number; p_operation_id: string }
        Returns: { applied: boolean; model_id: string; is_favorite: boolean; revision: number; last_operation_id: string | null; updated_at: string | null }[]
      }
      admin_create_financial_movement: {
        Args: { p_request_id: string; p_type: string; p_category: string; p_amount: number; p_date: string; p_description?: string | null; p_awaiting_asaas?: boolean }
        Returns: string
      }
      admin_cash_flow_report: { Args: { p_start: string; p_end: string }; Returns: Json }
      admin_ledger_summary: { Args: Record<PropertyKey, never>; Returns: Json }


      set_customer_email_route: {
        Args: {
          p_customer_id: string
          p_enabled: boolean
          p_recipients?: Json
        }
        Returns: string
      }
      set_customer_whatsapp_route: {
        Args: {
          p_category: string
          p_contact_ids: string[]
          p_customer_id: string
          p_enabled: boolean
          p_include_primary: boolean
        }
        Returns: string
      }
      _affiliates_resolve_slug: {
        Args: { p_id: string; p_name: string; p_self_id?: string }
        Returns: string
      }
      _affiliates_slugify: { Args: { p_name: string }; Returns: string }
      _assert_dre_company_access: {
        Args: { p_company_id: string }
        Returns: undefined
      }
      _assert_dre_manage_permission: { Args: never; Returns: undefined }
      _assert_super_admin: { Args: never; Returns: undefined }
      _cs_checkup_responsavel: { Args: never; Returns: string }
      _domiflix_assert_admin: { Args: never; Returns: undefined }
      _dre_layout_as_json: { Args: { p_layout_id: string }; Returns: Json }
      _dre_layout_validation: { Args: { p_layout_id: string }; Returns: Json }
      _financial_import_assert_write: {
        Args: { p_company_id: string }
        Returns: undefined
      }
      _financial_import_company: { Args: never; Returns: string }
      _financial_import_norm: { Args: { p_text: string }; Returns: string }
      _financial_import_payment_method: {
        Args: { p_text: string }
        Returns: string
      }
      _financial_import_resolve: {
        Args: { p_company_id: string; p_rows: Json }
        Returns: Database["public"]["CompositeTypes"]["financial_import_resolved_row"][]
        SetofOptions: {
          from: "*"
          to: "financial_import_resolved_row"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      _financial_import_uuid: { Args: { p_text: string }; Returns: string }
      _public_os_last_technician_location: {
        Args: { p_os_id: string }
        Returns: Json
      }
      _recalculate_employee_movement_balances: {
        Args: { p_employee_id: string }
        Returns: undefined
      }
      _reconcile_assert_company: {
        Args: { p_company_id: string }
        Returns: undefined
      }
      _reconcile_assert_kind: {
        Args: { p_entry_id: string; p_expected: string }
        Returns: undefined
      }
      _reconcile_assert_write: {
        Args: { p_company_id: string }
        Returns: undefined
      }
      _reconcile_card_bill_candidates: {
        Args: { p_entry_id: string }
        Returns: {
          account_id: string
          account_name: string
          amount_paid: number
          bill_total: number
          closing_date: string
          due_date: string
          id: string
          is_closed: boolean
          reference_month: string
          remaining: number
          status: string
        }[]
      }
      _reconcile_card_payment_candidates: {
        Args: {
          p_date_window_days?: number
          p_entry_id: string
          p_include_matched?: boolean
          p_tolerance?: number
        }
        Returns: {
          account_id: string | null
          accrual_amount: number | null
          amount: number
          amount_received: number
          asaas_payment_id: string | null
          bill_id: string | null
          billing_reminder_resolved_at: string | null
          billing_reminder_resolved_by: string | null
          cancelled_at: string | null
          cancelled_reason: string | null
          card_installments: number | null
          category: string | null
          company_id: string
          contract_id: string | null
          cost_center_id: string | null
          created_at: string
          created_by: string | null
          credit_card_bill_date: string | null
          customer_id: string | null
          description: string
          due_date: string | null
          employee_id: string | null
          id: string
          installment_group_id: string | null
          installment_number: number | null
          installment_total: number | null
          is_paid: boolean | null
          notes: string | null
          origin: string
          paid_date: string | null
          parent_transaction_id: string | null
          payment_group_id: string | null
          payment_method: string | null
          payroll_kind: string | null
          payroll_period: string | null
          receipt_url: string | null
          service_order_id: string | null
          supplier_id: string | null
          tenant_charge_id: string | null
          transaction_date: string
          transaction_type: Database["public"]["Enums"]["transaction_type"]
          transfer_pair_id: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "financial_transactions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      _reconcile_card_purchase_candidates: {
        Args: {
          p_date_window_days?: number
          p_entry_id: string
          p_include_matched?: boolean
          p_query?: string
          p_tolerance?: number
        }
        Returns: {
          account_id: string | null
          accrual_amount: number | null
          amount: number
          amount_received: number
          asaas_payment_id: string | null
          bill_id: string | null
          billing_reminder_resolved_at: string | null
          billing_reminder_resolved_by: string | null
          cancelled_at: string | null
          cancelled_reason: string | null
          card_installments: number | null
          category: string | null
          company_id: string
          contract_id: string | null
          cost_center_id: string | null
          created_at: string
          created_by: string | null
          credit_card_bill_date: string | null
          customer_id: string | null
          description: string
          due_date: string | null
          employee_id: string | null
          id: string
          installment_group_id: string | null
          installment_number: number | null
          installment_total: number | null
          is_paid: boolean | null
          notes: string | null
          origin: string
          paid_date: string | null
          parent_transaction_id: string | null
          payment_group_id: string | null
          payment_method: string | null
          payroll_kind: string | null
          payroll_period: string | null
          receipt_url: string | null
          service_order_id: string | null
          supplier_id: string | null
          tenant_charge_id: string | null
          transaction_date: string
          transaction_type: Database["public"]["Enums"]["transaction_type"]
          transfer_pair_id: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "financial_transactions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      _reconcile_lock_entry: {
        Args: { p_entry_id: string; p_require_pending?: boolean }
        Returns: {
          account_id: string
          amount: number
          company_id: string
          created_at: string
          dedup_key: string
          effective_amount: number | null
          fitid: string | null
          id: string
          import_id: string
          memo: string | null
          name: string | null
          posted_at: string
          sign_flipped: boolean
          sign_flipped_at: string | null
          sign_flipped_by: string | null
          sign_suspect: boolean
          status: string
          trn_type: string | null
        }
        SetofOptions: {
          from: "*"
          to: "bank_statement_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _reconcile_match_candidates: {
        Args: {
          p_date_window_days?: number
          p_entry_id: string
          p_include_matched?: boolean
          p_query?: string
          p_tolerance?: number
        }
        Returns: {
          account_id: string | null
          accrual_amount: number | null
          amount: number
          amount_received: number
          asaas_payment_id: string | null
          bill_id: string | null
          billing_reminder_resolved_at: string | null
          billing_reminder_resolved_by: string | null
          cancelled_at: string | null
          cancelled_reason: string | null
          card_installments: number | null
          category: string | null
          company_id: string
          contract_id: string | null
          cost_center_id: string | null
          created_at: string
          created_by: string | null
          credit_card_bill_date: string | null
          customer_id: string | null
          description: string
          due_date: string | null
          employee_id: string | null
          id: string
          installment_group_id: string | null
          installment_number: number | null
          installment_total: number | null
          is_paid: boolean | null
          notes: string | null
          origin: string
          paid_date: string | null
          parent_transaction_id: string | null
          payment_group_id: string | null
          payment_method: string | null
          payroll_kind: string | null
          payroll_period: string | null
          receipt_url: string | null
          service_order_id: string | null
          supplier_id: string | null
          tenant_charge_id: string | null
          transaction_date: string
          transaction_type: Database["public"]["Enums"]["transaction_type"]
          transfer_pair_id: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "financial_transactions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      _reconcile_recalc_opening: {
        Args: { p_import_id: string }
        Returns: number
      }
      _reconcile_settle_candidates: {
        Args: { p_entry_id: string; p_query?: string; p_tolerance?: number }
        Returns: {
          account_id: string | null
          accrual_amount: number | null
          amount: number
          amount_received: number
          asaas_payment_id: string | null
          bill_id: string | null
          billing_reminder_resolved_at: string | null
          billing_reminder_resolved_by: string | null
          cancelled_at: string | null
          cancelled_reason: string | null
          card_installments: number | null
          category: string | null
          company_id: string
          contract_id: string | null
          cost_center_id: string | null
          created_at: string
          created_by: string | null
          credit_card_bill_date: string | null
          customer_id: string | null
          description: string
          due_date: string | null
          employee_id: string | null
          id: string
          installment_group_id: string | null
          installment_number: number | null
          installment_total: number | null
          is_paid: boolean | null
          notes: string | null
          origin: string
          paid_date: string | null
          parent_transaction_id: string | null
          payment_group_id: string | null
          payment_method: string | null
          payroll_kind: string | null
          payroll_period: string | null
          receipt_url: string | null
          service_order_id: string | null
          supplier_id: string | null
          tenant_charge_id: string | null
          transaction_date: string
          transaction_type: Database["public"]["Enums"]["transaction_type"]
          transfer_pair_id: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "financial_transactions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      _reconcile_tx_json: {
        Args: {
          p_effective: number
          p_t: Database["public"]["Tables"]["financial_transactions"]["Row"]
        }
        Returns: Json
      }
      _register_time_punch_core: {
        Args: {
          p_address: string
          p_company_id: string
          p_device_info: Json
          p_employee_id: string
          p_face_match: boolean
          p_face_model_version: string
          p_face_score: number
          p_force_date: string
          p_latitude: number
          p_longitude: number
          p_notes: string
          p_photo_url: string
          p_recorded_at: string
          p_source: string
          p_type: string
          p_user_id: string
        }
        Returns: Json
      }
      _trial_followup_responsavel: { Args: never; Returns: string }
      accept_terms_of_service: {
        Args: { p_version?: string }
        Returns: undefined
      }
      acknowledge_domiflix_intro: {
        Args: { p_episode_id: string }
        Returns: string
      }
      add_group_to_stock: {
        Args: { p_group_id: string; p_stock_id: string }
        Returns: undefined
      }
      admin_apply_company_update: {
        Args: { p_company_id: string; p_modules: string[]; p_patch: Json }
        Returns: undefined
      }
      consume_company_subscription_promotions: {
        Args: { p_company_id: string; p_payment_key: string }
        Returns: Json
      }
      enqueue_company_subscription_price_sync: {
        Args: { p_company_id: string }
        Returns: number
      }
      enqueue_schedule_daily_digests: {
        Args: { _now?: string }
        Returns: number
      }
      get_company_effective_subscription_value: {
        Args: { p_company_id: string }
        Returns: number
      }
      refresh_company_subscription_promotion_price: {
        Args: { p_company_id: string }
        Returns: number
      }
      admin_delete_company: {
        Args: { p_company_id: string }
        Returns: undefined
      }
      affiliate_commission_base: {
        Args: { p_company_id: string; p_paid: number }
        Returns: number
      }
      allowed_punch_actions: {
        Args: { p_company_id: string; p_date: string; p_employee_id: string }
        Returns: string[]
      }
      api_key_manager_consume_rate_limit: {
        Args: {
          p_ip_hash: string
          p_limit: number
          p_route: string
          p_user_id: string
          p_window_seconds: number
        }
        Returns: Json
      }
      apply_financial_import: {
        Args: { p_file_hash: string; p_file_name: string; p_rows: Json }
        Returns: Json
      }
      apply_subscription_upgrade_payment: {
        Args: {
          p_asaas_payment_id: string
          p_billing_type?: string
          p_paid_amount: number
          p_request_id: string
        }
        Returns: Json
      }
      apply_tenant_charge_installment_payment: {
        Args: {
          p_asaas_installment_id: string
          p_asaas_payment_id: string
          p_installment_number?: number
          p_net_value?: number
          p_paid_at?: string
          p_value: number
        }
        Returns: Json
      }
      apply_tenant_charge_payment: {
        Args: { p_asaas_payment_id: string; p_net?: number; p_paid_at?: string }
        Returns: Json
      }
      archive_customer_stock_item: {
        Args: { p_inventory_id: string }
        Returns: undefined
      }
      archive_dre_layout_profile: {
        Args: { p_profile_id: string }
        Returns: Json
      }
      archive_employee: { Args: { p_employee_id: string }; Returns: boolean }
      archive_tenant_subscription: {
        Args: { p_company_id: string; p_subscription_id: string }
        Returns: Json
      }
      asaas_reconciliation_alert: { Args: never; Returns: number }
      asaas_reconciliation_check: {
        Args: never
        Returns: {
          description: string
          detail: string
          issue_type: string
          ref: string
        }[]
      }
      assign_next_lead_salesperson: { Args: never; Returns: string }
      auth_user_exists_by_email: { Args: { p_email: string }; Returns: boolean }
      auth_user_id_by_email: { Args: { p_email: string }; Returns: string }
      bank_entry_content_key: {
        Args: {
          p_amount: number
          p_memo: string
          p_name: string
          p_posted_at: string
        }
        Returns: string
      }
      brt_today: { Args: never; Returns: string }
      buscar_guia: {
        Args: {
          p_consulta: string
          p_limite?: number
          p_secao?: string
          p_tipos?: string[]
        }
        Returns: {
          capitulo: string
          id: string
          prints: string[]
          rotas: string[]
          score: number
          secao: string
          secao_titulo: string
          texto: string
          tipo: string
          titulo: string
        }[]
      }
      can_access_lead: {
        Args: { _lead_id: string; _user_id: string }
        Returns: boolean
      }
      can_access_pipeline: {
        Args: { _pipeline_id: string; _user_id: string }
        Returns: boolean
      }
      can_access_service_order: {
        Args: { _service_order_id: string; _user_id: string }
        Returns: boolean
      }
      can_access_stock: {
        Args: { _stock_id: string; _user_id: string }
        Returns: boolean
      }
      can_bootstrap_admin: { Args: never; Returns: boolean }
      can_delete_finance: { Args: { _user_id: string }; Returns: boolean }
      can_edit_os: { Args: { _user_id: string }; Returns: boolean }
      can_manage_affiliates: { Args: never; Returns: boolean }
      can_manage_bank_accounts: { Args: { _user_id: string }; Returns: boolean }
      can_manage_billing_reminder: {
        Args: { p_transaction_id: string; p_user_id: string }
        Returns: boolean
      }
      can_manage_contracts: { Args: { _user_id: string }; Returns: boolean }
      can_manage_employee_face_biometrics: {
        Args: { p_company_id: string }
        Returns: boolean
      }
      can_manage_system: { Args: { _user_id: string }; Returns: boolean }
      can_manage_users: { Args: { _user_id: string }; Returns: boolean }
      can_manage_employees: { Args: { _user_id: string }; Returns: boolean }
      can_manage_timeclock: { Args: { _user_id: string }; Returns: boolean }
      can_use_bank_accounts: { Args: { _user_id: string }; Returns: boolean }
      cash_flow_opening_balances: {
        Args: { p_today: string }
        Returns: {
          account_id: string
          balance: number
        }[]
      }
      claim_subscription_pix_automatic_checkout: {
        Args: {
          p_amount: number
          p_billing_cycle: string
          p_change_request_id?: string | null
          p_company_id: string
          p_due_date: string
          p_purpose?: string
        }
        Returns: Json
      }
      claim_notification_deliveries: {
        Args: { p_limit?: number; p_orphan_minutes?: number }
        Returns: {
          action_url: string | null
          attempts: number
          auth: string
          category: string
          delivery_id: string
          endpoint: string
          message: string | null
          notification_id: string
          notification_type: string
          p256dh: string
          priority: string
          subscription_id: string
          title: string
        }[]
      }
      check_email_available: { Args: { _email: string }; Returns: boolean }
      email_resolve_recipients: {
        Args: {
          p_company_id: string
          p_customer_id: string
          p_event_type: string
        }
        Returns: {
          customer_contact_id: string | null
          recipient_email: string
          recipient_kind: string
          recipient_name: string
          recipient_route_id: string | null
        }[]
      }
      claim_customer_email_deliveries: {
        Args: { p_limit?: number; p_orphan_minutes?: number }
        Returns: {
          attempts: number
          billing_type: string | null
          boleto_url: string | null
          charge_description: string | null
          charge_value: number
          company_address: string | null
          company_address_number: string | null
          company_city: string | null
          company_complement: string | null
          company_document: string | null
          company_email: string | null
          company_header_name: string | null
          company_logo_url: string | null
          company_name: string
          company_neighborhood: string | null
          company_phone: string | null
          company_primary_color: string | null
          company_state: string | null
          company_zip_code: string | null
          content_overrides: Json
          customer_name: string | null
          delivery_id: string
          due_date: string | null
          event_type: string
          invoice_url: string | null
          payment_date: string | null
          pix_copy_paste: string | null
          public_short_code: string | null
          recipient_email: string
          reply_to_email: string | null
          sender_name: string | null
          template_style: string
          white_label_enabled: boolean
        }[]
      }
      claim_subscription_payment_nfse: {
        Args: {
          p_company_id: string
          p_payment_id: string
          p_stale_before: string
        }
        Returns: boolean
      }
      cleanup_tenant_charge_mirror_on_delete: {
        Args: { p_asaas_payment_id: string; p_company_id: string }
        Returns: Json
      }
      complete_notification_delivery: {
        Args: {
          p_delivery_id: string
          p_error?: string
          p_provider_status?: number
          p_retry_after_seconds?: number
          p_success: boolean
        }
        Returns: boolean
      }
      close_due_credit_card_bills: { Args: never; Returns: number }
      close_portal_call_without_os: {
        Args: { p_call_id: string }
        Returns: Json
      }
      commit_os_material_consumption: {
        Args: { p_lines: Json; p_service_order_id: string }
        Returns: Json
      }
      company_has_module: {
        Args: { p_company_id: string; p_module_code: string }
        Returns: boolean
      }
      company_plan_allows_product_area: {
        Args: { p_area: string; p_company_id: string }
        Returns: boolean
      }
      company_today: { Args: { p_company_id: string }; Returns: string }
      complete_customer_email_delivery: {
        Args: {
          p_delivery_id: string
          p_error_code?: string | null
          p_provider_message_id?: string | null
          p_provider_status?: number | null
          p_retry_after_seconds?: number
          p_retryable?: boolean
          p_success: boolean
        }
        Returns: boolean
      }
      complete_employee_face_enrollment: {
        Args: {
          p_model_version: string
          p_templates: Json
          p_token_hash: string
        }
        Returns: number
      }
      compute_credit_card_bill_date: {
        Args: { p_account_id: string; p_transaction_date: string }
        Returns: string
      }
      compute_next_expiration: {
        Args: { p_current: string; p_cycle: string }
        Returns: string
      }
      compute_payroll_periods: {
        Args: { p_employee_id: string; p_from: string; p_to: string }
        Returns: {
          amount_factor: number
          due_date: string
          period: string
        }[]
      }
      consume_employee_face_match_proof: {
        Args: {
          p_company_id: string
          p_employee_id: string
          p_expected_type: string
          p_proof_hash: string
        }
        Returns: Json
      }
      contract_portal_login: {
        Args: { p_password: string; p_token: string }
        Returns: Json
      }
      contract_portal_session_is_valid: {
        Args: { p_session_token: string; p_token: string }
        Returns: boolean
      }
      convert_portal_call_to_service_order: {
        Args: { p_call_id: string }
        Returns: Json
      }
      create_bank_statement_import: {
        Args: {
          p_account_id: string
          p_acct_id: string
          p_bank_id: string
          p_entries: Json
          p_file_hash: string
          p_file_name: string
          p_ledger_balance: number
          p_ledger_balance_date: string
          p_period_end: string
          p_period_start: string
        }
        Returns: Json
      }
      create_contract_portal_ticket: {
        Args: {
          p_description: string
          p_session_token?: string
          p_token: string
        }
        Returns: Json
      }
      create_customer_portal_ticket: {
        Args: {
          p_description: string
          p_equipment_id?: string
          p_session_token: string
          p_token: string
        }
        Returns: Json
      }
      create_customer_stock_item: {
        Args: {
          p_client_request_id: string
          p_cost_price: number
          p_customer_id: string
          p_initial_quantity: number
          p_min_quantity: number
          p_name: string
          p_notes: string
          p_sku: string
          p_unit: string
        }
        Returns: string
      }
      create_dre_layout_draft: {
        Args: { p_company_id: string; p_name?: string; p_profile_id?: string }
        Returns: string
      }
      create_dre_layout_node: {
        Args: {
          p_calculation_kind?: string
          p_entry_kind?: string
          p_label: string
          p_layout_id: string
          p_node_type: string
        }
        Returns: string
      }
      create_employee_face_enrollment_link: {
        Args: { p_employee_id: string }
        Returns: Json
      }
      create_employee_vale: {
        Args: {
          p_account_id: string
          p_amount: number
          p_cost_center_id?: string
          p_description?: string
          p_employee_id: string
          p_idempotency_key: string
          p_transaction_date: string
        }
        Returns: {
          created: boolean
          employee_movement_id: string
          financial_transaction_id: string
        }[]
      }
      create_reserved_quote: {
        Args: {
          p_company_id: string
          p_items: Json
          p_quote: Json
          p_reservation_id: string
          p_user_id: string
        }
        Returns: Json
      }
      create_reserved_quote_from_lead: {
        Args: {
          p_company_id: string
          p_items: Json
          p_lead_id: string
          p_quote: Json
          p_reservation_id: string
          p_user_id: string
        }
        Returns: Json
      }
      create_tenant_charge_receivable: {
        Args: {
          p_account_id?: string
          p_amount: number
          p_category?: string
          p_company_id: string
          p_cost_center_id?: string
          p_customer_id: string
          p_description: string
          p_due_date: string
          p_service_order_id?: string
          p_tenant_charge_id: string
        }
        Returns: string
      }
      credit_card_bill_date_for: {
        Args: { p_closing_day: number; p_transaction_date: string }
        Returns: string
      }
      credit_ltv_once_for_payment: {
        Args: {
          p_amount: number
          p_asaas_payment_id: string
          p_company_id: string
        }
        Returns: boolean
      }
      crm_assert_stage_ready: {
        Args: { p_lead_id: string }
        Returns: undefined
      }
      crm_automation_actions_valid: {
        Args: { p_actions: Json }
        Returns: boolean
      }
      crm_automation_due_date: { Args: { p_config: Json }; Returns: string }
      crm_create_automation_task: {
        Args: {
          p_config: Json
          p_fallback_title: string
          p_lead: Database["public"]["Tables"]["leads"]["Row"]
          p_rule_id: string
        }
        Returns: string
      }
      crm_expand_automation_text: {
        Args: { p_customer: string; p_text: string; p_title: string }
        Returns: string
      }
      crm_pipeline_company_id: {
        Args: { _pipeline_id: string }
        Returns: string
      }
      crm_run_automation_event: {
        Args: {
          p_completion_name?: string
          p_depth?: number
          p_event_key: string
          p_lead_id: string
          p_trigger_type: string
        }
        Returns: number
      }
      crm_stage_missing_requirements: {
        Args: { p_lead_id: string; p_stage_id?: string }
        Returns: string[]
      }
      crm_stage_requirements_valid: {
        Args: { p_requirements: Json }
        Returns: boolean
      }
      cs_criar_checkup_quinzenal: {
        Args: { p_dia?: string; p_dry_run?: boolean }
        Returns: Json
      }
      cs_criar_followups_trial_diarios: {
        Args: {
          p_company_id?: string
          p_dry_run?: boolean
          p_min_due_date?: string
        }
        Returns: Json
      }
      cs_domiflix_usuarios: {
        Args: { p_company_id: string }
        Returns: {
          aulas_concluidas: number
          aulas_iniciadas: number
          aulas_total: number
          email: string
          estado_lembrete: string
          nome: string
          percentual_concluido: number
          ultima_atividade: string
          ultima_aula: string
          user_id: string
        }[]
      }
      current_affiliate_id: { Args: never; Returns: string }
      current_salesperson_id: { Args: never; Returns: string }
      customer_portal_login: {
        Args: { p_password: string; p_token: string }
        Returns: Json
      }
      customer_portal_session_is_valid: {
        Args: { p_portal_id: string; p_session_token: string }
        Returns: boolean
      }
      count_unread_user_notifications: {
        Args: { _company_id: string }
        Returns: number
      }
      delete_company_payment_with_rollback: {
        Args: { p_payment_id: string }
        Returns: undefined
      }
      delete_contract_cascade: {
        Args: { p_contract_id: string; p_today?: string }
        Returns: Json
      }
      delete_employee_face_templates: {
        Args: { p_employee_id: string }
        Returns: number
      }
      delete_employee_vale: {
        Args: { p_movement_id: string }
        Returns: boolean
      }
      delete_service_order_cascade: {
        Args: { p_service_order_id: string }
        Returns: Json
      }
      delete_team_cascade: {
        Args: { p_team_id: string }
        Returns: Json
      }
      delete_tenant_charge_local: {
        Args: { p_charge_id: string; p_company_id: string }
        Returns: Json
      }
      dfe_enfileirar_manifestacao: {
        Args: {
          p_company_id: string
          p_inbound_nfe_id: string
          p_justificativa: string
          p_tipo: string
          p_user_id: string
        }
        Returns: string
      }
      dfe_manifestacao_claim: {
        Args: { p_limite?: number; p_orfao_minutos?: number }
        Returns: {
          chave: string
          company_id: string
          id: string
          inbound_nfe_id: string
          justificativa: string
          tentativas: number
          tipo: string
        }[]
      }
      dfe_manifestacao_concluir: {
        Args: {
          p_cstat: string
          p_job_id: string
          p_protocolo?: string
          p_registrada_em?: string
        }
        Returns: undefined
      }
      dfe_manifestacao_falhar: {
        Args: {
          p_erro: string
          p_espera_minutos?: number
          p_job_id: string
          p_permanente?: boolean
        }
        Returns: undefined
      }
      dfe_sync_claim: {
        Args: {
          p_company_id: string
          p_espera_minutos?: number
          p_tipo: string
        }
        Returns: {
          ciclos_sem_documento: number
          claimed: boolean
          max_nsu: string
          proxima_consulta_em: string
          ultimo_nsu: string
        }[]
      }
      dfe_sync_concluir: {
        Args: {
          p_ciclos_ate_ocioso?: number
          p_company_id: string
          p_cstat: string
          p_documentos: number
          p_espera_minutos?: number
          p_espera_ociosa_minutos?: number
          p_max_nsu: string
          p_tipo: string
          p_ult_nsu: string
        }
        Returns: undefined
      }
      dfe_sync_falhar: {
        Args: {
          p_company_id: string
          p_cstat: string
          p_erro: string
          p_espera_minutos?: number
          p_max_nsu?: string
          p_tipo: string
        }
        Returns: undefined
      }
      dfe_upsert_inbound_nfe: {
        Args: { p_company_id: string; p_documentos: Json }
        Returns: {
          novas: number
          total: number
        }[]
      }
      dfe_upsert_inbound_nfse: {
        Args: { p_company_id: string; p_documentos: Json; p_eventos?: Json }
        Returns: {
          eventos_aplicados: number
          eventos_ignorados: number
          novas: number
          total: number
        }[]
      }
      dismiss_domiflix_learning_reminder: { Args: never; Returns: string }
      dismiss_user_notification: {
        Args: { _notification_id: string }
        Returns: boolean
      }
      domiflix_user_can_access_learning_title: {
        Args: { p_title_id: string; p_user_id: string }
        Returns: boolean
      }
      duplicate_form_template: {
        Args: {
          p_base_name: string
          p_copy_count?: number
          p_source_id: string
        }
        Returns: {
          id: string
          name: string
        }[]
      }
      duplicate_lead_capture_form: {
        Args: {
          p_base_name: string
          p_copy_count?: number
          p_source_id: string
        }
        Returns: {
          id: string
          title: string
        }[]
      }
      edit_service_order_scope: {
        Args: { _items: Json; _service_order_id: string }
        Returns: Json
      }
      ensure_contract_subscription_receivable: {
        Args: { p_company_id: string; p_tenant_charge_id: string }
        Returns: Json
      }
      ensure_default_admin_crm_pipeline: { Args: never; Returns: string }
      ensure_default_crm_pipeline: {
        Args: { _company_id: string }
        Returns: string
      }
      ensure_pmoc_norm_templates: {
        Args: { p_company_id: string }
        Returns: undefined
      }
      extend_indeterminate_contract_billing: {
        Args: never
        Returns: {
          contract_id: string
          contract_name: string
          inserted_count: number
          reason: string
        }[]
      }
      extend_indeterminate_task_series: {
        Args: never
        Returns: {
          group_id: string
          inserted_count: number
        }[]
      }
      finance_delete_pdv_transaction_v1: {
        Args: { p_reason: string; p_transaction_id: string }
        Returns: Json
      }
      finance_pdv_transaction_undo_plan_v1: {
        Args: { p_transaction_id: string }
        Returns: Json
      }
      finalize_bank_reconciliation: {
        Args: { p_import_id: string }
        Returns: Json
      }
      finalize_inventory_count: {
        Args: { p_count_id: string; p_notes?: string }
        Returns: Json
      }
      finalize_pmoc_certificate_validation: {
        Args: {
          p_company_id: string
          p_document_id: string
          p_holder_name: string
          p_idempotency_key: string
          p_issued_at: string
          p_issuer_name: string
          p_source_kind: string
          p_source_label: string
          p_valid_until: string
        }
        Returns: boolean
      }
      financial_import_content_key: {
        Args: {
          p_account_id: string
          p_date: string
          p_description: string
          p_signed_amount: number
        }
        Returns: string
      }
      fiscal_texto_busca: { Args: { p_texto: string }; Returns: string }
      fisqal_next_dps_number: {
        Args: { p_company_id: string }
        Returns: number
      }
      ft_signed_amount: {
        Args: { p_amount: number; p_type: string }
        Returns: number
      }
      ft_try_parse_iso_date: { Args: { p_text: string }; Returns: string }
      generate_payroll_for_employee:
        | {
            Args: { p_employee_id: string; p_lookahead_days?: number }
            Returns: number
          }
        | {
            Args: {
              p_employee_id: string
              p_lookahead_days: number
              p_today: string
            }
            Returns: number
          }
      generate_pmoc_token: { Args: never; Returns: string }
      generate_ponto_slug: { Args: { p_employee_id: string }; Returns: string }
      generate_public_short_code: { Args: { p_len?: number }; Returns: string }
      generate_recurrence_dates: {
        Args: {
          p_end_date: string
          p_interval: number
          p_max_occurrences?: number
          p_start_date: string
          p_type: string
          p_weekdays?: number[]
        }
        Returns: string[]
      }
      generate_service_order_from_quote: {
        Args: { p_equipment_services?: Json; p_quote_id: string }
        Returns: {
          admin_indirect_rate: number
          bdi: number
          check_in_by: string | null
          check_in_location: Json | null
          check_in_time: string | null
          check_out_by: string | null
          check_out_location: Json | null
          check_out_time: string | null
          client_signature: string | null
          client_signature_at: string | null
          client_signed_by: string | null
          client_signed_location: Json | null
          commercial_adjustment: number
          company_id: string
          completed_at: string | null
          contract_id: string | null
          contract_reference_date: string | null
          contract_visit_customized_at: string | null
          created_at: string
          created_by: string | null
          crm_automation_action_key: string | null
          crm_automation_rule_id: string | null
          crm_checklist_id: string | null
          customer_id: string | null
          description: string | null
          diagnosis: string | null
          displacement_cost: number
          distance_km: number
          duration_minutes: number
          entry_type: string
          equipment_id: string | null
          form_template_id: string | null
          generate_nps_survey: boolean | null
          id: string
          km_cost: number
          labor_hours: number | null
          labor_value: number | null
          lead_id: string | null
          notes: string | null
          order_number: number
          origin: string
          os_type: Database["public"]["Enums"]["os_type"]
          partial_finish: boolean
          parts_used: Json | null
          parts_value: number | null
          paused_at: string | null
          pmoc_conformity_notes: string | null
          pmoc_conformity_status: string | null
          profit_rate: number
          public_short_code: string | null
          quote_id: string | null
          recurrence_end_date: string | null
          recurrence_group_id: string | null
          recurrence_indeterminate: boolean
          recurrence_interval: number | null
          recurrence_type: string | null
          recurrence_weekdays: number[] | null
          require_client_signature: boolean | null
          require_tech_signature: boolean | null
          resumed_at: string | null
          schedule_plan: Json
          scheduled_date: string | null
          scheduled_days: number | null
          scheduled_time: string | null
          service_address: string | null
          service_address_number: string | null
          service_city: string | null
          service_latitude: number | null
          service_longitude: number | null
          service_neighborhood: string | null
          service_state: string | null
          service_type_id: string | null
          service_zip_code: string | null
          show_in_schedule: boolean
          snapshot_data: Json | null
          solution: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["os_status"]
          task_title: string | null
          task_type_id: string | null
          tax_rate: number
          team_id: string | null
          tech_signature: string | null
          tech_signature_at: string | null
          tech_signed_by: string | null
          tech_signed_location: Json | null
          technician_id: string | null
          total_cost: number
          total_value: number | null
          updated_at: string
          use_bdi: boolean
        }
        SetofOptions: {
          from: "*"
          to: "service_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_accessible_inventory_ids: { Args: never; Returns: string[] }
      get_admin_cobrancas_overview: { Args: never; Returns: Json }
      get_admin_communication_statistics: {
        Args: {
          p_channel?: string
          p_company_id?: string
          p_from?: string
          p_timezone?: string
          p_to?: string
        }
        Returns: Json
      }
      get_admin_usage_statistics: {
        Args: {
          p_bucket?: string
          p_from?: string
          p_include_internal?: boolean
          p_timezone?: string
          p_to?: string
        }
        Returns: Json
      }
      get_blog_post_like: {
        Args: { p_post_id: string; p_session_id: string }
        Returns: boolean
      }
      get_bank_reconciliation_state: {
        Args: { p_import_id: string }
        Returns: Json
      }
      get_company_dre_configuration: {
        Args: { p_company_id: string }
        Returns: Json
      }
      get_company_health_scores: {
        Args: never
        Returns: {
          company_id: string
          company_name: string
          events_14d: number
          events_30d: number
          events_7d: number
          health_status: string
          last_activity_at: string
          subscription_plan: string
          subscription_status: string
        }[]
      }
      get_customer_email_settings_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          charge_created_enabled: boolean
          charge_overdue_enabled: boolean
          charge_paid_enabled: boolean
          charge_refunded_enabled: boolean
          company_id: string
          content_overrides: Json
          due_reminder_enabled: boolean
          enabled: boolean
          monthly_limit: number
          monthly_used: number
          reminder_days_before: number[]
          reply_to_email: string | null
          sender_name: string | null
          template_style: string
        }[]
      }
      get_customer_portal_forms: {
        Args: { p_session_token: string; p_token: string }
        Returns: Json
      }
      get_customer_portal_settings: {
        Args: { p_customer_id: string }
        Returns: Json
      }
      get_db_health_history: {
        Args: { p_bucket?: string; p_from: string; p_to: string }
        Returns: {
          avg_conn_used: number
          avg_cpu_pct: number
          avg_disk_io_mbps: number
          avg_disk_io_util_pct: number
          avg_disk_iops: number
          avg_disk_pct: number
          avg_mem_pct: number
          avg_swap_io_mbps: number
          avg_swap_used_pct: number
          bucket_ts: string
          max_conn_used: number
          max_cpu_pct: number
          max_disk_io_mbps: number
          max_disk_io_util_pct: number
          max_disk_pct: number
          max_mem_pct: number
          max_slow_queries: number
          max_swap_used_pct: number
          samples: number
        }[]
      }
      get_db_health_snapshot: { Args: never; Returns: Json }
      get_disc_public: { Args: { p_code: string }; Returns: Json }
      get_domiflix_learning_status: {
        Args: { p_path_slug?: string }
        Returns: Json
      }
      get_employee_face_template_status: {
        Args: { p_employee_id: string }
        Returns: Json
      }
      get_employee_hourly_costs: {
        Args: { p_ids?: string[] }
        Returns: { employee_id: string; hourly_cost: number }[]
      }
      get_employees_hr: {
        Args: { p_ids?: string[] }
        Returns: Database["public"]["Tables"]["employees"]["Row"][]
        SetofOptions: {
          from: "*"
          to: "employees"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_face_enrollment_context: {
        Args: { p_token_hash: string }
        Returns: Json
      }
      get_instance_health_verdict: { Args: never; Returns: Json }
      get_instance_recommendation: { Args: never; Returns: Json }
      get_inventory_abc_report: {
        Args: {
          p_end_date?: string
          p_start_date?: string
          p_stock_ids?: string[]
        }
        Returns: {
          current_balance: number
          group_color: string
          group_id: string
          group_name: string
          image_url: string
          inventory_id: string
          material_name: string
          minimum_balance: number
          pdv_cost: number
          pdv_margin: number
          pdv_quantity: number
          pdv_revenue: number
          sale_price: number
          sku: string
          stock_value: number
          unit: string
          unit_cost: number
          usage_quantity: number
          usage_value: number
        }[]
      }
      get_landing_whatsapp_numbers: { Args: never; Returns: string[] }
      get_lead_capture_form: { Args: { p_short_code: string }; Returns: Json }
      get_material_purchase_report: {
        Args: {
          p_created_by_ids?: string[]
          p_end_date?: string
          p_group_ids?: string[]
          p_start_date?: string
          p_stock_ids?: string[]
          p_supplier_ids?: string[]
        }
        Returns: {
          average_paid: number
          current_balance: number
          group_color: string
          group_id: string
          group_name: string
          history: Json
          inventory_id: string
          last_purchase_date: string
          material_name: string
          priced_quantity: number
          purchase_count: number
          purchased_quantity: number
          purchased_total: number
          registered_sale_price: number
          sku: string
          unit: string
          unpriced_quantity: number
        }[]
      }
      get_nfse_emissions_paged: {
        Args: {
          p_date_end?: string
          p_date_start?: string
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_sort_dir?: string
          p_sort_key?: string
          p_statuses?: string[]
        }
        Returns: {
          aliquota_issqn: number
          chave_acesso: string
          codigo_nbs: string
          codigo_servico: string
          codigo_tributacao_municipal: string
          created_at: string
          created_by: string
          created_by_avatar_url: string
          created_by_name: string
          customer_document: string
          customer_id: string
          customer_name: string
          data_competencia: string
          descricao_servico: string
          emitida_em: string
          error_message: string
          id: string
          intermediario_avulso: Json
          municipio_incidencia_ibge: string
          numero_nfse: string
          pdf_url: string
          percentual_trib_sn: number
          protocolo: string
          service_type_id: string
          status: string
          status_fiscal_confirmado: boolean
          status_fiscal_confirmado_em: string
          status_fiscal_evidencia: Json
          status_fiscal_fonte: string
          tomador_avulso: Json
          total_count: number
          tp_ret_issqn: string
          trib_issqn: string
          valor_cofins: number
          valor_csll: number
          valor_iss: number
          valor_pis: number
          valor_servico: number
          xml_url: string
        }[]
      }
      get_nps_criteria_averages: {
        Args: { p_end: string; p_start: string }
        Returns: {
          label: string
          media: number
          respostas: number
        }[]
      }
      get_nps_open_detractors: {
        Args: { p_end: string; p_start: string }
        Returns: {
          comment: string
          customer_name: string
          nps_score: number
          order_number: number
          os_id: string
          rated_at: string
          rated_by_name: string
          technician_id: string
          technician_name: string
        }[]
      }
      get_nps_technician_ranking: {
        Args: { p_end: string; p_start: string }
        Returns: {
          avatar_url: string
          full_name: string
          media_estrelas: number
          nps_medio: number
          os_concluidas: number
          respostas: number
          taxa_resposta: number
          user_id: string
        }[]
      }
      get_or_create_ponto_kiosk_slug: {
        Args: { p_company_id: string }
        Returns: string
      }
      get_pending_admin_nps: {
        Args: never
        Returns: {
          description: string
          enjoyment_question: string
          feedback_prompt: string
          google_review_min_score: number
          google_review_url: string
          id: string
          recommendation_question: string
          title: string
        }[]
      }
      get_portal_by_token: {
        Args: { _token: string }
        Returns: {
          created_at: string
          customer_id: string
          id: string
          is_active: boolean
        }[]
      }
      get_portal_data:
        | { Args: { p_token: string }; Returns: Json }
        | { Args: { p_session_token: string; p_token: string }; Returns: Json }
      get_portal_data_before_customer_documents: {
        Args: { p_session_token: string; p_token: string }
        Returns: Json
      }
      get_portal_data_before_equipment_labels: {
        Args: { p_session_token: string; p_token: string }
        Returns: Json
      }
      get_portal_data_before_party_fields: {
        Args: { p_session_token: string; p_token: string }
        Returns: Json
      }
      get_profile_company_id: { Args: { _user_id: string }; Returns: string }
      get_public_os: { Args: { p_os_id: string }; Returns: Json }
      get_public_os_by_code: { Args: { p_code: string }; Returns: Json }
      get_public_os_social_meta: {
        Args: { p_reference: string }
        Returns: Json
      }
      get_public_os_technician_location: {
        Args: { p_os_id: string }
        Returns: Json
      }
      get_public_registration_modules: {
        Args: { p_codes: string[] }
        Returns: {
          code: string
          name: string
        }[]
      }
      get_quote_by_token: {
        Args: { _token: string }
        Returns: {
          admin_indirect_rate: number
          assigned_to: string | null
          bdi: number
          card_discount_rate: number
          card_installments: number
          company_id: string
          converted_to_os_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          discount_amount: number | null
          discount_type: string | null
          discount_value: number | null
          displacement_cost: number
          distance_km: number
          financial_generated_at: string | null
          financial_transaction_id: string | null
          id: string
          include_gifts: boolean
          km_cost: number
          last_viewed_at: string | null
          notes: string | null
          profit_rate: number
          proposal_template_id: string | null
          prospect_email: string | null
          prospect_name: string | null
          prospect_phone: string | null
          quote_number: number
          receivable_first_due_date: string | null
          receivable_installments: number
          show_inputs_cost_in_proposal: boolean
          show_labor_cost_in_proposal: boolean
          status: string
          subtotal: number | null
          tax_rate: number
          terms: string | null
          token: string
          total_cost: number
          total_price: number
          total_value: number | null
          updated_at: string
          use_bdi: boolean
          valid_until: string | null
          view_count: number
        }[]
        SetofOptions: {
          from: "*"
          to: "quotes"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_quote_form_draft: {
        Args: { p_company_id: string; p_user_id: string }
        Returns: Json
      }
      get_quote_public_payload: { Args: { _token: string }; Returns: Json }
      get_rating_by_token: {
        Args: { _token: string }
        Returns: {
          comment: string | null
          created_at: string
          id: string
          nps_score: number | null
          professionalism_rating: number | null
          punctuality_rating: number | null
          quality_rating: number | null
          rated_at: string | null
          rated_by_name: string | null
          service_order_id: string
          token: string
        }[]
        SetofOptions: {
          from: "*"
          to: "service_ratings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_rating_with_os_by_token: { Args: { p_token: string }; Returns: Json }
      get_schedule_calendar_indicators: {
        Args: {
          p_customer_id?: string
          p_end_date: string
          p_equipment_ids?: string[]
          p_exclude_service_order_id?: string
          p_start_date: string
        }
        Returns: {
          contract_occurrence_count: number
          contract_occurrence_equipment_count: number
          contract_occurrence_matches_equipment: boolean
          has_contract_occurrence: boolean
          has_service_order: boolean
          schedule_date: string
          service_order_count: number
          service_order_equipment_count: number
          service_order_matches_equipment: boolean
        }[]
      }
      get_signup_origins: {
        Args: never
        Returns: {
          color: string
          description: string
          icon: string
          name: string
          show_in_signup: boolean
          utm_key: string
        }[]
      }
      get_statement_imports: { Args: { p_account_id: string }; Returns: Json }
      get_stock_access: { Args: { p_stock_id: string }; Returns: Json }
      get_stock_balance_at_date: {
        Args: { p_at: string; p_stock_ids?: string[] }
        Returns: {
          cost_price: number
          inventory_id: string
          name: string
          projecao: number
          saldo: number
          sale_price: number
          sku: string
          stock_id: string
          stock_name: string
          unit: string
          valor: number
        }[]
      }
      get_tenant_subscription_delete_capabilities: {
        Args: never
        Returns: {
          can_delete: boolean
          charge_count: number
          subscription_id: string
        }[]
      }
      get_top_cpu_queries: {
        Args: { p_limit?: number }
        Returns: {
          calls: number
          max_ms: number
          mean_ms: number
          pct_total_time: number
          query_normalized: string
          queryid: number
          rows_returned: number
          total_ms: number
        }[]
      }
      get_usage_peaks: { Args: { p_from: string; p_to: string }; Returns: Json }
      get_user_company_id: { Args: { _user_id: string }; Returns: string }
      get_user_permissions: { Args: { _user_id: string }; Returns: Json }
      grant_time_day_allowance: {
        Args: { p_date: string; p_employee_id: string; p_reason: string }
        Returns: Database["public"]["Tables"]["time_day_allowances"]["Row"]
      }
      has_admin_permission: {
        Args: { _permission: string; _user_id: string }
        Returns: boolean
      }
      has_explicit_public_api_permission: {
        Args: { p_permission: string; p_user_id: string }
        Returns: boolean
      }
      has_full_permissions: { Args: { _user_id: string }; Returns: boolean }
      has_ponto_pin: { Args: { p_employee_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      heal_orphan_tenant_charge_receivables: {
        Args: { p_company_id: string; p_dry_run?: boolean }
        Returns: Json
      }
      immutable_unaccent:
        | { Args: { p_itens: string[] }; Returns: string }
        | { Args: { p_texto: string }; Returns: string }
      increment_blog_post_views: {
        Args: { post_slug: string }
        Returns: undefined
      }
      is_admin_or_gestor: { Args: { _user_id: string }; Returns: boolean }
      is_admin_user: { Args: { _user_id: string }; Returns: boolean }
      is_business_day: {
        Args: { d: string; p_company_id?: string }
        Returns: boolean
      }
      is_customer_in_active_portal: {
        Args: { _customer_id: string }
        Returns: boolean
      }
      is_lead_assignee: {
        Args: { _lead_id: string; _user_id: string }
        Returns: boolean
      }
      is_service_order_assignee: {
        Args: { _service_order_id: string; _user_id: string }
        Returns: boolean
      }
      is_service_order_team_member: {
        Args: { _team_id: string; _user_id: string }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      is_user_active: { Args: { _user_id: string }; Returns: boolean }
      is_valid_portal_ticket_context: {
        Args: {
          _company_id: string
          _contract_id?: string
          _customer_id: string
        }
        Returns: boolean
      }
      kiosk_punch_states: {
        Args: { p_company_id: string; p_employee_ids: string[] }
        Returns: {
          allowed_actions: string[]
          employee_id: string
          last_type: string
          punch_date: string
        }[]
      }
      lead_valida_cnpj: { Args: { p_doc: string }; Returns: boolean }
      lead_valida_cpf: { Args: { p_doc: string }; Returns: boolean }
      link_receivable_to_tenant_charge: {
        Args: {
          p_charge_id: string
          p_company_id: string
          p_expected_charge_id?: string
          p_receivable_id: string
        }
        Returns: Json
      }
      link_service_order_to_contract: {
        Args: {
          p_contract_id: string
          p_reference_date: string
          p_service_order_id: string
        }
        Returns: Json
      }
      list_usable_financial_accounts: { Args: never; Returns: Json }
      mark_all_user_notifications_read: {
        Args: { _company_id: string }
        Returns: number
      }
      mark_lead_worked_and_release: {
        Args: { p_company_id: string }
        Returns: Json
      }
      mark_user_notification_read: {
        Args: { _notification_id: string }
        Returns: boolean
      }
      match_employee_face_for_kiosk: {
        Args: {
          p_company_id: string
          p_embedding: Json
          p_model_version: string
          p_quality_score: number
        }
        Returns: Json
      }
      notification_next_allowed_at: {
        Args: {
          _company_id: string
          _event_type: string
          _now?: string
          _user_id: string
        }
        Returns: string
      }
      next_compra_numero: { Args: { p_company_id: string }; Returns: number }
      next_compra_ordem_numero: {
        Args: { p_company_id: string }
        Returns: number
      }
      next_equipment_identifier: {
        Args: { p_company_id: string }
        Returns: string
      }
      next_inventory_count_numero: {
        Args: { p_company_id: string }
        Returns: number
      }
      next_pdv_order_number: { Args: { p_company_id: string }; Returns: number }
      next_project_code: { Args: { p_company_id: string }; Returns: number }
      nfse_auto_adiar: {
        Args: { p_job_id: string; p_mensagem: string; p_status: string }
        Returns: undefined
      }
      nfse_auto_aguardar_decisao: {
        Args: { p_job_id: string; p_mensagem: string }
        Returns: undefined
      }
      nfse_auto_amanha: { Args: never; Returns: string }
      nfse_auto_claim: {
        Args: { p_limite?: number; p_orfao_minutos?: number }
        Returns: {
          cliente_bairro: string
          cliente_cep: string
          cliente_cidade: string
          cliente_complemento: string
          cliente_documento: string
          cliente_email: string
          cliente_ibge: string
          cliente_id: string
          cliente_inscricao_mun: string
          cliente_logradouro: string
          cliente_nome: string
          cliente_numero: string
          cliente_razao_social: string
          cliente_telefone: string
          cliente_uf: string
          contrato_auto_enabled: boolean
          contrato_auto_trigger: string
          contrato_descricao_nota: string
          contrato_nome: string
          contrato_service_type_id: string
          contrato_status: string
          fiscal_codigo_nbs: string
          fiscal_codigo_servico: string
          fiscal_codigo_trib_mun: string
          fiscal_iss_aliquota: number
          fiscal_item_lc116: string
          fiscal_servico_nome: string
          job_attempts: number
          job_company_id: string
          job_competencia: string
          job_contract_id: string
          job_id: string
          job_scheduled_for: string
          job_transaction_id: string
          job_trigger_reason: string
          parcela_amount: number
          parcela_amount_received: number
          parcela_description: string
          parcela_due_date: string
          parcela_is_paid: boolean
          parcela_transaction_date: string
        }[]
      }
      nfse_auto_concluir: {
        Args: { p_job_id: string; p_nfse_emission_id: string }
        Returns: undefined
      }
      nfse_auto_emission_blocks: {
        Args: { p_status: string }
        Returns: boolean
      }
      nfse_auto_encerrar: {
        Args: { p_job_id: string; p_mensagem: string; p_status: string }
        Returns: undefined
      }
      nfse_auto_enfileirar: {
        Args: { p_financial_transaction_id: string; p_motivo: string }
        Returns: string
      }
      nfse_auto_enqueue_due_jobs: {
        Args: never
        Returns: {
          contract_id: string
          enqueued_count: number
          reason: string
          trigger_mode: string
        }[]
      }
      nfse_auto_falhar: {
        Args: { p_definitivo: boolean; p_job_id: string; p_mensagem: string }
        Returns: undefined
      }
      nfse_auto_registrar_tentativa: {
        Args: { p_job_id: string }
        Returns: number
      }
      nfse_auto_trigger_date: {
        Args: { p_day: number; p_month_start: string }
        Returns: string
      }
      nfse_can_emit: { Args: { p_company_id: string }; Returns: Json }
      nfse_month_usage: { Args: { p_company_id: string }; Returns: number }
      nfse_next_dps_number: { Args: { p_company_id: string }; Returns: number }
      normalize_company_segments: {
        Args: { p_fallback_segment?: string; p_segments: string[] }
        Returns: string[]
      }
      normalize_customer_portal_permissions: {
        Args: { p_permissions: Json }
        Returns: Json
      }
      normalize_customer_portal_public_sections: {
        Args: { p_public_sections: Json }
        Returns: Json
      }
      notify_terms_update: {
        Args: { p_message?: string; p_title?: string; p_version: string }
        Returns: undefined
      }
      nth_business_day: {
        Args: {
          p_company_id?: string
          p_month: number
          p_n: number
          p_year: number
        }
        Returns: string
      }
      os_billing_state: { Args: { _service_order_id: string }; Returns: Json }
      os_media_company_ok: { Args: { object_name: string }; Returns: boolean }
      pay_affiliate_balance: {
        Args: {
          p_affiliate_id: string
          p_commission_ids?: string[]
          p_payment_method?: string
          p_reference_month?: string
        }
        Returns: {
          admin_transaction_id: string | null
          affiliate_id: string
          created_at: string
          created_by: string | null
          id: string
          paid_at: string
          payment_method: string | null
          reference_month: string | null
          total_amount: number
        }
        SetofOptions: {
          from: "*"
          to: "affiliate_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pay_affiliate_month: {
        Args: {
          p_affiliate_id: string
          p_payment_method?: string
          p_reference_month: string
        }
        Returns: {
          admin_transaction_id: string | null
          affiliate_id: string
          created_at: string
          created_by: string | null
          id: string
          paid_at: string
          payment_method: string | null
          reference_month: string | null
          total_amount: number
        }
        SetofOptions: {
          from: "*"
          to: "affiliate_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pay_credit_card_bill: {
        Args: {
          p_amount: number
          p_bill_id: string
          p_notes?: string
          p_payment_account_id: string
          p_payment_date: string
        }
        Returns: Json
      }
      pay_payroll_transaction: {
        Args: {
          p_account_id: string
          p_net_amount?: number
          p_notes?: string
          p_paid_date?: string
          p_payment_method?: string
          p_transaction_id: string
          p_vale_discount?: number
        }
        Returns: Json
      }
      pay_transactions_batch: {
        Args: {
          p_account_id: string
          p_group_id?: string
          p_paid_date?: string
          p_payment_method?: string
          p_transaction_ids: string[]
        }
        Returns: {
          already_applied: boolean
          paid_date: string
          payment_group_id: string
          total_amount: number
          transaction_count: number
        }[]
      }
      reserve_service_order_number: { Args: { p_company_id: string; p_user_id: string; p_request_id: string }; Returns: Json }
      release_quote_number: { Args: { p_request_id: string }; Returns: boolean }
      release_service_order_number: { Args: { p_request_id: string }; Returns: boolean }
      pdv_after_sale_v2_enabled_internal: {
        Args: {
          p_company_id: string
        }
        Returns: boolean
      }
      pdv_apply_order_coupon_internal_v1: {
        Args: {
          p_coupon_id: string
          p_expected_discount_cents: number
          p_order_id: string
        }
        Returns: Json
      }
      pdv_cash_export_period_v1: {
        Args: {
          p_from: string
          p_operator_id?: string
          p_terminal_id?: string
          p_to: string
        }
        Returns: Json
      }
      pdv_cash_session_export_v1: {
        Args: { p_session_id: string }
        Returns: Json
      }
      pdv_cash_v2_context: {
        Args: never
        Returns: { user_id: string; company_id: string }[]
      }
      pdv_commit_coupon_internal_v1: {
        Args: {
          p_base_items: Json
          p_coupon_id: string
          p_expected_discount_cents: number
          p_order_id: string
        }
        Returns: Json
      }
      pdv_complete_direct_sale_v2: {
        Args: {
          p_cart: Json
          p_cash_account_id: string
          p_cash_session_id: string
          p_customer_id: string
          p_idempotency_key: string
          p_payments: Json
          p_terminal_id: string
        }
        Returns: Json
      }
      pdv_consume_order_coupon_internal_v1: {
        Args: {
          p_order_id: string
        }
        Returns: undefined
      }
      pdv_counter_context_v2: {
        Args: {
          p_action?: string
          p_require_counter?: boolean
          p_screen?: string
        }
        Returns: { user_id: string; company_id: string; pdv_mode: string }[]
      }
      pdv_coupon_company_v1: {
        Args: {
          p_manage?: boolean
        }
        Returns: string
      }
      pdv_coupon_hash_meta_internal_v1: {
        Args: {
          p_input: Json
        }
        Returns: Json
      }
      pdv_cover_existing_order_coupon_v1: {
        Args: {
          p_cash_account_id: string
          p_cash_session_id: string
          p_expected_coupon_revision: number
          p_idempotency_key: string
          p_order_id: string
          p_payments: Json
          p_terminal_id: string
        }
        Returns: Json
      }
      pdv_cover_existing_order_v2: {
        Args: {
          p_cash_account_id: string
          p_cash_session_id: string
          p_idempotency_key: string
          p_order_id: string
          p_payments: Json
          p_terminal_id: string
        }
        Returns: Json
      }
      pdv_current_actor_can_read_draft_v3: {
        Args: {
          p_cash_session_id: string
          p_created_by: string
          p_draft_type: string
          p_stock_id: string
          p_terminal_id: string
          p_company_id: string
        }
        Returns: boolean
      }
      pdv_evaluate_coupon_internal_v1: {
        Args: {
          p_company_id: string
          p_coupon_id: string
          p_customer_id: string
          p_exclude_order_id?: string
          p_items: Json
        }
        Returns: Json
      }
      pdv_evaluate_coupon_v1: {
        Args: {
          p_coupon_id: string
          p_customer_id: string
          p_items: Json
        }
        Returns: Json
      }
      pdv_get_delivery_receipt_snapshot_v2: {
        Args: {
          p_delivery_id: string
        }
        Returns: Json
      }
      pdv_get_module_features_v3: {
        Args: never
        Returns: Json
      }
      pdv_get_pending_order_coupon_v1: {
        Args: {
          p_cash_account_id: string
          p_cash_session_id: string
          p_order_id: string
          p_terminal_id: string
        }
        Returns: Json
      }
      pdv_get_residual_disposition_plan_v4: {
        Args: {
          p_order_id: string
        }
        Returns: Json
      }
      pdv_list_coupons_v1: {
        Args: {
          p_management?: boolean
        }
        Returns: Json
      }
      pdv_order_coupon_snapshot_internal_v1: {
        Args: {
          p_order_id: string
        }
        Returns: Json
      }
      pdv_pending_coupon_order_internal_v1: {
        Args: {
          p_cash_account_id: string
          p_cash_session_id: string
          p_order_id: string
          p_terminal_id: string
        }
        Returns: Database["public"]["Tables"]["pdv_orders"]["Row"]
      }
      pdv_preview_preorder_coupon_internal_v1: {
        Args: {
          p_coupon_id: string
          p_expected_discount_cents: number
          p_preorder_id: string
        }
        Returns: undefined
      }
      pdv_reallocate_residual_value_v4: {
        Args: {
          p_dispositions: Json
          p_expected_plan_hash: string
          p_idempotency_key: string
          p_order_id: string
          p_reason: string
        }
        Returns: Json
      }
      pdv_recalc_supplier_purchase_v4: {
        Args: {
          p_transaction_id: string
        }
        Returns: undefined
      }
      pdv_register_direct_purchase_mixed_v4: {
        Args: {
          p_supplier_credit_amount: number
          p_supplier_id: string
          p_account_id: string
          p_cash_session_id: string
          p_category_id: string
          p_client_request_id: string
          p_description: string
          p_items: Json
          p_notes: string
          p_paid_date: string
          p_payment_method: string
          p_purchase_date: string
          p_stock_id: string
          p_terminal_id: string
        }
        Returns: Json
      }
      pdv_residual_disposition_plan_internal_v4: {
        Args: {
          p_order_id: string
        }
        Returns: Json
      }
      pdv_resolve_fiado_due_date_v4: {
        Args: {
          p_fallback: string
          p_payment: Json
        }
        Returns: string
      }
      pdv_returns_v2_enabled_internal: {
        Args: {
          p_company_id: string
        }
        Returns: boolean
      }
      pdv_save_coupon_v1: {
        Args: {
          p_coupon_id: string
          p_expected_revision: number
          p_rules: Json
        }
        Returns: Json
      }
      pdv_set_pending_order_coupon_v1: {
        Args: {
          p_cash_account_id: string
          p_cash_session_id: string
          p_coupon_id: string
          p_expected_discount_cents: number
          p_expected_revision: number
          p_order_id: string
          p_terminal_id: string
        }
        Returns: Json
      }
      pdv_validate_fiado_dates_v4: {
        Args: {
          p_payments: Json
        }
        Returns: undefined
      }
      pdv_cover_exchange_order_coupon_v1: {
        Args: {
          p_cash_session_id: string
          p_credit_amount: number
          p_difference_account_id: string
          p_difference_method: string
          p_expected_coupon_revision: number
          p_idempotency_key: string
          p_new_order_id: string
          p_return_id: string
          p_voucher_amount: number
          p_voucher_id: string
        }
        Returns: Json
      }
      pdv_cover_exchange_order_coupon_v2: {
        Args: {
          p_cash_session_id: string
          p_credit_amount: number
          p_difference_account_id: string
          p_difference_method: string
          p_expected_coupon_revision: number
          p_idempotency_key: string
          p_new_order_id: string
          p_return_id: string
          p_target_cash_session_id: string
          p_voucher_amount: number
          p_voucher_id: string
        }
        Returns: Json
      }
      pdv_cover_exchange_order_target_base_v2: {
        Args: {
          p_cash_session_id: string
          p_credit_amount: number
          p_difference_account_id: string
          p_difference_method: string
          p_expected_coupon_revision: number
          p_idempotency_key: string
          p_new_order_id: string
          p_return_id: string
          p_target_cash_session_id: string
          p_voucher_amount: number
          p_voucher_id: string
        }
        Returns: Json
      }
      pdv_customer_credit_statement_internal_v4: {
        Args: { p_company_id: string; p_customer_id: string }
        Returns: {
          entry_id: string
          source_type: string
          amount: number
          occurred_at: string
          description: string
          financial_transaction_id: string | null
        }[]
      }
      pdv_exchange_target_cash_snapshot_internal_v1: {
        Args: { p_company_id: string; p_order_id: string }
        Returns: Json
      }
      pdv_cover_exchange_order_v2: {
        Args: {
          p_cash_session_id: string
          p_credit_amount: number
          p_difference_account_id: string
          p_difference_method: string
          p_idempotency_key: string
          p_new_order_id: string
          p_return_id: string
          p_voucher_amount: number
          p_voucher_id: string
        }
        Returns: Json
      }
      pdv_coupon_checkout_order_internal_v1: {
        Args: {
          p_cash_account_id: string
          p_cash_session_id: string
          p_idempotency_key: string
          p_order_id: string
          p_terminal_id: string
        }
        Returns: Database["public"]["Tables"]["pdv_orders"]["Row"]
      }
      pdv_assert_draft_access: { Args: never; Returns: string }
      pdv_assert_ref_company: {
        Args: {
          p_company_id: string
          p_id: string
          p_label: string
          p_table: unknown
        }
        Returns: undefined
      }
      pdv_cancel_order: {
        Args: { p_order_id: string; p_reason: string }
        Returns: Json
      }
      pdv_cancel_order_v2: {
        Args: { p_order_id: string; p_reason: string }
        Returns: Json
      }
      inventory_remove_from_stock_v4: {
        Args: { p_inventory_id: string; p_stock_id: string }
        Returns: undefined
      }
      inventory_set_archived_v4: {
        Args: {
          p_allow_nonzero_balance?: boolean
          p_archived: boolean
          p_inventory_id: string
        }
        Returns: string
      }
      pdv_can_initialize_treasury_v2: {
        Args: { p_cash_account_id: string }
        Returns: boolean
      }
      pdv_initialize_and_open_cash_v2: {
        Args: {
          p_terminal_id: string
          p_cash_account_id: string
          p_opening_amount: number
          p_initial_balance: number
          p_idempotency_key: string
        }
        Returns: Json
      }
      pdv_cash_movement: {
        Args: {
          p_amount: number
          p_kind: string
          p_reason: string
          p_session_id: string
          p_to_account_id: string
        }
        Returns: Json
      }
      pdv_close_cash_session: {
        Args: {
          p_counted_amount: number
          p_notes: string
          p_session_id: string
        }
        Returns: Json
      }
      pdv_cofre_balance: { Args: never; Returns: Json }
      pdv_cofre_snapshot: {
        Args: { p_company_id: string }
        Returns: {
          caixas_abertos: number
          cash_account_id: string
          cash_account_name: string
          disponivel: number
          pdv_mode: string
          reservado: number
          saldo_total: number
          strict_tracking: boolean
        }[]
      }
      pdv_commit_order_stock: { Args: { p_order_id: string }; Returns: Json }
      pdv_delete_order_draft: {
        Args: {
          p_client_request_id: string
          p_draft_id: string
          p_expected_revision: number
        }
        Returns: {
          company_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          draft_type: string
          id: string
          last_client_request_id: string
          last_request_kind: string
          payload: Json
          revision: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "pdv_order_drafts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      finance_get_pdv_reconciliation_v3: {
        Args: { p_projection: string; p_from: string; p_to: string; p_limit?: number; p_offset?: number }
        Returns: Json
      }
      finance_get_pdv_reconciliation_entry_v3: {
        Args: { p_event_key: string; p_projection: string; p_from: string; p_to: string }
        Returns: Json
      }
      pdv_fmt_brl: { Args: { p_value: number }; Returns: string }
      pdv_current_actor_can_read_orders_v4: { Args: never; Returns: boolean }
      pdv_get_order_residual_plan_v3: {
        Args: { p_order_id: string }
        Returns: Json
      }
      pdv_get_order_residual_cancellation_v3: {
        Args: { p_order_id: string }
        Returns: Json
      }
      pdv_cancel_order_residual_v3: {
        Args: { p_order_id: string; p_reason: string; p_dispositions: Json; p_expected_plan_hash: string; p_idempotency_key: string }
        Returns: Json
      }
      pdv_get_customer_credit_summary_v3: {
        Args: { p_customer_id: string }
        Returns: { credit_limit: number | null; debt: number }[]
      }
      pdv_get_customer_payment_options_v3: {
        Args: { p_customer_id: string }
        Returns: Json
      }
      pdv_get_supplier_payment_option_v3: {
        Args: { p_supplier_id: string }
        Returns: Json
      }
      pdv_register_direct_purchase_supplier_credit_v3: {
        Args: {
          p_account_id: string
          p_cash_session_id: string
          p_category_id: string
          p_client_request_id: string
          p_description: string
          p_items: Json
          p_notes: string
          p_purchase_date: string
          p_stock_id: string
          p_supplier_id: string
          p_terminal_id: string
        }
        Returns: Json
      }
      pdv_get_purchase_cash_context_v2: {
        Args: {
          p_cash_session_id: string
          p_stock_id: string
          p_terminal_id: string
        }
        Returns: Json
      }
      pdv_get_counter_capability_v2: { Args: never; Returns: Json }
      pdv_get_workflow_settings_v2: { Args: never; Returns: Json }
      pdv_list_order_drafts: {
        Args: { p_draft_type?: string; p_include_deleted?: boolean }
        Returns: {
          company_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          draft_type: string
          id: string
          last_client_request_id: string
          last_request_kind: string
          payload: Json
          revision: number
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "pdv_order_drafts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      pdv_open_cash_session: {
        Args: { p_opening_amount: number; p_terminal_id: string }
        Returns: {
          closed_at: string | null
          closed_by: string | null
          company_id: string
          counted_amount: number | null
          created_at: string
          difference: number | null
          expected_amount: number | null
          id: string
          notes: string | null
          opened_at: string
          opened_by: string | null
          opening_amount: number
          status: string
          terminal_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "pdv_cash_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pdv_order_summary: { Args: { p_order_id: string }; Returns: Json }
      pdv_registrar_compra_material_direta_v2: {
        Args: {
          p_account_id: string
          p_cash_session_id: string
          p_category_id: string
          p_client_request_id: string
          p_description: string
          p_due_date: string
          p_is_paid: boolean
          p_items: Json
          p_notes: string
          p_paid_date: string
          p_payment_method: string
          p_purchase_date: string
          p_stock_id: string
          p_supplier_id: string
          p_terminal_id: string
        }
        Returns: Json
      }
      pdv_replace_order: {
        Args: {
          p_client_request_id: string
          p_items: Json
          p_order: Json
          p_payments: Json
          p_source_order_id: string
          p_transaction_date?: string
        }
        Returns: Json
      }
      pdv_restore_order_draft: {
        Args: {
          p_client_request_id: string
          p_draft_id: string
          p_expected_revision: number
        }
        Returns: {
          company_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          draft_type: string
          id: string
          last_client_request_id: string
          last_request_kind: string
          payload: Json
          revision: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "pdv_order_drafts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pdv_revert_cash_movement: {
        Args: { p_movement_id: string; p_reason: string }
        Returns: Json
      }
      pdv_save_order_draft: {
        Args: {
          p_client_request_id: string
          p_draft_id: string
          p_draft_type: string
          p_expected_revision: number
          p_payload: Json
        }
        Returns: {
          company_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          draft_type: string
          id: string
          last_client_request_id: string
          last_request_kind: string
          payload: Json
          revision: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "pdv_order_drafts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pdv_save_workflow_settings_v3: {
        Args: { p_fulfillment_mode: string; p_pdv_mode: string }
        Returns: Json
      }
      pdv_settle_order: {
        Args: {
          p_client_request_id: string
          p_order_id: string
          p_payments: Json
          p_transaction_date?: string
        }
        Returns: Json
      }
      pdv_validate_draft_payload: {
        Args: { p_draft_id: string; p_draft_type: string; p_payload: Json }
        Returns: undefined
      }
      preview_financial_import: {
        Args: { p_file_hash: string; p_rows: Json }
        Returns: Json
      }
      preview_service_order_scope_removal: {
        Args: { _items: Json; _service_order_id: string }
        Returns: Json
      }
      project_progress_summary: {
        Args: never
        Returns: {
          active_count: number
          done_count: number
          has_won_stage: boolean
          lost_count: number
          project_id: string
        }[]
      }
      prune_db_health_history: { Args: never; Returns: number }
      public_api_assert_integration: {
        Args: { p_integration_id: string; p_required_scope?: string }
        Returns: string
      }
      public_api_authenticate_key: {
        Args: {
          p_public_id: string
          p_required_scope?: string
          p_secret_hash: string
          p_source_ip?: unknown
        }
        Returns: Json
      }
      public_api_cleanup_expired_data: { Args: never; Returns: Json }
      public_api_company_is_enabled: {
        Args: { p_company_id: string }
        Returns: boolean
      }
      public_api_consume_rate_limit: {
        Args: {
          p_key_id: string
          p_limit: number
          p_route: string
          p_window_seconds: number
        }
        Returns: Json
      }
      public_api_create_crm_card: {
        Args: {
          p_idempotency_key: string
          p_integration_id: string
          p_payload: Json
          p_request_hash: string
        }
        Returns: Json
      }
      public_api_create_service_order: {
        Args: {
          p_idempotency_key: string
          p_integration_id: string
          p_payload: Json
          p_request_hash: string
        }
        Returns: Json
      }
      public_api_crm_card_response: {
        Args: {
          p_card_id: string
          p_company_id: string
          p_integration_id: string
          p_replay?: boolean
        }
        Returns: Json
      }
      public_api_customer_summary: {
        Args: { p_customer_id: string; p_integration_id: string }
        Returns: Json
      }
      public_api_get_availability: {
        Args: {
          p_duration_minutes: number
          p_from: string
          p_integration_id: string
          p_resource_id?: string
          p_service_type_id?: string
          p_to: string
        }
        Returns: Json
      }
      public_api_get_booking_resources: {
        Args: { p_integration_id: string }
        Returns: Json
      }
      public_api_get_capabilities: {
        Args: { p_integration_id: string }
        Returns: Json
      }
      public_api_get_catalogs: {
        Args: { p_integration_id: string }
        Returns: Json
      }
      public_api_get_crm_card: {
        Args: {
          p_card_id?: string
          p_external_id?: string
          p_integration_id: string
        }
        Returns: Json
      }
      public_api_get_crm_pipelines: {
        Args: { p_integration_id: string }
        Returns: Json
      }
      public_api_get_service_order: {
        Args: {
          p_external_id?: string
          p_integration_id: string
          p_service_order_id?: string
        }
        Returns: Json
      }
      public_api_insert_request_audit: {
        Args: {
          p_duration_ms?: number
          p_endpoint?: string
          p_error_code?: string
          p_integration_id: string
          p_ip_hash?: string
          p_key_id: string
          p_method: string
          p_request_id: string
          p_route: string
          p_status_code?: number
        }
        Returns: string
      }
      public_api_list_crm_cards: {
        Args: {
          p_cursor?: string
          p_integration_id: string
          p_limit?: number
          p_pipeline_id?: string
          p_stage_id?: string
          p_updated_since?: string
        }
        Returns: Json
      }
      public_api_resolve_customer: {
        Args: { p_integration_id: string; p_payload: Json }
        Returns: Json
      }
      public_api_resource_slot_available: {
        Args: {
          p_company_id: string
          p_ends_at: string
          p_resource_id: string
          p_resource_type: string
          p_starts_at: string
        }
        Returns: boolean
      }
      public_api_service_order_response: {
        Args: {
          p_integration_id: string
          p_replay?: boolean
          p_service_order_id: string
        }
        Returns: Json
      }
      public_api_slot_is_available: {
        Args: {
          p_company_id: string
          p_ends_at: string
          p_resource_id: string
          p_resource_type: string
          p_starts_at: string
        }
        Returns: boolean
      }
      public_api_update_crm_card: {
        Args: {
          p_card_id: string
          p_idempotency_key: string
          p_integration_id: string
          p_payload: Json
          p_request_hash: string
        }
        Returns: Json
      }
      publish_dre_layout: { Args: { p_layout_id: string }; Returns: Json }
      quote_form_draft_assert_access: {
        Args: { p_company_id: string; p_user_id: string }
        Returns: undefined
      }
      quote_number_assert_access: {
        Args: { p_company_id: string; p_user_id: string }
        Returns: undefined
      }
      reassign_contract_pending_orders: {
        Args: {
          p_contract_id: string
          p_team_id: string
          p_technician_id: string
        }
        Returns: number
      }
      rebuild_tenant_charge_receivable: {
        Args: { p_charge_id: string; p_reason?: string }
        Returns: Json
      }
      recalc_amount_received: {
        Args: { p_parent_id: string }
        Returns: undefined
      }
      receber_ordem_compra: {
        Args: { p_itens: Json; p_ordem_id: string }
        Returns: Json
      }
      recompute_time_sheet: {
        Args: { p_company_id: string; p_date: string; p_employee_id: string }
        Returns: undefined
      }
      reconcile_card_pay_bill: {
        Args: {
          p_amount?: number
          p_bill_id: string
          p_entry_id: string
          p_notes?: string
          p_payment_account_id: string
        }
        Returns: Json
      }
      reconcile_create_card_purchase: {
        Args: {
          p_category_id: string
          p_cost_center_id?: string
          p_description?: string
          p_entry_id: string
          p_notes?: string
          p_supplier_id?: string
        }
        Returns: Json
      }
      reconcile_create_employee_movement: {
        Args: {
          p_cost_center_id?: string
          p_description?: string
          p_employee_id: string
          p_entry_id: string
          p_idempotency_key: string
          p_kind: string
        }
        Returns: Json
      }
      reconcile_create_transaction: {
        Args: {
          p_category_id: string
          p_cost_center_id?: string
          p_customer_id?: string
          p_description: string
          p_entry_id: string
          p_notes?: string
          p_supplier_id?: string
        }
        Returns: Json
      }
      reconcile_create_transfer: {
        Args: {
          p_description?: string
          p_entry_id: string
          p_other_account_id: string
        }
        Returns: Json
      }
      reconcile_flip_sign: {
        Args: { p_entry_ids: string[]; p_flipped: boolean }
        Returns: Json
      }
      reconcile_ignore_entries_batch: {
        Args: { p_entry_ids: string[]; p_import_id: string }
        Returns: Json
      }
      reconcile_ignore_entry: { Args: { p_entry_id: string }; Returns: Json }
      reconcile_list_card_bills: { Args: { p_entry_id: string }; Returns: Json }
      reconcile_list_transfer_legs: {
        Args: { p_entry_id: string }
        Returns: Json
      }
      reconcile_match_card_bill_payment: {
        Args: { p_entry_id: string; p_financial_transaction_id: string }
        Returns: Json
      }
      reconcile_match_card_purchase: {
        Args: {
          p_allow_any_date?: boolean
          p_entry_id: string
          p_financial_transaction_id: string
        }
        Returns: Json
      }
      reconcile_match_existing: {
        Args: {
          p_allow_any_date?: boolean
          p_confidence?: string
          p_entry_id: string
          p_financial_transaction_id: string
        }
        Returns: Json
      }
      reconcile_pay_card_bill: {
        Args: {
          p_amount?: number
          p_bill_id: string
          p_entry_id: string
          p_notes?: string
        }
        Returns: Json
      }
      reconcile_search_candidates: {
        Args: { p_entry_id: string; p_query?: string }
        Returns: Json
      }
      reconcile_search_card_purchases: {
        Args: { p_entry_id: string; p_query?: string }
        Returns: Json
      }
      reconcile_settle_transaction: {
        Args: { p_entry_id: string; p_financial_transaction_id: string }
        Returns: Json
      }
      reconcile_unignore_entries_batch: {
        Args: { p_entry_ids: string[]; p_import_id: string }
        Returns: Json
      }
      reconcile_unmatch_entry: { Args: { p_entry_id: string }; Returns: Json }
      record_certificate_custody_consent: {
        Args: { p_version?: string }
        Returns: undefined
      }
      record_employee_face_calibration: {
        Args: {
          p_company_id: string
          p_embedding: Json
          p_employee_id: string
          p_model_version: string
          p_quality_score: number
        }
        Returns: Json
      }
      record_quote_view: {
        Args: { _fingerprint?: string; _token: string; _user_agent?: string }
        Returns: number
      }
      regenerate_contract_visits: {
        Args: {
          p_contract_id: string
          p_delete_ids?: string[]
          p_dry_run?: boolean
          p_orders: Json
        }
        Returns: Json
      }
      regenerate_contract_visits_with_override: {
        Args: {
          p_contract_id: string
          p_delete_ids?: string[]
          p_dry_run?: boolean
          p_orders: Json
          p_override_justification?: string
        }
        Returns: Json
      }
      renew_contract_with_visits: {
        Args: {
          p_contract_id: string
          p_expected_horizon: number
          p_new_horizon: number
          p_orders: Json
          p_override_justification?: string
        }
        Returns: Json
      }
      regenerate_pmoc_token: {
        Args: { p_contract_id: string }
        Returns: string
      }
      register_inventory_movement: {
        Args: {
          p_inventory_id: string
          p_movement_type: string
          p_notes?: string
          p_quantity: number
          p_related_movement_id?: string
          p_service_order_id?: string
          p_stock_id?: string
          p_supplier_id?: string
          p_unit_cost?: number
        }
        Returns: {
          client_request_id: string | null
          company_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          id: string
          inventory_id: string
          movement_type: string
          notes: string | null
          quantity: number
          related_movement_id: string | null
          service_order_id: string | null
          stock_after: number | null
          stock_before: number | null
          stock_id: string
          supplier_id: string | null
          unit_cost: number | null
        }
        SetofOptions: {
          from: "*"
          to: "inventory_movements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_manual_company_payment: {
        Args: {
          p_amount: number
          p_closer_id?: string
          p_company_id: string
          p_cpf_cnpj?: string
          p_notes?: string
          p_payment_date: string
          p_payment_method: string
          p_sdr_id?: string
          p_type: string
        }
        Returns: string
      }
      register_self_registration_attempt: {
        Args: { p_email_hash: string; p_ip_hash: string }
        Returns: boolean
      }
      register_time_punch: {
        Args: {
          p_address?: string
          p_device_info?: Json
          p_employee_id?: string
          p_force_date?: string
          p_latitude?: number
          p_longitude?: number
          p_notes?: string
          p_photo_url?: string
          p_recorded_at?: string
          p_source?: string
          p_type: string
        }
        Returns: Json
      }
      register_time_punch_service: {
        Args: {
          p_address?: string
          p_company_id: string
          p_device_info?: Json
          p_employee_id: string
          p_face_match?: boolean
          p_face_model_version?: string
          p_face_score?: number
          p_force_date?: string
          p_latitude?: number
          p_longitude?: number
          p_notes?: string
          p_photo_url?: string
          p_recorded_at?: string
          p_source?: string
          p_type: string
          p_user_id?: string
        }
        Returns: Json
      }
      invalidate_time_punch_admin: {
        Args: { p_notes: string; p_record_id: string }
        Returns: Database["public"]["Tables"]["time_records"]["Row"]
      }
      submit_os_remote_signature: {
        Args: { p_signature: string; p_signer_name: string; p_token: string }
        Returns: Json
      }
      update_time_punch_admin: {
        Args: {
          p_notes: string
          p_record_id: string
          p_recorded_at: string
          p_type: string
        }
        Returns: Database["public"]["Tables"]["time_records"]["Row"]
      }
      registrar_compra_material_direta: {
        Args: {
          p_account_id: string
          p_category_id: string
          p_client_request_id: string
          p_description: string
          p_due_date: string
          p_is_paid: boolean
          p_items: Json
          p_notes: string
          p_paid_date: string
          p_payment_method: string
          p_purchase_date: string
          p_stock_id: string
          p_supplier_id: string
        }
        Returns: Json
      }
      reopen_bank_reconciliation: {
        Args: { p_import_id: string }
        Returns: Json
      }
      reorder_dre_layout_groups: {
        Args: { p_group_ids: string[]; p_macro_node_id: string }
        Returns: undefined
      }
      reorder_dre_layout_nodes: {
        Args: { p_layout_id: string; p_node_ids: string[] }
        Returns: undefined
      }
      replace_contract_plan_activities: {
        Args: { p_activities: Json; p_contract_id: string }
        Returns: number
      }
      replace_employee_face_templates: {
        Args: {
          p_employee_id: string
          p_model_version: string
          p_templates: Json
        }
        Returns: number
      }
      replace_tenant_charge_gateway_payment: {
        Args: {
          p_billed_value: number
          p_charge_id: string
          p_expected_payment_id: string
          p_installment_count: number
          p_net_value: number | null
          p_new_installment_id: string | null
          p_new_invoice_url?: string | null
          p_new_payment_id: string
        }
        Returns: Json
      }
      reserve_pmoc_certificate_validation: {
        Args: {
          p_company_id: string
          p_idempotency_key: string
          p_source_id: string
          p_source_kind: string
        }
        Returns: {
          certificate_number: number
          validation_code: string
          validation_token: string
        }[]
      }
      reserve_quote_number: {
        Args: { p_company_id: string; p_request_id: string; p_user_id: string }
        Returns: Json
      }
      revoke_time_day_allowance: {
        Args: { p_allowance_id: string; p_reason: string }
        Returns: Database["public"]["Tables"]["time_day_allowances"]["Row"]
      }
      rollback_admin_company_creation: {
        Args: { p_company_id: string; p_idempotency_key: string }
        Returns: boolean
      }
      reset_service_order: {
        Args: { _clear_responses?: boolean; _service_order_id: string }
        Returns: Json
      }
      reset_system_audit_start: {
        Args: { p_company_id: string; p_options: Json }
        Returns: string
      }
      reset_system_step: {
        Args: { p_audit_id: string; p_company_id: string; p_step: string }
        Returns: Json
      }
      retry_pending_notification_events: {
        Args: { p_limit?: number }
        Returns: number
      }
      route_notification_event: {
        Args: { _event_id: string }
        Returns: number
      }
      resolve_billing_reminder: {
        Args: { p_transaction_id: string }
        Returns: undefined
      }
      resolve_punch_day: {
        Args: { p_at: string; p_company_id: string; p_employee_id: string }
        Returns: string
      }
      resolve_system_category_name: {
        Args: { p_company_id: string; p_role: string }
        Returns: string
      }
      respond_quote_public: {
        Args: { _status: string; _token: string }
        Returns: Json
      }
      restore_legacy_dre: { Args: { p_company_id: string }; Returns: Json }
      revert_quote_approval: {
        Args: { p_quote_id: string }
        Returns: Json
      }
      revert_credit_card_bill_payment: {
        Args: { p_transaction_id: string }
        Returns: Json
      }
      revert_financial_import: { Args: { p_import_id: string }; Returns: Json }
      revert_tenant_charge_payment: {
        Args: {
          p_asaas_payment_id: string
          p_company_id: string
          p_status: string
        }
        Returns: Json
      }
      sanitize_public_form_fields: {
        Args: {
          p_enforce_required?: boolean
          p_field_config: Json
          p_fields: Json
        }
        Returns: Json
      }
      save_customer_portal_settings: {
        Args: {
          p_customer_id: string
          p_is_active: boolean
          p_password: string
          p_password_enabled: boolean
          p_permissions: Json
          p_public_sections?: Json
        }
        Returns: Json
      }
      save_domiflix_progress: {
        Args: {
          p_completed?: boolean
          p_duration_seconds?: number
          p_episode_id: string
          p_insert_only?: boolean
          p_progress_seconds?: number
        }
        Returns: {
          company_id: string | null
          completed: boolean
          duration_seconds: number
          episode_id: string
          id: string
          last_progress_at: string | null
          progress_seconds: number
          title_id: string
          user_id: string
          watched_at: string
        }
        SetofOptions: {
          from: "*"
          to: "domiflix_user_progress"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_quote_form_draft: {
        Args: {
          p_company_id: string
          p_expected_revision: number
          p_payload: Json
          p_request_id: string
          p_user_id: string
        }
        Returns: Json
      }
      save_service_cost_composition_from_quote: {
        Args: {
          _hourly_rate: number
          _hours: number
          _resources: Json
          _service_id: string
          _supplies: Json
        }
        Returns: undefined
      }
      schedule_book_service_order: {
        Args: {
          p_ends_at: string
          p_override_justification?: string
          p_resource_id: string
          p_resource_type: string
          p_service_order_id: string
          p_starts_at: string
        }
        Returns: Json
      }
      schedule_book_service_order_plan: {
        Args: {
          p_override_justification?: string
          p_resource_id: string
          p_resource_type: string
          p_schedule_plan: Json
          p_service_order_id: string
          p_starts_at: string
        }
        Returns: Json
      }
      schedule_create_service_order_plan_with_override: {
        Args: {
          p_assignee_user_ids?: string[]
          p_equipment_items?: Json
          p_order: Json
          p_override_justification: string
        }
        Returns: Json
      }
      schedule_create_service_order_with_override: {
        Args: {
          p_assignee_user_ids?: string[]
          p_equipment_items?: Json
          p_order: Json
          p_override_justification: string
        }
        Returns: Json
      }
      schedule_plan_is_valid: { Args: { p_plan: Json }; Returns: boolean }
      schedule_visible_entries_v1: {
        Args: { p_end_date: string; p_start_date: string }
        Returns: { entry: Json }[]
      }
      schedule_visible_entries_v2: {
        Args: {
          p_after_id?: string | null
          p_after_order_number?: number | null
          p_after_scheduled_date?: string | null
          p_after_scheduled_time?: string | null
          p_after_scheduled_time_is_null?: boolean | null
          p_end_date: string
          p_page_size?: number
          p_start_date: string
        }
        Returns: {
          cursor_id: string
          cursor_order_number: number
          cursor_scheduled_date: string
          cursor_scheduled_time: string | null
          cursor_scheduled_time_is_null: boolean
          entry: Json
        }[]
      }
      schedule_weekly_hours_is_valid: {
        Args: { p_value: Json }
        Returns: boolean
      }
      seed_company_catalog: {
        Args: { p_company_id: string; p_language?: string }
        Returns: undefined
      }
      service_order_has_any_assignee: {
        Args: { _service_order_id: string }
        Returns: boolean
      }
      set_admin_lead_assignees: {
        Args: { _lead_id: string; _user_ids: string[] }
        Returns: undefined
      }
      set_customer_labels: {
        Args: { p_customer_id: string; p_label_ids: string[] }
        Returns: undefined
      }
      set_default_dre_layout_profile: {
        Args: { p_company_id: string; p_profile_id: string }
        Returns: Json
      }
      set_default_stock: {
        Args: { p_stock_id: string }
        Returns: {
          company_id: string
          created_at: string
          customer_id: string | null
          id: string
          is_default: boolean
          name: string
          purpose: string
          sort_order: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "stocks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_dre_layout_calculation_sources: {
        Args: { p_calculation_node_id: string; p_macro_node_ids: string[] }
        Returns: undefined
      }
      set_equipment_labels: {
        Args: { p_equipment_id: string; p_label_ids: string[] }
        Returns: undefined
      }
      set_inventory_presence: {
        Args: { p_inventory_id: string; p_stock_ids: string[] }
        Returns: undefined
      }
      set_ponto_pin: {
        Args: { p_employee_id: string; p_pin: string }
        Returns: undefined
      }
      set_stock_access: {
        Args: {
          p_restricted: boolean
          p_stock_id: string
          p_user_ids?: string[]
        }
        Returns: undefined
      }
      set_stock_materials: {
        Args: { p_inventory_ids: string[]; p_stock_id: string }
        Returns: undefined
      }
      set_supplier_labels: {
        Args: { p_label_ids: string[]; p_supplier_id: string }
        Returns: undefined
      }
      storage_folder_company_ok: {
        Args: { object_name: string }
        Returns: boolean
      }
      storage_folder_uuid: { Args: { object_name: string }; Returns: string }
      storage_insert_company_ok: {
        Args: { meta: Json; object_name: string }
        Returns: boolean
      }
      storage_stamp_company_ok: { Args: { meta: Json }; Returns: boolean }
      submit_admin_nps: {
        Args: {
          p_feedback?: string
          p_is_enjoying: boolean
          p_score: number
          p_survey_id: string
        }
        Returns: {
          google_review_url: string
          response_id: string
          should_invite_google: boolean
          survey_id: string
        }[]
      }
      submit_customer_portal_form: {
        Args: {
          p_answers?: Json
          p_fields?: Json
          p_form_id: string
          p_session_token: string
          p_token: string
        }
        Returns: Json
      }
      submit_disc_assessment: {
        Args: {
          p_answers: Json
          p_code: string
          p_locale: string
          p_profile: Json
          p_scores: Json
        }
        Returns: Json
      }
      submit_lead_capture_form: {
        Args: {
          p_answers?: Json
          p_consent: boolean
          p_fields: Json
          p_ip_hash?: string
          p_short_code: string
        }
        Returns: Json
      }
      submit_public_os_rating: {
        Args: {
          p_comment?: string
          p_criteria?: Json
          p_name?: string
          p_nps: number
          p_os_id: string
        }
        Returns: Json
      }
      sync_service_order_budget: {
        Args: { p_items: Json; p_pricing?: Json; p_service_order_id: string }
        Returns: Json
      }
      sync_service_order_scope: {
        Args: { _items: Json; _service_order_id: string }
        Returns: Json
      }
      sync_service_order_scope_with_services: {
        Args: {
          _confirm_response_deletion?: boolean
          _items: Json
          _service_order_id: string
        }
        Returns: Json
      }
      sync_service_order_service_types: {
        Args: { p_service_order_id: string; p_service_type_ids: string[] }
        Returns: Json
      }
      tenant_charge_mirror_classification: {
        Args: { p_charge_id: string; p_company_id: string }
        Returns: {
          contract_id: string
          id: string
          keep_it: boolean
          r_contract: boolean
          r_nfse: boolean
          r_paid: boolean
          r_partial: boolean
          r_quote: boolean
          r_receivable: boolean
          transaction_type: string
        }[]
      }
      tenant_charge_is_superseded_payment: {
        Args: { p_asaas_payment_id: string }
        Returns: boolean
      }
      tenant_charges_without_receivable: {
        Args: { p_company_id: string }
        Returns: Json
      }
      tenant_subscription_allows_access: {
        Args: { _at?: string; _company_id: string }
        Returns: boolean
      }
      time_photo_company_ok: { Args: { object_name: string }; Returns: boolean }
      tombstone_tenant_subscription_if_empty: {
        Args: {
          p_company_id: string
          p_deleted_by: string
          p_subscription_id: string
        }
        Returns: Json
      }
      toggle_blog_post_like: {
        Args: { p_post_id: string; p_session_id: string }
        Returns: Json
      }
      transfer_stock_between: {
        Args: {
          p_client_request_id?: string
          p_from_stock: string
          p_inventory_id: string
          p_notes?: string
          p_qty: number
          p_to_stock: string
        }
        Returns: {
          client_request_id: string | null
          company_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          id: string
          inventory_id: string
          movement_type: string
          notes: string | null
          quantity: number
          related_movement_id: string | null
          service_order_id: string | null
          stock_after: number | null
          stock_before: number | null
          stock_id: string
          supplier_id: string | null
          unit_cost: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "inventory_movements"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      unarchive_tenant_subscription: {
        Args: { p_company_id: string; p_subscription_id: string }
        Returns: Json
      }
      undo_payment_group: {
        Args: { p_payment_group_id: string }
        Returns: {
          already_undone: boolean
          payment_group_id: string
          total_amount: number
          transaction_count: number
        }[]
      }
      unresolve_billing_reminder: {
        Args: { p_transaction_id: string }
        Returns: undefined
      }
      update_customer_email_settings: {
        Args: {
          p_charge_created_enabled: boolean
          p_charge_overdue_enabled: boolean
          p_charge_paid_enabled: boolean
          p_charge_refunded_enabled: boolean
          p_due_reminder_enabled: boolean
          p_enabled: boolean
          p_content_overrides: Json
          p_reminder_days_before: number[]
          p_reply_to_email: string
          p_sender_name: string
          p_template_style: string
        }
        Returns: undefined
      }
      update_customer_stock_item: {
        Args: {
          p_cost_price: number
          p_inventory_id: string
          p_min_quantity: number
          p_name: string
          p_notes: string
          p_sku: string
          p_unit: string
        }
        Returns: {
          archived_at: string | null
          barcode: string | null
          category: string | null
          client_request_id: string | null
          company_id: string
          cost_price: number | null
          created_at: string
          customer_id: string | null
          description: string | null
          fiscal_cest: string | null
          fiscal_cfop_internal: string | null
          fiscal_cfop_interstate: string | null
          fiscal_cofins_cst: string | null
          fiscal_gtin: string | null
          fiscal_ibs_cbs_cst: string | null
          fiscal_icms_code: string | null
          fiscal_ipi_cst: string | null
          fiscal_ncm: string | null
          fiscal_origin: string | null
          fiscal_pis_cst: string | null
          fiscal_tax_unit: string | null
          group_id: string | null
          id: string
          image_url: string | null
          is_pmoc_product: boolean
          is_sellable: boolean
          min_quantity: number | null
          name: string
          notes: string | null
          pmoc_anvisa_registration: string | null
          pmoc_batch_number: string | null
          pmoc_expires_on: string | null
          pmoc_manufactured_on: string | null
          pmoc_manufacturer: string | null
          quantity: number | null
          sale_price: number | null
          sku: string | null
          supplier: string | null
          supplier_id: string | null
          unit: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "inventory"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_dre_layout_profile: {
        Args: { p_description?: string; p_name: string; p_profile_id: string }
        Returns: Json
      }
      update_tenant_charge_local: {
        Args: {
          p_boleto_url: string
          p_charge_id: string
          p_company_id: string
          p_description: string
          p_due_date: string
          p_invoice_url: string
          p_pix_copy_paste: string
          p_status: string
          p_value: number
        }
        Returns: Json
      }
      upsert_compute_catalog: { Args: { p_payload: Json }; Returns: number }
      user_has_permission: {
        Args: { _key: string; _user_id: string }
        Returns: boolean
      }
      validate_dre_layout: { Args: { p_layout_id: string }; Returns: Json }
      validate_public_form_answers: {
        Args: { p_answers: Json; p_form_id: string }
        Returns: Json
      }
      validate_receivable_charge_target: {
        Args: {
          p_company_id: string
          p_customer_id?: string
          p_receivable_id: string
          p_value: number
        }
        Returns: Json
      }
      vault_delete_subscription_card_token: {
        Args: { p_company_id: string }
        Returns: boolean
      }
      vault_delete_tenant_secret: { Args: { p_name: string }; Returns: boolean }
      vault_read_subscription_card_token: {
        Args: { p_company_id: string }
        Returns: string
      }
      vault_read_tenant_secret: { Args: { p_name: string }; Returns: string }
      vault_upsert_subscription_card_token: {
        Args: { p_company_id: string; p_token: string }
        Returns: boolean
      }
      vault_upsert_tenant_secret: {
        Args: { p_name: string; p_secret: string }
        Returns: string
      }
      verify_ponto_pin: {
        Args: { p_employee_id: string; p_pin: string }
        Returns: Json
      }
      whatsapp_assign_proxy: {
        Args: { p_connection_id: string; p_proxy_id: string }
        Returns: {
          assigned_connection_id: string | null
          created_at: string
          host: string
          id: string
          kind: string
          label: string
          last_check_at: string | null
          last_check_ok: boolean | null
          last_error: string | null
          monthly_cost: number | null
          notes: string | null
          port: number
          protocol: string
          region: string | null
          secret_name: string | null
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "whatsapp_proxies"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      whatsapp_begin_scheduled_os_dispatch: {
        Args: { p_company_id: string; p_job_id: string; p_phone: string }
        Returns: string
      }
      whatsapp_begin_send_job_dispatch: {
        Args: { p_company_id: string; p_job_id: string; p_phone: string }
        Returns: string
      }
      whatsapp_can_send: { Args: { p_company_id: string }; Returns: boolean }
      whatsapp_claim_send_jobs: {
        Args: { p_limit?: number; p_orphan_minutes?: number }
        Returns: {
          attempts: number
          company_id: string
          connection_id: string
          created_at: string
          customer_id: string | null
          dedupe_key: string
          defers: number
          dispatch_started_at: string | null
          event_key: string
          id: string
          last_error: string | null
          last_error_code: string | null
          locked_at: string | null
          next_attempt_at: string
          provider: string
          provider_message_id: string | null
          schedule_snapshot_at: string | null
          schedule_snapshot_timing: string | null
          sent_at: string | null
          source_id: string
          source_type: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "whatsapp_send_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      whatsapp_company_timezone: {
        Args: { p_company_id: string }
        Returns: string
      }
      whatsapp_country_dial_code: {
        Args: { p_country_code: string }
        Returns: string
      }
      whatsapp_defer_send_job: {
        Args: {
          p_code: string
          p_company_id: string
          p_job_id: string
          p_message: string
          p_next_attempt_at: string
        }
        Returns: boolean
      }
      whatsapp_enqueue_due_reminders: { Args: never; Returns: number }
      whatsapp_enqueue_scheduled_os_reminder_job: {
        Args: {
          p_company_id: string
          p_customer_id: string
          p_dedupe_key: string
          p_next_attempt_at?: string
          p_scheduled_at: string
          p_source_id: string
          p_timing: string
        }
        Returns: string
      }
      whatsapp_enqueue_scheduled_os_reminders: { Args: never; Returns: number }
      whatsapp_enqueue_transactional_job: {
        Args: {
          p_company_id: string
          p_customer_id: string
          p_dedupe_key: string
          p_event_key: string
          p_next_attempt_at?: string
          p_source_id: string
          p_source_type: string
        }
        Returns: string
      }
      whatsapp_event_window_group: {
        Args: { p_event_key: string }
        Returns: string
      }
      whatsapp_finalize_scheduled_os_reminder: {
        Args: {
          p_company_id: string
          p_job_id: string
          p_next_send_at: string
          p_phone: string
          p_provider_message_id: string
          p_sent_at: string
        }
        Returns: boolean
      }
      whatsapp_finalize_send_job: {
        Args: {
          p_company_id: string
          p_job_id: string
          p_next_send_at: string
          p_phone: string
          p_provider_message_id: string
          p_sent_at: string
        }
        Returns: boolean
      }
      whatsapp_in_send_window: {
        Args: {
          p_at?: string
          p_company_id: string
          p_connection_id: string
          p_event_key: string
        }
        Returns: boolean
      }
      whatsapp_next_window_opening: {
        Args: {
          p_company_id: string
          p_connection_id: string
          p_event_key: string
          p_from?: string
        }
        Returns: string
      }
      whatsapp_normalize_phone: {
        Args: { p_company_id: string; p_raw: string }
        Returns: string
      }
      whatsapp_purge_inbound_keys: { Args: never; Returns: number }
      whatsapp_purge_signals: { Args: never; Returns: number }
      whatsapp_release_proxy: {
        Args: { p_connection_id: string }
        Returns: boolean
      }
      whatsapp_send_window: {
        Args: { p_company_id: string; p_group: string }
        Returns: {
          days: number[]
          end_hour: number
          start_hour: number
        }[]
      }
      whatsapp_validate_scheduled_os_reminder: {
        Args: { p_company_id: string; p_job_id: string; p_phone: string }
        Returns: string
      }
      whatsapp_window_open_offset: {
        Args: { p_connection_id: string }
        Returns: number
      }
    }
    Enums: {
      admin_task_priority: "baixa" | "media" | "alta" | "urgente"
      admin_task_status: "novo" | "em_andamento" | "aguardando" | "resolvido"
      admin_task_type:
        | "chamado"
        | "implantacao"
        | "bug"
        | "financeiro"
        | "melhoria"
        | "follow-up"
        | "cs_checkup"
      app_role:
        | "admin"
        | "gestor"
        | "tecnico"
        | "comercial"
        | "financeiro"
        | "super_admin"
      customer_type: "pf" | "pj"
      lead_status:
        | "lead"
        | "proposta"
        | "negociacao"
        | "fechado_ganho"
        | "fechado_perdido"
      os_status:
        | "agendada"
        | "pendente"
        | "a_caminho"
        | "em_andamento"
        | "concluida"
        | "cancelada"
        | "pausada"
      os_type:
        | "manutencao_preventiva"
        | "manutencao_corretiva"
        | "instalacao"
        | "visita_tecnica"
      transaction_type: "entrada" | "saida"
    }
    CompositeTypes: {
      financial_import_resolved_row: {
        row_number: number | null
        content_key: string | null
        batch_rank: number | null
        existing_count: number | null
        status: string | null
        transaction_date: string | null
        due_date: string | null
        transaction_type: string | null
        description: string | null
        amount: number | null
        signed_amount: number | null
        is_paid: boolean | null
        paid_date: string | null
        notes: string | null
        category_input: string | null
        category_id: string | null
        category_name: string | null
        category_status: string | null
        account_input: string | null
        account_id: string | null
        account_name: string | null
        account_type: string | null
        account_status: string | null
        cost_center_input: string | null
        cost_center_id: string | null
        cost_center_name: string | null
        cost_center_status: string | null
        payment_method_input: string | null
        payment_method: string | null
        payment_method_status: string | null
        counterparty_input: string | null
        customer_id: string | null
        supplier_id: string | null
        counterparty_name: string | null
        counterparty_status: string | null
        is_duplicate: boolean | null
        issues: Json | null
        customer_input: string | null
        customer_name: string | null
        customer_status: string | null
        supplier_input: string | null
        supplier_name: string | null
        supplier_status: string | null
      }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      admin_task_priority: ["baixa", "media", "alta", "urgente"],
      admin_task_status: ["novo", "em_andamento", "aguardando", "resolvido"],
      admin_task_type: [
        "chamado",
        "implantacao",
        "bug",
        "financeiro",
        "melhoria",
        "follow-up",
        "cs_checkup",
      ],
      app_role: [
        "admin",
        "gestor",
        "tecnico",
        "comercial",
        "financeiro",
        "super_admin",
      ],
      customer_type: ["pf", "pj"],
      lead_status: [
        "lead",
        "proposta",
        "negociacao",
        "fechado_ganho",
        "fechado_perdido",
      ],
      os_status: [
        "agendada",
        "pendente",
        "a_caminho",
        "em_andamento",
        "concluida",
        "cancelada",
        "pausada",
      ],
      os_type: [
        "manutencao_preventiva",
        "manutencao_corretiva",
        "instalacao",
        "visita_tecnica",
      ],
      transaction_type: ["entrada", "saida"],
    },
  },
} as const
