/**
 * How booking a service works, in the order it happens.
 *
 * Numbered because it is a sequence. Every line is something the booking
 * flow actually does — the hold, the 48-hour release, the wallet refund are
 * all taken from what `booking-detail-view` tells a customer at each step —
 * so nothing here promises more than the product keeps.
 */
const STEPS = [
  {
    title: "Choose a provider",
    body: "Compare their past work, packages and prices, and read reviews left by customers who booked through ODOS.",
  },
  {
    title: "Book and pay ODOS",
    body: "Pick a time or ask for a quote. When you pay, the money is held by ODOS, not sent to the provider.",
  },
  {
    title: "Confirm the work is done",
    body: "The provider is paid once you confirm, or 48 hours after they mark the job complete. If it doesn’t go ahead, you’re refunded to your ODOS wallet.",
  },
];

export function BookingExplainer({ className }: { className?: string }) {
  return (
    <section aria-labelledby="booking-explainer-title" className={className}>
      <h2 id="booking-explainer-title" className="text-xl font-semibold tracking-tight sm:text-2xl">
        How booking works
      </h2>
      <ol className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-3 sm:gap-10">
        {STEPS.map((step, index) => (
          <li key={step.title} className="border-t border-line pt-4">
            <p className="text-[13px] font-medium text-muted tabular-nums">Step {index + 1}</p>
            <h3 className="mt-1 text-[15px] font-semibold">{step.title}</h3>
            <p className="mt-2 max-w-[38ch] text-sm leading-6 text-muted">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
