import { headers } from "next/headers";
import Image from "next/image";
import QRCode from "qrcode";
import { requireDemo } from "@/lib/demo";

export const metadata = { title: "Open on your phone" };

export default async function Phone() {
  const demo = await requireDemo();
  const request = await headers();
  const host = request.get("x-forwarded-host") ?? request.get("host");
  const url = `${request.get("x-forwarded-proto") ?? "https"}://${host}/join/${demo}`;
  const code = await QRCode.toDataURL(url, { width: 480, margin: 2, color: { dark: "#1c2875", light: "#ffffff" } });

  return (
    <>
      <h1>Open on your phone</h1>
      <p className="mt-3">
        Scan this with a phone camera. Both screens then use the same demo copy, so a booking on the phone shows up
        here within a few seconds.
      </p>
      <Image src={code} alt="QR code that opens this demo copy on another device" width={240} height={240} unoptimized className="mt-5 rounded-md" />
      <label className="label mt-5" htmlFor="join-link">Or open this address</label>
      <input id="join-link" className="field" readOnly value={url} />
      <p className="mt-2 text-small">Anyone with this address can see and change your demo copy. It holds sample data only.</p>
    </>
  );
}
