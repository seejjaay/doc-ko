import { connection } from "next/server";
import { db } from "@/lib/db";

export default async function Home() {
  await connection();
  const { count, error } = await db().from("doctors").select("*", { count: "exact", head: true });
  return (
    <main>
      <h1>Doc-Ko</h1>
      <p>{error ? "Database unreachable." : `Database connected: ${count} sample doctors.`}</p>
    </main>
  );
}
