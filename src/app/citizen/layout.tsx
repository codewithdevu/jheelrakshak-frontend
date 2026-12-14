"use client";

import { ProtectedRoute } from "@/components/ProtectedRoute";

export default function CitizenSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ProtectedRoute allowedRoles={["citizen"]}>{children}</ProtectedRoute>;
}
