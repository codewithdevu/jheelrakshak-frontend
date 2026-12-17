import {
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
  type TokenStorage,
} from "./tokenStorage.ts";

export function buildSocketAuthPayload(storage?: TokenStorage | null): {
  token: string;
} {
  return { token: getAccessToken(storage) ?? "" };
}

export function isRevokedSocketError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("deactivated") ||
    lower.includes("revoked") ||
    lower.includes("user not found") ||
    lower.includes("authentication required")
  );
}

export function isExpiredSocketError(message: string): boolean {
  const lower = message.toLowerCase();
  return lower.includes("invalid or expired token") || lower.includes("expired");
}

export async function handleSocketAuthFailure(params: {
  message: string;
  refreshTokenFn: () => Promise<string | null>;
  reconnectFn: () => void;
  disconnectFn: () => void;
  onUnrecoverableAuth?: () => void;
  storage?: TokenStorage | null;
}): Promise<"reconnected" | "disconnected" | "ignored"> {
  if (isRevokedSocketError(params.message)) {
    clearAuthTokens(params.storage);
    params.disconnectFn();
    params.onUnrecoverableAuth?.();
    return "disconnected";
  }

  if (isExpiredSocketError(params.message) && getRefreshToken(params.storage)) {
    const nextToken = await params.refreshTokenFn();
    if (nextToken) {
      params.reconnectFn();
      return "reconnected";
    }
    clearAuthTokens(params.storage);
    params.disconnectFn();
    params.onUnrecoverableAuth?.();
    return "disconnected";
  }

  if (isExpiredSocketError(params.message)) {
    clearAuthTokens(params.storage);
    params.disconnectFn();
    params.onUnrecoverableAuth?.();
    return "disconnected";
  }

  return "ignored";
}
