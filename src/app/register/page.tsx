"use client";

import { AuthFlipCard } from "@/components/AuthFlipCard";
import { useAuth } from "@/components/AuthProvider";
import { GuestOnlyRoute } from "@/components/GuestOnlyRoute";

export default function RegisterPage() {
  const { authGeneration } = useAuth();
  return (
    <GuestOnlyRoute>
      <AuthFlipCard key={authGeneration} initialMode="register" />
    </GuestOnlyRoute>
  );
}
