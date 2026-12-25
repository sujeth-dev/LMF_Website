import { handlePaymentEvent } from "@/lib/payments";

/** Where payment providers report results. */
export async function POST(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const status = await handlePaymentEvent(provider, await request.text(), request.headers.get("x-signature"));
  return new Response(null, { status });
}
