import { NextResponse } from "next/server";
import { closePayment, settlePayment, type PaymentStatus } from "@/lib/payments";

export const runtime = "nodejs";
export const maxDuration = 30;

const backToPlans = (payment: PaymentStatus) =>
  new NextResponse(null, { status: 303, headers: { Location: `/subscription?payment=${payment}` } });

/**
 * SSLCommerz posts here from the student's browser (success, fail, cancel) and from its own servers (ipn).
 * Neither carries our session, so nothing posted is trusted: a plan starts only after settlePayment
 * has confirmed the payment with SSLCommerz.
 */
export async function POST(request: Request, { params }: { params: Promise<{ event: string }> }) {
  const { event } = await params;
  if (!["success", "fail", "cancel", "ipn"].includes(event)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  let status: PaymentStatus = event === "fail" ? "failed" : event === "cancel" ? "cancelled" : "pending";
  try {
    const form = await request.formData();
    const field = (name: string) => {
      const value = form.get(name);
      return typeof value === "string" && value.length <= 100 ? value : "";
    };
    const tranId = field("tran_id");
    const valId = field("val_id");
    if (!/^SM[0-9a-f]{24}$/.test(tranId)) {
      return event === "ipn" ? NextResponse.json({ error: "Unknown payment." }, { status: 400 }) : backToPlans(status);
    }

    if (event === "ipn" && field("status") === "FAILED") status = "failed";
    if (event === "ipn" && field("status") === "CANCELLED") status = "cancelled";
    if (status === "failed" || status === "cancelled") await closePayment(tranId, status);
    else if (valId) status = (await settlePayment(tranId, valId)) ?? "failed";
  } catch (error) {
    console.error("Could not process the SSLCommerz response", error);
    if (event === "ipn") return NextResponse.json({ error: "Try again later." }, { status: 503 });
  }
  return event === "ipn" ? NextResponse.json({ status }) : backToPlans(status);
}

/** Someone reopening a return link should land on their plan, not an error. */
export function GET() {
  return new NextResponse(null, { status: 303, headers: { Location: "/subscription" } });
}
