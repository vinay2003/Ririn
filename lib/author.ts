export type CouplePerson = "vinay" | "ririn";

export function resolvePersonFromEmail(email?: string | null): CouplePerson {
  return (email ?? "").toLowerCase() === "wife@untukririn.app"
    ? "ririn"
    : "vinay";
}

export function getAuthorDisplayName(
  createdBy: string | null | undefined,
  vinayId: string | null,
  ririnId: string | null
): CouplePerson | null {
  if (!createdBy) return null;
  if (ririnId && createdBy === ririnId) return "ririn";
  if (vinayId && createdBy === vinayId) return "vinay";
  return null;
}
