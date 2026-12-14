export interface AppNotification {
  _id: string;
  recipientId: string;
  complaintId: string;
  title: string;
  message: string;
  type:
    | "complaint_assigned"
    | "status_updated"
    | "manual_review_required"
    | "processing_failed"
    | "system";
  isRead: boolean;
  createdAt: string;
}

export interface OfficerSummary {
  total: number;
  pending: number;
  in_progress: number;
  resolved: number;
  highPriority: number;
}
