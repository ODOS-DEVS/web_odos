import type { Metadata } from "next";
import { BookingDetailView } from "@/components/services/booking-detail-view";

export const metadata: Metadata = { title: "Your booking" };

/**
 * Where the booking flow lands.
 *
 * Creating a booking used to leave the customer on the service page with no
 * acknowledgement at all — and on a by-request service, with an error, because
 * the flow tried to open a checkout for a booking that cannot be paid until
 * the provider accepts it. There was nowhere to send them: the account tab
 * lists bookings but says nothing about what happens next.
 */
export default async function BookingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:py-8">
      <BookingDetailView bookingId={id} />
    </div>
  );
}
