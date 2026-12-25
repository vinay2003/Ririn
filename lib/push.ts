import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { createClient } from "@/lib/supabase/server";
import { isAllowedPushEndpoint } from "@/lib/security";

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export function isWebPushConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
      process.env.VAPID_PRIVATE_KEY
  );
}

function configureWebPush(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;

  const subject =
    process.env.VAPID_SUBJECT || "mailto:husband@untukririn.app";
  setVapidDetails(subject, pub, priv);
  return true;
}

/**
 * Sends a signed Web Push notification to all saved subscriptions matching `targetPerson`.
 * Gracefully no-ops when VAPID env vars are not yet configured, and auto-cleans expired 404/410 endpoints.
 */
export async function sendPushToPerson(
  targetPerson: "vinay" | "ririn",
  payload: PushPayload
): Promise<{ sent: number; configured: boolean }> {
  if (!configureWebPush()) {
    return { sent: 0, configured: false };
  }

  try {
    const supabase = await createClient();
    const { data: subs } = await supabase
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("person_key", targetPerson);

    if (!subs || subs.length === 0) {
      return { sent: 0, configured: true };
    }

    const bodyJson = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url ?? "/",
      tag: payload.tag ?? "untuk-ririn",
    });

    let sent = 0;
    const expiredIds: string[] = [];

    await Promise.all(
      subs.map(async (sub) => {
        if (!isAllowedPushEndpoint(sub.endpoint)) {
          expiredIds.push(sub.id);
          return;
        }
        try {
          await sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            bodyJson
          );
          sent += 1;
        } catch (err) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            expiredIds.push(sub.id);
          }
        }
      })
    );

    if (expiredIds.length > 0) {
      await supabase
        .from("push_subscriptions")
        .delete()
        .in("id", expiredIds);
    }

    return { sent, configured: true };
  } catch {
    return { sent: 0, configured: true };
  }
}
