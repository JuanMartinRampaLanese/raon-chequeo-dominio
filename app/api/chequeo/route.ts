import { manejarChequeo } from "@/lib/servicio/manejar-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return manejarChequeo(request);
}
