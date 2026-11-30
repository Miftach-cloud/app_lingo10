import { NextResponse } from "next/server";
import { getServerAuthContext } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const auth = await getServerAuthContext();
  if (auth.configured) {
    await auth.supabase.auth.signOut();
  }

  const redirectUrl = new URL("/", request.url);
  return NextResponse.redirect(redirectUrl, { status: 303 });
}
