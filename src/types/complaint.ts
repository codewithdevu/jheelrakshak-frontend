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

export interface StatusHistoryEntry {
  previousStatus?: ComplaintStatus;
  status: ComplaintStatus;
  updatedBy: string;
  updatedByRole?: "citizen" | "officer" | "admin" | "system";
  note?: string;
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
  statusHistory: StatusHistoryEntry[];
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
