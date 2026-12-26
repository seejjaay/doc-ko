import { redirect } from "next/navigation";
import { findDemo, rememberDemo } from "@/lib/demo";
import { PUBLIC_DEMO } from "@/lib/public";

/** Joins another device to an existing demo copy. */
export async function GET(_request: Request, { params }: RouteContext<"/join/[id]">) {
  const { id } = await params;
  const demo = id === PUBLIC_DEMO ? null : await findDemo(id);
  if (demo) await rememberDemo(demo);
  // The sign-in screen forwards anyone already signed in to their own home.
  redirect("/signin");
}
