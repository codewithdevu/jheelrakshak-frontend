"use client";

import { useLanguage } from "@/components/LanguageProvider";
import { NotificationInbox } from "@/components/NotificationInbox";

export default function OfficerNotificationsPage() {
  const { t } = useLanguage();

  return (
    <NotificationInbox
      subtitle={t.officer.notificationsSubtitle}
      detailBasePath="/officer/complaints"
    />
  );
}
