import { LoginForm } from "@/components/login-form";
import { getSafeRedirectPath } from "@/lib/security";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;
  const nextPath = getSafeRedirectPath(rawNext);
  return <LoginForm nextPath={nextPath} />;
}
