-- A hiker can cancel a downpayment booking before check-in. The downpayment
-- is not refunded; the booking and its receipts are kept.
-- AlterEnum
ALTER TYPE "BookingStatus" ADD VALUE 'CANCELLED';

-- AlterTable
ALTER TABLE "bookings" ADD COLUMN "cancelledAt" TIMESTAMP(3);
