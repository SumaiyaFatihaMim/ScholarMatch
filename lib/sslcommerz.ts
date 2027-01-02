import "server-only";

/**
 * SSLCommerz hosted checkout.
 * Without store keys the app uses SSLCommerz's shared public demo store, so no real money moves.
 * Set SSLCOMMERZ_STORE_ID, SSLCOMMERZ_STORE_PASSWORD and SSLCOMMERZ_LIVE=true to take real payments.
 */
const DEMO_STORE = { id: "testbox", password: "qwerty" };
const TIMEOUT_MS = 15_000;

function getStore() {
  const id = process.env.SSLCOMMERZ_STORE_ID?.trim();
  const password = process.env.SSLCOMMERZ_STORE_PASSWORD?.trim();
  const own = id && password ? { id, password } : null;
  const live = own !== null && process.env.SSLCOMMERZ_LIVE?.trim() === "true";
  return {
    ...(own ?? DEMO_STORE),
    test: !live,
    base: live ? "https://securepay.sslcommerz.com" : "https://sandbox.sslcommerz.com",
  };
}

export const isTestGateway = (): boolean => getStore().test;

type Checkout = {
  tranId: string;
  amount: number;
  currency: string;
  productName: string;
  customer: { name: string; email: string; phone: string };
  /** Site address, used to build the return links. */
  origin: string;
};

/** Opens a checkout session and returns the SSLCommerz page to send the student to. */
export async function createCheckout(checkout: Checkout): Promise<string> {
  const store = getStore();
  // The demo store is shared with other developers, so real student details never go to a test store.
  const customer = store.test
    ? { name: "Test Student", email: "student@example.com", phone: "01700000000" }
    : checkout.customer;
  const returnUrl = (event: string) => `${checkout.origin}/api/payments/sslcommerz/${event}`;
  const response = await fetch(`${store.base}/gwprocess/v4/api.php`, {
    method: "POST",
    body: new URLSearchParams({
      store_id: store.id,
      store_passwd: store.password,
      total_amount: checkout.amount.toFixed(2),
      currency: checkout.currency,
      tran_id: checkout.tranId,
      success_url: returnUrl("success"),
      fail_url: returnUrl("fail"),
      cancel_url: returnUrl("cancel"),
      ipn_url: returnUrl("ipn"),
      product_name: checkout.productName,
      product_category: "Subscription",
      product_profile: "non-physical-goods",
      shipping_method: "NO",
      cus_name: customer.name.slice(0, 50),
      cus_email: customer.email.slice(0, 50),
      cus_phone: customer.phone,
      // Required by SSLCommerz, but plans are digital and we do not collect an address.
      cus_add1: "Not provided",
      cus_city: "Not provided",
      cus_postcode: "0000",
      cus_country: "Bangladesh",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`SSLCommerz returned ${response.status}`);
  const session = (await response.json()) as { status?: string; failedreason?: string; GatewayPageURL?: string };
  if (session.status !== "SUCCESS" || !session.GatewayPageURL) {
    throw new Error(`SSLCommerz refused the session: ${session.failedreason || "no reason given"}`);
  }
  const page = new URL(session.GatewayPageURL);
  if (page.protocol !== "https:" || !page.hostname.endsWith(".sslcommerz.com")) {
    throw new Error("SSLCommerz returned an unexpected checkout address.");
  }
  return page.href;
}

type Validation = {
  status?: string;
  tran_id?: string;
  amount?: string;
  currency_type?: string;
  currency_amount?: string;
  risk_level?: string;
  card_type?: string;
};

/**
 * Asks SSLCommerz directly about a payment. What the browser posts back is never trusted.
 * Returns null when it is not a completed payment for exactly this order.
 */
export async function verifyPayment(
  valId: string,
  order: { tranId: string; amount: number; currency: string },
): Promise<{ risky: boolean; cardType: string | null } | null> {
  const store = getStore();
  const query = new URLSearchParams({
    val_id: valId,
    store_id: store.id,
    store_passwd: store.password,
    v: "1",
    format: "json",
  });
  const response = await fetch(`${store.base}/validator/api/validationserverAPI.php?${query}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`SSLCommerz validation returned ${response.status}`);
  const result = (await response.json()) as Validation;

  const paid = Number(order.currency === "BDT" ? result.amount : result.currency_amount);
  const matches =
    (result.status === "VALID" || result.status === "VALIDATED") &&
    result.tran_id === order.tranId &&
    result.currency_type === order.currency &&
    Math.abs(paid - order.amount) < 0.01;
  if (!matches) return null;
  return { risky: result.risk_level === "1", cardType: result.card_type?.slice(0, 60) || null };
}
