// Payment gateways for the pilot: one synchronous checkout, no webhooks and
// no redirect flow — subscribe() charges and trusts the returned status.
import Stripe from "stripe";

export interface PaymentGateway {
  name: "mock" | "stripe";
  charge(
    amountKop: number,
    meta: { userId: string; planId: string; receiptNo: string },
  ): Promise<{ status: "paid" | "failed" }>;
}

// pilot-simplification: mock payment always succeeds
class MockGateway implements PaymentGateway {
  readonly name = "mock" as const;
  async charge(): Promise<{ status: "paid" }> {
    return { status: "paid" };
  }
}

// Stripe test-mode gateway: creates an unconfirmed PaymentIntent and treats
// its successful creation as a paid invoice.
// pilot-simplification: Stripe test mode does not charge a real card.
class StripeTestGateway implements PaymentGateway {
  readonly name = "stripe" as const;
  private readonly client: Stripe;
  private readonly currency: string;

  constructor(secretKey: string, currency: string) {
    this.client = new Stripe(secretKey);
    this.currency = currency;
  }

  // BYN kopecks → EUR cents at the fixed pilot rate 3.4 BYN = 1 EUR:
  // 1 EUR = 340 kop, so EUR cents = kop / 340 * 100 = kop / 3.4
  // (e.g. daypass 2900 kop = 29 BYN ≈ €8.53 → 853 cents).
  // Brief snippet said Math.round(amountKop / 340), which loses the cents
  // factor and would send Stripe 9 (€0.09) instead of 853.
  async charge(amountKop: number, meta: { userId: string; planId: string; receiptNo: string }) {
    try {
      await this.client.paymentIntents.create({
        amount: Math.round(amountKop / 3.4),
        currency: this.currency,
        metadata: { userId: meta.userId, planId: meta.planId, receiptNo: meta.receiptNo },
      });
      return { status: "paid" as const };
    } catch (e) {
      console.error("stripe charge failed", e);
      return { status: "failed" as const };
    }
  }
}

// Recognized env keys: STRIPE_SECRET_KEY (set → Stripe test gateway) and
// STRIPE_CURRENCY; everything else is ignored. A Record keeps this usable with
// the whole process.env object (+ прочее).
export type GatewayEnv = Record<string, string | undefined>;

export function getGateway(env: GatewayEnv): PaymentGateway {
  if (env.STRIPE_SECRET_KEY) {
    return new StripeTestGateway(env.STRIPE_SECRET_KEY, env.STRIPE_CURRENCY ?? "eur");
  }
  return new MockGateway();
}

// Формат WB-YYYYMM-XXXX, XXXX = случайные 4 цифры
// (пилот: проверка уникальности не нужна).
export function newReceiptNo(): string {
  const now = new Date();
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const rand = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
  return `WB-${ym}-${rand}`;
}
