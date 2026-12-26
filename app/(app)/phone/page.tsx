import { headers } from "next/headers";
import Image from "next/image";
import QRCode from "qrcode";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Open on your phone" };

export default async function Phone() {
  const { demo } = await requireUser();
  const request = await headers();
  const host = request.get("x-forwarded-host") ?? request.get("host");
  const url = `${request.get("x-forwarded-proto") ?? "https"}://${host}/join/${demo}`;
  const code = await QRCode.toDataURL(url, { width: 480, margin: 2, color: { dark: "#0e1f45", light: "#ffffff" } });

  return (
    <>
      <PageHead title="Open on your phone" back={{ href: "/account", label: "account" }} />
      <p>
        Scan this first, then sign in on that phone. Both devices then use the same demo copy, so a booking on the phone
        shows up here within a few seconds.
      </p>
      <Image src={code} alt="QR code that opens this demo copy on another device" width={240} height={240} unoptimized className="mt-5 rounded-2xl border border-line" />
      <label className="label mt-6" htmlFor="join-link">Or open this address</label>
      <input id="join-link" className="field" readOnly value={url} />
      <p className="mt-2 text-small text-muted">Anyone with this address can see and change your demo copy. It holds sample data only.</p>
    </>
  );
}
