import test from "node:test";
import assert from "node:assert/strict";
import {
  applyMarkAllReadSuccess,
  applyMarkReadSuccess,
  createInitialNotificationState,
  createNotificationController,
} from "./notificationState.ts";
import type { AppNotification } from "../types/notification.ts";

const makeNotif = (id: string, isRead = false): AppNotification => ({
  _id: id,
  recipientId: "user-1",
  complaintId: `comp-${id}`,
  title: `Notification ${id}`,
  message: `Details for ${id}`,
  type: "complaint_assigned",
  isRead,
  createdAt: "2026-12-16T00:00:00.000Z",
});

test("1. Mark Read updates shared unreadCount and notification state synchronously after API 200", async () => {
  let listCalls = 0;
  let markReadCalls = 0;
  const controller = createNotificationController({
    list: async () => {
      listCalls++;
      return {
        data: {
          notifications: [makeNotif("n1", false), makeNotif("n2", false)],
          unreadCount: 2,
        },
      };
    },
    markRead: async () => {
      markReadCalls++;
      return { data: { notification: makeNotif("n1", true) } };
    },
    markAllRead: async () => ({ success: true }),
  });

  const snapshots: number[] = [];
  const unsub = controller.subscribe((s) => snapshots.push(s.unreadCount));

  await controller.load();
  assert.equal(listCalls, 1);
  assert.equal(controller.getState().unreadCount, 2);

  // Subsequent SPA navigation load() reuses cached shared state without extra API call
  await controller.load();
  assert.equal(listCalls, 1);

  await controller.markRead("n1");
  assert.equal(markReadCalls, 1);
  assert.equal(controller.getState().unreadCount, 1);
  assert.equal(controller.getState().notifications[0].isRead, true);
  assert.equal(controller.getState().notifications[1].isRead, false);
  assert.equal(snapshots[snapshots.length - 1], 1);

  // Marking already-read item again does not decrement unreadCount below actual count
  const afterDup = applyMarkReadSuccess(controller.getState(), "n1");
  assert.equal(afterDup.unreadCount, 1);

  unsub();
});

test("2. Mark All Read clears unreadCount to 0 and marks all loaded notifications as read", async () => {
  let markAllCalls = 0;
  const controller = createNotificationController({
    list: async () => ({
      data: {
        notifications: [makeNotif("n1", false), makeNotif("n2", false)],
        unreadCount: 3,
      },
    }),
    markRead: async () => ({}),
    markAllRead: async () => {
      markAllCalls++;
      return { success: true };
    },
  });

  await controller.load();
  assert.equal(controller.getState().unreadCount, 3);

  await controller.markAllRead();
  assert.equal(markAllCalls, 1);
  assert.equal(controller.getState().unreadCount, 0);
  assert.equal(
    controller.getState().notifications.every((n) => n.isRead),
    true
  );

  const reducerRes = applyMarkAllReadSuccess({
    ...createInitialNotificationState(),
    notifications: [makeNotif("n3", false)],
    unreadCount: 5,
    hasLoaded: true,
    loading: false,
  });
  assert.equal(reducerRes.unreadCount, 0);
  assert.equal(reducerRes.notifications[0].isRead, true);
});

test("3. Concurrent loads deduplicate API calls and force refresh syncs new real-time arrivals", async () => {
  let fetchCount = 0;
  let items = [makeNotif("n1", false)];

  const controller = createNotificationController({
    list: async () => {
      fetchCount++;
      await new Promise((r) => setTimeout(r, 15));
      return {
        data: {
          notifications: items,
          unreadCount: items.filter((i) => !i.isRead).length,
        },
      };
    },
    markRead: async () => ({}),
    markAllRead: async () => ({}),
  });

  await Promise.all([controller.load(), controller.load()]);
  assert.equal(fetchCount, 1);
  assert.equal(controller.getState().unreadCount, 1);

  // Simulate real-time event triggering force refresh
  items = [makeNotif("n2", false), makeNotif("n1", false)];
  await controller.load({ force: true });
  assert.equal(fetchCount, 2);
  assert.equal(controller.getState().unreadCount, 2);
});

test("4. API failure on load, markRead, and markAllRead preserves unreadCount and surfaces errors safely", async () => {
  let failList = true;
  let unauthorizedCalls = 0;

  const controller = createNotificationController(
    {
      list: async () => {
        if (failList) {
          throw new Error("Network unavailable");
        }
        return {
          data: {
            notifications: [makeNotif("n1", false)],
            unreadCount: 1,
          },
        };
      },
      markRead: async () => {
        throw new Error("Failed to mark read");
      },
      markAllRead: async () => {
        const err = new Error("Session expired") as Error & { status: number };
        err.status = 401;
        throw err;
      },
    },
    () => {
      unauthorizedCalls++;
    }
  );

  await controller.load();
  assert.equal(controller.getState().loading, false);
  assert.equal(controller.getState().error, "Network unavailable");
  assert.equal(controller.getState().hasLoaded, false);

  failList = false;
  await controller.load();
  assert.equal(controller.getState().error, null);
  assert.equal(controller.getState().unreadCount, 1);

  await controller.markRead("n1");
  assert.equal(controller.getState().actionError, "Failed to mark read");
  assert.equal(controller.getState().unreadCount, 1);
  assert.equal(controller.getState().notifications[0].isRead, false);

  await controller.markAllRead();
  assert.equal(unauthorizedCalls, 1);
});
