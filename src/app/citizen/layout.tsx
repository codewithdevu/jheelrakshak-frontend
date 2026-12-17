"use client";

import { CitizenLayout } from "@/components/CitizenLayout";
import { NotificationProvider } from "@/components/NotificationProvider";
import { ProtectedRoute } from "@/components/ProtectedRoute";

const CITIZEN_NOTIFICATION_EVENTS = [
  "complaint.assigned",
  "complaint.manual_review_required",
  "complaint.status_updated",
];

export default function CitizenSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute allowedRoles={["citizen"]}>
      <NotificationProvider socketEvents={CITIZEN_NOTIFICATION_EVENTS}>
        <CitizenLayout>{children}</CitizenLayout>
      </NotificationProvider>
    </ProtectedRoute>
  );
}
