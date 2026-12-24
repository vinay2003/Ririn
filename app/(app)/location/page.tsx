import { createClient } from "@/lib/supabase/server";
import { resolvePersonFromEmail } from "@/lib/author";
import type { SharedLocationRow } from "@/lib/types";
import { LocationView } from "@/components/location/location-view";

export default async function LocationPage() {
  const supabase = await createClient();
  let initialSharedPins: SharedLocationRow[] = [];
  let defaultIdentity: "vinay" | "ririn" = "vinay";

  try {
    const [{ data: userData }, { data }] = await Promise.all([
      supabase.auth.getUser(),
      supabase
        .from("shared_locations")
        .select("*")
        .order("updated_at", { ascending: false }),
    ]);

    defaultIdentity = resolvePersonFromEmail(userData.user?.email);
    if (data) {
      initialSharedPins = data as SharedLocationRow[];
    }
  } catch {
    initialSharedPins = [];
  }

  return (
    <LocationView
      initialSharedPins={initialSharedPins}
      defaultIdentity={defaultIdentity}
    />
  );
}
