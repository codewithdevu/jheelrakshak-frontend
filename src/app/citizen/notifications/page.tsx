"use client";

import { CitizenNav } from "@/components/CitizenNav";
import { useLanguage } from "@/components/LanguageProvider";
import { NotificationInbox } from "@/components/NotificationInbox";

export default function CitizenNotificationsPage() {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen bg-[#F6F4EE] text-[#0F382F]">
      <CitizenNav />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <NotificationInbox
          subtitle={t.citizen.notificationsSubtitle}
          detailBasePath="/citizen/complaints"
        />
      </main>
    </div>
  );
}
