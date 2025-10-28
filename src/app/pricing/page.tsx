
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { PricingUI } from '@/components/pricing-ui'; // Assume a new UI component for pricing
import { SubscriptionTier } from '@prisma/client';

export default async function Pricing() {
  const session = await getServerSession(authOptions);
  const subscriptionTier = session?.user?.subscriptionTier || SubscriptionTier.FREE;

  return <PricingUI subscriptionTier={subscriptionTier} />;
}
