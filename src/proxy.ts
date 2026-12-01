import { NextResponse, type NextRequest } from "next/server";
// Retired interview APIs cannot trigger legacy provider calls.
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/sessions")) {
    return NextResponse.json({ code: "FEATURE_RETIRED", error: "Simulasi interview telah diganti dengan pembelajaran Mandarin. Buka /learn." }, { status: 410 });
  }
  return NextResponse.next();
}
export const config = { matcher: ["/api/sessions/:path*"] };
