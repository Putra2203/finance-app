
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {

  "public": {
          Tables: {
            "audit_logs": {
                  Row: {
                    "action": string,"created_at": string,"id": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"created_at"?: string,"id"?: never,"user_id": string
                  }
                  Update: {
                    "action"?: string,"created_at"?: string,"id"?: never,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"budget_categories": {
                  Row: {
                    "budget_id": string,"category_id": string,"limit_idr": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "budget_id": string,"category_id": string,"limit_idr": number,"user_id": string
                  }
                  Update: {
                    "budget_id"?: string,"category_id"?: string,"limit_idr"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "budget_categories_user_id_budget_id_fkey"
      columns: ["user_id","budget_id"]
isOneToOne: false
      referencedRelation: "budgets"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "budget_categories_user_id_category_id_fkey"
      columns: ["user_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "budget_categories_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"budget_reservations": {
                  Row: {
                    "amount_idr": number,"budget_included": boolean,"cancelled_on": string | null,"created_on": string,"due_on": string,"id": string,"name": string,"payment_group_id": string | null,"payment_id": string | null,"payment_linked_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_idr": number,"budget_included": boolean,"cancelled_on"?: string | null,"created_on": string,"due_on": string,"id"?: string,"name": string,"payment_group_id"?: string | null,"payment_id"?: string | null,"payment_linked_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "amount_idr"?: number,"budget_included"?: boolean,"cancelled_on"?: string | null,"created_on"?: string,"due_on"?: string,"id"?: string,"name"?: string,"payment_group_id"?: string | null,"payment_id"?: string | null,"payment_linked_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "budget_reservations_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "budget_reservations_user_id_payment_id_fkey"
      columns: ["user_id","payment_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"budgets": {
                  Row: {
                    "category_threshold": number,"cycle": string,"cycle_since": string | null,"daily_threshold": number,"effective_on": string,"id": string,"limit_idr": number,"minimum_cash_idr": number,"monthly_threshold": number,"payday": number | null,"rollover": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_threshold": number,"cycle": string,"cycle_since"?: string | null,"daily_threshold": number,"effective_on": string,"id"?: string,"limit_idr": number,"minimum_cash_idr": number,"monthly_threshold": number,"payday"?: number | null,"rollover": boolean,"user_id": string
                  }
                  Update: {
                    "category_threshold"?: number,"cycle"?: string,"cycle_since"?: string | null,"daily_threshold"?: number,"effective_on"?: string,"id"?: string,"limit_idr"?: number,"minimum_cash_idr"?: number,"monthly_threshold"?: number,"payday"?: number | null,"rollover"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "budgets_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"id": string,"kind": Database["public"]['Enums']["ledger_account_kind"],"name": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["ledger_account_kind"],"name": string,"user_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["ledger_account_kind"],"name"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"command_keys": {
                  Row: {
                    "created_at": string,"key": string,"operation": string,"request_hash": string,"result": NonNullable<Json>,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"key": string,"operation": string,"request_hash": string,"result": NonNullable<Json>,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"key"?: string,"operation"?: string,"request_hash"?: string,"result"?: NonNullable<Json>,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "command_keys_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"financial_goals": {
                  Row: {
                    "archived_at": string | null,"completed_at": string | null,"contribution": number,"coverage": number | null,"created_at": string,"dedicated_wallet": string | null,"description": string,"essential": number | null,"formula": boolean,"id": string,"include_emergency": boolean,"kind": string,"measurement": string,"milestones": (number)[],"name": string,"primary": boolean,"priority": number,"status": string,"target": number,"target_date": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"completed_at"?: string | null,"contribution": number,"coverage"?: number | null,"created_at"?: string,"dedicated_wallet"?: string | null,"description": string,"essential"?: number | null,"formula"?: boolean,"id"?: string,"include_emergency"?: boolean,"kind": string,"measurement": string,"milestones"?: (number)[],"name": string,"primary"?: boolean,"priority": number,"status"?: string,"target": number,"target_date"?: string | null,"user_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"completed_at"?: string | null,"contribution"?: number,"coverage"?: number | null,"created_at"?: string,"dedicated_wallet"?: string | null,"description"?: string,"essential"?: number | null,"formula"?: boolean,"id"?: string,"include_emergency"?: boolean,"kind"?: string,"measurement"?: string,"milestones"?: (number)[],"name"?: string,"primary"?: boolean,"priority"?: number,"status"?: string,"target"?: number,"target_date"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "financial_goals_user_id_dedicated_wallet_fkey"
      columns: ["user_id","dedicated_wallet"]
isOneToOne: false
      referencedRelation: "wallets"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "financial_goals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"financial_settings": {
                  Row: {
                    "bonus_frequency": number,"currency": string,"emergency_target_idr": number,"living_budget_idr": number,"locale": string,"maximum_bonus_idr": number,"onboarding_completed_at": string | null,"onboarding_step": number,"opening_money_idr": number,"payday": number | null,"proposed_savings_idr": number,"salary_idr": number,"theme": string,"timezone": string,"transport_budget_idr": number,"updated_at": string,"user_id": string,"wallet_opening_confirmed_at": string | null,"wealth_target_idr": number
                  }
                  ComputedFields: never
                  Insert: {
                    "bonus_frequency"?: number,"currency"?: string,"emergency_target_idr"?: number,"living_budget_idr"?: number,"locale"?: string,"maximum_bonus_idr"?: number,"onboarding_completed_at"?: string | null,"onboarding_step"?: number,"opening_money_idr"?: number,"payday"?: number | null,"proposed_savings_idr"?: number,"salary_idr"?: number,"theme"?: string,"timezone"?: string,"transport_budget_idr"?: number,"updated_at"?: string,"user_id": string,"wallet_opening_confirmed_at"?: string | null,"wealth_target_idr"?: number
                  }
                  Update: {
                    "bonus_frequency"?: number,"currency"?: string,"emergency_target_idr"?: number,"living_budget_idr"?: number,"locale"?: string,"maximum_bonus_idr"?: number,"onboarding_completed_at"?: string | null,"onboarding_step"?: number,"opening_money_idr"?: number,"payday"?: number | null,"proposed_savings_idr"?: number,"salary_idr"?: number,"theme"?: string,"timezone"?: string,"transport_budget_idr"?: number,"updated_at"?: string,"user_id"?: string,"wallet_opening_confirmed_at"?: string | null,"wealth_target_idr"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "financial_settings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"goal_contributions": {
                  Row: {
                    "amount": number,"created_at": string,"goal_id": string,"id": string,"posting_group": string | null,"source_wallet_id": string | null,"user_id": string,"wallet_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"goal_id": string,"id"?: string,"posting_group"?: string | null,"source_wallet_id"?: string | null,"user_id": string,"wallet_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"goal_id"?: string,"id"?: string,"posting_group"?: string | null,"source_wallet_id"?: string | null,"user_id"?: string,"wallet_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goal_contributions_user_id_goal_id_fkey"
      columns: ["user_id","goal_id"]
isOneToOne: false
      referencedRelation: "financial_goals"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "goal_contributions_user_id_posting_group_fkey"
      columns: ["user_id","posting_group"]
isOneToOne: true
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "goal_contributions_user_id_source_wallet_id_fkey"
      columns: ["user_id","source_wallet_id"]
isOneToOne: false
      referencedRelation: "wallets"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "goal_contributions_user_id_wallet_id_fkey"
      columns: ["user_id","wallet_id"]
isOneToOne: false
      referencedRelation: "wallets"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"goal_milestone_events": {
                  Row: {
                    "amount": number,"first_reached_at": string,"goal_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"first_reached_at"?: string,"goal_id": string,"user_id": string
                  }
                  Update: {
                    "amount"?: number,"first_reached_at"?: string,"goal_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goal_milestone_events_user_id_goal_id_fkey"
      columns: ["user_id","goal_id"]
isOneToOne: false
      referencedRelation: "financial_goals"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"goal_projection_settings": {
                  Row: {
                    "assumptions": NonNullable<Json>,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assumptions": NonNullable<Json>,"user_id": string
                  }
                  Update: {
                    "assumptions"?: NonNullable<Json>,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goal_projection_settings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"goal_wallets": {
                  Row: {
                    "goal_id": string,"user_id": string,"wallet_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "goal_id": string,"user_id": string,"wallet_id": string
                  }
                  Update: {
                    "goal_id"?: string,"user_id"?: string,"wallet_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goal_wallets_user_id_goal_id_fkey"
      columns: ["user_id","goal_id"]
isOneToOne: false
      referencedRelation: "financial_goals"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "goal_wallets_user_id_wallet_id_fkey"
      columns: ["user_id","wallet_id"]
isOneToOne: false
      referencedRelation: "wallets"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"ledger_accounts": {
                  Row: {
                    "id": string,"kind": Database["public"]['Enums']["ledger_account_kind"],"system_role": Database["public"]['Enums']["ledger_account_kind"] | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"kind": Database["public"]['Enums']["ledger_account_kind"],"system_role"?: Database["public"]['Enums']["ledger_account_kind"] | null,"user_id": string
                  }
                  Update: {
                    "id"?: string,"kind"?: Database["public"]['Enums']["ledger_account_kind"],"system_role"?: Database["public"]['Enums']["ledger_account_kind"] | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ledger_accounts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"ledger_entries": {
                  Row: {
                    "account_id": string,"amount_idr": number,"transaction_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"amount_idr": number,"transaction_id": string,"user_id": string
                  }
                  Update: {
                    "account_id"?: string,"amount_idr"?: number,"transaction_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ledger_entries_user_id_account_id_fkey"
      columns: ["user_id","account_id"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "ledger_entries_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "ledger_entries_user_id_transaction_id_fkey"
      columns: ["user_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"state": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"state"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"state"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [

                  ]
                },"transaction_sources": {
                  Row: {
                    "created_at": string,"details": NonNullable<Json>,"fingerprint": string | null,"id": string,"kind": string,"mailbox_subject": string | null,"message_id": string | null,"parser_version": string | null,"provider": string | null,"reason": string | null,"status": string,"strong_key": string | null,"transaction_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: NonNullable<Json>,"fingerprint"?: string | null,"id"?: string,"kind": string,"mailbox_subject"?: string | null,"message_id"?: string | null,"parser_version"?: string | null,"provider"?: string | null,"reason"?: string | null,"status"?: string,"strong_key"?: string | null,"transaction_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"details"?: NonNullable<Json>,"fingerprint"?: string | null,"id"?: string,"kind"?: string,"mailbox_subject"?: string | null,"message_id"?: string | null,"parser_version"?: string | null,"provider"?: string | null,"reason"?: string | null,"status"?: string,"strong_key"?: string | null,"transaction_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transaction_sources_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "transaction_sources_user_id_transaction_id_fkey"
      columns: ["user_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "amount_idr": number,"category_id": string | null,"description": string,"effective_at": string,"fee_for_id": string | null,"group_id": string,"id": string,"note": string,"origin": string,"purpose": string,"recorded_at": string,"replaces_id": string | null,"reverses_id": string | null,"to_wallet_id": string | null,"type": Database["public"]['Enums']["ledger_transaction_type"],"user_id": string,"wallet_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_idr": number,"category_id"?: string | null,"description"?: string,"effective_at": string,"fee_for_id"?: string | null,"group_id": string,"id"?: string,"note"?: string,"origin"?: string,"purpose"?: string,"recorded_at"?: string,"replaces_id"?: string | null,"reverses_id"?: string | null,"to_wallet_id"?: string | null,"type": Database["public"]['Enums']["ledger_transaction_type"],"user_id": string,"wallet_id": string
                  }
                  Update: {
                    "amount_idr"?: number,"category_id"?: string | null,"description"?: string,"effective_at"?: string,"fee_for_id"?: string | null,"group_id"?: string,"id"?: string,"note"?: string,"origin"?: string,"purpose"?: string,"recorded_at"?: string,"replaces_id"?: string | null,"reverses_id"?: string | null,"to_wallet_id"?: string | null,"type"?: Database["public"]['Enums']["ledger_transaction_type"],"user_id"?: string,"wallet_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_user_id_category_id_fkey"
      columns: ["user_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_user_id_fee_for_id_fkey"
      columns: ["user_id","fee_for_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "transactions_user_id_group_id_fkey"
      columns: ["user_id","group_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_user_id_replaces_id_fkey"
      columns: ["user_id","replaces_id"]
isOneToOne: true
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_user_id_reverses_id_fkey"
      columns: ["user_id","reverses_id"]
isOneToOne: true
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_user_id_to_wallet_id_fkey"
      columns: ["user_id","to_wallet_id"]
isOneToOne: false
      referencedRelation: "wallets"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_user_id_wallet_id_fkey"
      columns: ["user_id","wallet_id"]
isOneToOne: false
      referencedRelation: "wallets"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"wallet_reconciliations": {
                  Row: {
                    "adjustment_id": string | null,"expected_idr": number,"id": string,"observed_at": string,"observed_idr": number,"recorded_at": string,"user_id": string,"wallet_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adjustment_id"?: string | null,"expected_idr": number,"id"?: string,"observed_at": string,"observed_idr": number,"recorded_at"?: string,"user_id": string,"wallet_id": string
                  }
                  Update: {
                    "adjustment_id"?: string | null,"expected_idr"?: number,"id"?: string,"observed_at"?: string,"observed_idr"?: number,"recorded_at"?: string,"user_id"?: string,"wallet_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wallet_reconciliations_user_id_adjustment_id_fkey"
      columns: ["user_id","adjustment_id"]
isOneToOne: true
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "wallet_reconciliations_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "wallet_reconciliations_user_id_wallet_id_fkey"
      columns: ["user_id","wallet_id"]
isOneToOne: false
      referencedRelation: "wallets"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"wallets": {
                  Row: {
                    "account_id": string,"archived_at": string | null,"created_at": string,"id": string,"name": string,"opened_at": string | null,"protected": boolean,"type": Database["public"]['Enums']["wallet_type"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"archived_at"?: string | null,"created_at"?: string,"id"?: string,"name": string,"opened_at"?: string | null,"protected"?: boolean,"type": Database["public"]['Enums']["wallet_type"],"user_id": string
                  }
                  Update: {
                    "account_id"?: string,"archived_at"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"opened_at"?: string | null,"protected"?: boolean,"type"?: Database["public"]['Enums']["wallet_type"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wallets_user_id_account_id_fkey"
      columns: ["user_id","account_id"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "wallets_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "budget_command":
{ Args: { "command_key": string,"operation": string,"payload": Json }; Returns: Json
                           },
"budget_snapshot":
{ Args: { "requested_on"?: string }; Returns: Json
                           },
"get_my_account":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"gmail_owner":
{ Args: { "operation": string,"payload"?: Json }; Returns: Json
                           },
"gmail_worker":
{ Args: { "operation": string,"owner_id": string,"payload"?: Json }; Returns: Json
                           },
"goal_command":
{ Args: { "command_key": string,"operation": string,"payload": Json }; Returns: Json
                           },
"ledger_command":
{ Args: { "command_key": string,"operation": string,"payload": Json }; Returns: Json
                           },
"ledger_read":
{ Args: { "parameters"?: Json,"view_name": string }; Returns: Json
                           },
"notification_owner":
{ Args: { "operation": string,"payload"?: Json }; Returns: Json
                           },
"notification_worker":
{ Args: { "operation": string,"payload"?: Json }; Returns: Json
                           },
"record_my_auth_event":
{ Args: { "event": string }; Returns: undefined
                           },
"save_my_onboarding":
{ Args: { "changes": Json,"complete"?: boolean,"next_step": number }; Returns: Json
                           },
"save_my_settings":
{ Args: { "changes": Json }; Returns: Json
                           },
"wealth_snapshot":
{ Args: { "before_at"?: string,"before_id"?: string,"goal_detail"?: string,"requested_on"?: string }; Returns: Json
                           }
          }
          Enums: {
            "ledger_account_kind": "ASSET"|"LIABILITY"|"INCOME"|"EXPENSE"|"EQUITY","ledger_transaction_type": "INCOME"|"EXPENSE"|"TRANSFER"|"REFUND"|"FEE"|"ADJUSTMENT","wallet_type": "BANK"|"E_WALLET"|"CASH"|"SAVINGS"|"INVESTMENT"|"LIABILITY"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "ledger_account_kind": ["ASSET", "LIABILITY", "INCOME", "EXPENSE", "EQUITY"],"ledger_transaction_type": ["INCOME", "EXPENSE", "TRANSFER", "REFUND", "FEE", "ADJUSTMENT"],"wallet_type": ["BANK", "E_WALLET", "CASH", "SAVINGS", "INVESTMENT", "LIABILITY"]
          }
        }
} as const
