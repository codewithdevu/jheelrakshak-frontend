"use client";

import { NotificationInbox } from "@/components/NotificationInbox";

export default function OfficerNotificationsPage() {
  return (
    <NotificationInbox
      subtitle="Real-time ward assignments and system alerts."
      detailBasePath="/officer/complaints"
    />
  );
}
