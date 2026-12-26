export const COMPLAINT_CATEGORIES = [
  "Garbage Dumping",
  "Sewage Overflow",
  "Water Pollution",
  "Plastic Waste",
  "Illegal Encroachment",
  "Drainage Problem",
  "Other Environmental Issues",
] as const;

export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];
export type ComplaintStatus = "pending" | "in_progress" | "resolved";
export type AssignmentStatus = "unassigned" | "assigned" | "manual_review";
export type ProcessingStatus = "queued" | "processing" | "completed" | "failed";
export type ManualReviewCode =
  | "no_wards_configured"
  | "all_wards_inactive"
  | "outside_jurisdiction"
  | "ward_lookup_error"
  | "demo_fallback"
  | "no_assigned_officer"
  | "awaiting_manual_review";

export interface StatusHistoryEntry {
  previousStatus?: ComplaintStatus;
  status: ComplaintStatus;
  updatedBy: string;
  updatedByRole?: "citizen" | "officer" | "admin" | "system";
  note?: string;
  timestamp: string;
}

export interface ProcessingHistoryEntry {
  step: string;
  status: "success" | "failed" | "skipped";
  message?: string;
  timestamp: string;
}

export interface Complaint {
  _id: string;
  complaintId: string;
  citizenId: string;
  category: ComplaintCategory;
  description: string;
  beforeImage: string;
  beforeImagePublicId: string;
  afterImage?: string;
  resolutionNotes?: string;
  location: {
    type: "Point";
    coordinates: [number, number]; // [longitude, latitude]
  };
  status: ComplaintStatus;
  priority: "low" | "medium" | "high" | "critical";
  wardId?: string | null;
  wardName?: string | null;
  wardCode?: string | null;
  assignedOfficer?: string | null;
  assignedOfficerName?: string | null;
  assignedOfficerEmail?: string | null;
  assignedAt?: string | null;
  assignmentStatus?: AssignmentStatus;
  processingStatus?: ProcessingStatus;
  requiresManualAssignment?: boolean;
  manualReviewReason?: string | null;
  manualReviewCode?: ManualReviewCode | null;
  isOutsideJurisdiction?: boolean;
  isDemoWardFallback?: boolean;
  isDemoZone?: boolean;
  isPotentialDuplicate?: boolean;
  statusHistory: StatusHistoryEntry[];
  processingHistory?: ProcessingHistoryEntry[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  resolvedBy?: string | null;
}

export interface ComplaintSummary {
  total: number;
  pending: number;
  in_progress: number;
  resolved: number;
}
