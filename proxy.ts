import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - _vercel (Vercel Speed Insights & Web Analytics scripts/endpoints)
     * - favicon.ico (favicon file)
     * - common static image/font extensions
     */
    "/((?!_next/static|_next/image|_vercel/|favicon.ico|manifest\\.webmanifest|sw\\.js|offline\\.html|icon|apple-icon|opengraph-image|twitter-image|robots\\.txt|sitemap\\.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|webmanifest)$).*)",
  ],
};
