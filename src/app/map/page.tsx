"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { PublicHeader } from "@/components/PublicHeader";
import { LakeMapExplorer } from "@/components/map/LakeMapExplorer";

export default function PublicMapPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  const shouldRedirectCitizen =
    !isLoading && isAuthenticated && user?.role === "citizen";

  useEffect(() => {
    if (shouldRedirectCitizen) {
      router.replace("/citizen/map");
    }
  }, [shouldRedirectCitizen, router]);

  if (shouldRedirectCitizen) {
    return <div className="min-h-screen bg-[#F7F8F3]" aria-busy="true" />;
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#F7F8F3] text-[#123C3A]">
      <PublicHeader activeRoute="/map" />

      <main className="flex-1 px-2 pb-3 pt-2 sm:px-4 sm:pb-4">
        <LakeMapExplorer />
      </main>
    </div>
  );
}
