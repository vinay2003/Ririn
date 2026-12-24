import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolvePersonFromEmail } from "@/lib/author";
import { sendPushToPerson } from "@/lib/push";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const personKey = resolvePersonFromEmail(user.email);
  const res = await sendPushToPerson(personKey, {
    title: "Untuk Ririn 💛",
    body: "Lock-screen notifications are working perfectly, sayang!",
    url: "/",
    tag: "test-push",
  });

  if (!res.configured) {
    return NextResponse.json(
      { error: "VAPID keys are not configured yet on the server." },
      { status: 503 }
    );
  }

  return NextResponse.json({ ok: true, sent: res.sent });
}
