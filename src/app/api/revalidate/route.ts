import { revalidatePath } from "next/cache";
import { serverClient } from "@/lib/supabase";

/** Called by the admin after a save so the public page updates at once. */
export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  const db = token ? serverClient(token) : null;
  const { data } = db ? await db.rpc("is_admin") : { data: false };
  if (data !== true) return Response.json({ error: "Not allowed" }, { status: 403 });
  revalidatePath("/", "layout");
  return Response.json({ ok: true });
}
