"use client";

import { CitizenNav } from "@/components/CitizenNav";
import { NotificationInbox } from "@/components/NotificationInbox";

export default function CitizenNotificationsPage() {
  return (
    <div className="min-h-screen bg-[#F4F5EF] text-[#123D32]">
      <CitizenNav />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <NotificationInbox
          subtitle="Real-time updates, assignments, and resolution alerts for your reports."
          detailBasePath="/citizen/complaints"
        />
      </main>
    </div>
  );
}
