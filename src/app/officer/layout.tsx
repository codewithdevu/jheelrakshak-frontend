"use client";

import { OfficerLayout } from "@/components/OfficerLayout";
import { ProtectedRoute } from "@/components/ProtectedRoute";

export default function OfficerSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute allowedRoles={["officer"]}>
      <OfficerLayout>{children}</OfficerLayout>
    </ProtectedRoute>
  );
}
