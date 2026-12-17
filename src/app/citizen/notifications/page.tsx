"use client";

import { useLanguage } from "@/components/LanguageProvider";
import { NotificationInbox } from "@/components/NotificationInbox";

export default function CitizenNotificationsPage() {
  const { t } = useLanguage();

  return (
    <div className="mx-auto w-full max-w-5xl">
      <NotificationInbox
        subtitle={t.citizen.notificationsSubtitle}
        detailBasePath="/citizen/complaints"
      />
    </div>
  );
}
