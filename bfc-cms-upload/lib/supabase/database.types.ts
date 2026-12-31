export type ProfileRole = "user" | "worker" | "admin";
export type RequestedProfileRole = Exclude<ProfileRole, "user">;
export type ComplaintPriority = "low" | "medium" | "high";
export type ComplaintStatus =
  | "pending"
  | "in_progress"
  | "blocked"
  | "resolved"
  | "closed";
export type WorkerReportStatus = "open" | "acknowledged" | "resolved";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          role: ProfileRole;
          requested_role: RequestedProfileRole | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email: string;
          role?: ProfileRole;
          requested_role?: RequestedProfileRole | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          role?: ProfileRole;
          requested_role?: RequestedProfileRole | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      complaints: {
        Row: {
          id: string;
          ticket_number: number;
          user_id: string;
          worker_id: string | null;
          title: string;
          category: string;
          priority: ComplaintPriority;
          description: string;
          attachment_path: string | null;
          status: ComplaintStatus;
          resolution_notes: string | null;
          resolution_image_path: string | null;
          rating: number | null;
          feedback: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          ticket_number?: number;
          user_id: string;
          worker_id?: string | null;
          title: string;
          category: string;
          priority: ComplaintPriority;
          description: string;
          attachment_path?: string | null;
          status?: ComplaintStatus;
          resolution_notes?: string | null;
          resolution_image_path?: string | null;
          rating?: number | null;
          feedback?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          ticket_number?: number;
          user_id?: string;
          worker_id?: string | null;
          title?: string;
          category?: string;
          priority?: ComplaintPriority;
          description?: string;
          attachment_path?: string | null;
          status?: ComplaintStatus;
          resolution_notes?: string | null;
          resolution_image_path?: string | null;
          rating?: number | null;
          feedback?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      complaint_comments: {
        Row: {
          id: string;
          complaint_id: string;
          author_id: string;
          author_name: string;
          author_role: ProfileRole;
          message: string;
          internal: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          complaint_id: string;
          author_id: string;
          author_name: string;
          author_role: ProfileRole;
          message: string;
          internal?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          complaint_id?: string;
          author_id?: string;
          author_name?: string;
          author_role?: ProfileRole;
          message?: string;
          internal?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      worker_reports: {
        Row: {
          id: string;
          worker_id: string;
          complaint_id: string | null;
          issue_type: string;
          description: string;
          status: WorkerReportStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          worker_id: string;
          complaint_id?: string | null;
          issue_type: string;
          description: string;
          status?: WorkerReportStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          worker_id?: string;
          complaint_id?: string | null;
          issue_type?: string;
          description?: string;
          status?: WorkerReportStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      complaint_work_logs: {
        Row: {
          id: string;
          complaint_id: string;
          worker_id: string;
          note: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          complaint_id: string;
          worker_id: string;
          note: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          complaint_id?: string;
          worker_id?: string;
          note?: string;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Complaint = Database["public"]["Tables"]["complaints"]["Row"];
export type WorkerReport = Database["public"]["Tables"]["worker_reports"]["Row"];
export type ComplaintWorkLog =
  Database["public"]["Tables"]["complaint_work_logs"]["Row"];
