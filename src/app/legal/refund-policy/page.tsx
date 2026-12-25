import { LegalPage } from "../LegalPage";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Refund Policy",
  description: "How to request refunds for paid Palama subscriptions.",
  path: "/legal/refund-policy",
});

export default function RefundPolicyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Refund Policy"
      intro="This policy explains how to request a refund for a paid Palama subscription. It governs refund requests if another refund statement in our Terms of Use conflicts with it, while preserving any mandatory consumer rights."
      direction="ltr"
      effectiveDate="Effective date: December 25, 2026"
      sections={[
        {
          title: "1. Scope",
          paragraphs: [
            "This policy applies to payments for Palama subscriptions, including initial subscription payments and renewals. Plan prices and features are shown before purchase.",
            "Payments, taxes, and subscriptions are processed through Paddle, which may appear as the merchant of record on your receipt. You can submit refund requests through Paddle or contact us for help.",
          ],
        },
        {
          title: "2. Full refunds within 7 days",
          paragraphs: [
            "You may request a full refund of any subscription payment within seven calendar days of the date it was charged. We will not deduct the value of usage during those seven days.",
            "The seven-day period starts on the date of each charge, including a renewal charge. Submit your request within that period to receive the full-refund guarantee in this section.",
          ],
        },
        {
          title: "3. Requests after 7 days",
          paragraphs: [
            "For a request made after the seven-day period, we calculate a partial refund by subtracting the value of actual usage from the current payment and refunding any remaining balance. Usage is valued using the rates shown at purchase. We do not charge an administrative fee.",
            "If no published usage rate applies to your plan, we will not deduct an unspecified amount. We do not apply undisclosed or estimated deductions.",
          ],
        },
        {
          title: "4. Subscription cancellation",
          paragraphs: [
            "Turning off automatic renewal prevents future charges but does not automatically submit a refund request. To request a refund for a current payment, follow the steps below. You can manage your subscription through the subscription link in your Paddle receipt or through Paddle's customer portal.",
          ],
        },
        {
          title: "5. Service issues, incorrect charges, and legal rights",
          paragraphs: [
            "If a persistent material issue prevents you from accessing the service, or you see a duplicate or unauthorized charge, contact us or Paddle promptly so we can review it under applicable law and payment terms.",
            "The seven-day guarantee does not limit any withdrawal or refund right that gives you a longer period or greater protection under local law. Mandatory legal rights prevail over this policy. Paddle may also review other requests under its own refund policy.",
          ],
        },
        {
          title: "6. How to request a refund",
          paragraphs: [
            "Use the support or transaction-management link in your Paddle receipt, or visit paddle.net and select Request refund. Include the email used for the purchase and your order number if available, and briefly explain your request. Do not send your full card number or security code.",
            "Approved refunds are sent to the original payment method where possible. The time it takes to appear depends on Paddle, your bank, or your payment provider.",
          ],
        },
      ]}
    />
  );
}
