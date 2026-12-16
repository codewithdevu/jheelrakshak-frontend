export const PUBLIC_STATUS_COLORS: Record<string, string> = {
  pending: "#D97706",
  in_progress: "#237C70",
  resolved: "#059669",
};

export const PUBLIC_STATUS_LEGEND = [
  { status: "pending", label: "Pending", color: PUBLIC_STATUS_COLORS.pending },
  {
    status: "in_progress",
    label: "In Progress",
    color: PUBLIC_STATUS_COLORS.in_progress,
  },
  {
    status: "resolved",
    label: "Resolved",
    color: PUBLIC_STATUS_COLORS.resolved,
  },
] as const;

export const GEOGRAPHIC_DISCLAIMER =
  "Prototype demonstration zones are illustrative and are not official Udaipur municipal ward boundaries. Official ward GIS data is pending integration.";

export type PublicMapViewState =
  | { status: "loading"; countLabel: string }
  | { status: "error"; message: string; countLabel: string }
  | {
      status: "empty";
      countLabel: string;
      title: string;
      description: string;
      hasActiveFilters: boolean;
    }
  | { status: "ready"; countLabel: string };

export function formatPublicReportCount(count: number): string {
  return count === 1 ? "1 report" : `${count} reports`;
}

export function resolvePublicMapViewState(params: {
  loading: boolean;
  error: string | null;
  count: number;
  hasActiveFilters: boolean;
}): PublicMapViewState {
  if (params.loading) {
    return {
      status: "loading",
      countLabel: "Loading reports...",
    };
  }

  if (params.error) {
    return {
      status: "error",
      message: params.error,
      countLabel: "Unavailable",
    };
  }

  const countLabel = formatPublicReportCount(params.count);

  if (params.count === 0) {
    return {
      status: "empty",
      countLabel,
      title: "No public complaints found.",
      description: "There are currently no reports matching these filters.",
      hasActiveFilters: params.hasActiveFilters,
    };
  }

  return {
    status: "ready",
    countLabel,
  };
}
