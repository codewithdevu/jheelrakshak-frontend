"use client";

import { NotificationProvider } from "@/components/NotificationProvider";
import { OfficerLayout } from "@/components/OfficerLayout";
import { ProtectedRoute } from "@/components/ProtectedRoute";

const OFFICER_NOTIFICATION_EVENTS = ["complaint.assigned"];

export default function OfficerSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute allowedRoles={["officer"]}>
      <NotificationProvider socketEvents={OFFICER_NOTIFICATION_EVENTS}>
        <OfficerLayout>{children}</OfficerLayout>
      </NotificationProvider>
    </ProtectedRoute>
  );
}
