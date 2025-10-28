
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { loadStripe } from '@stripe/stripe-js';
import { SubscriptionTier } from '@prisma/client';

interface PricingUIProps {
  subscriptionTier: SubscriptionTier;
}

export function PricingUI({ subscriptionTier }: PricingUIProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUpgrade = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ priceId: 'price_1PQR7oRxR98qnGfuHjC9p1yK' }), // Replace with your actual price ID
      });

      const { sessionId } = await res.json();

      const stripe = await loadStripe(
        process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY as string
      );

      if (stripe) {
        await stripe.redirectToCheckout({ sessionId });
      }
    } catch (err) {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='flex flex-col items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900'>
      <div className='w-full max-w-4xl mx-auto py-12 md:py-16'>
        <div className='text-center space-y-4'>
          <h1 className='text-3xl md:text-4xl font-bold'>Pricing</h1>
          <p className='text-gray-500 dark:text-gray-400'>
            Choose the plan that's right for you.
          </p>
        </div>
        {error && <p className='text-red-500 text-center mt-4'>{error}</p>}
        <div className='grid grid-cols-1 md:grid-cols-2 gap-8 mt-12'>
          <Card>
            <CardHeader>
              <CardTitle>Free</CardTitle>
              <CardDescription>
                For personal use and small projects.
              </CardDescription>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div className='space-y-2'>
                <h3 className='text-2xl font-bold'>$0/mo</h3>
                <p className='text-gray-500 dark:text-gray-400'>
                  Get started with the basics.
                </p>
              </div>
              <ul className='space-y-2 text-sm text-gray-500 dark:text-gray-400'>
                <li>Up to 10 CSV uploads per month</li>
                <li>Basic analytics</li>
                <li>Community support</li>
              </ul>
            </CardContent>
            <CardFooter>
              <Button
                className='w-full'
                disabled={subscriptionTier === SubscriptionTier.FREE}
              >
                {subscriptionTier === SubscriptionTier.FREE
                  ? 'Current Plan'
                  : 'Downgrade'}
              </Button>
            </CardFooter>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Premium</CardTitle>
              <CardDescription>
                For power users and businesses.
              </CardDescription>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div className='space-y-2'>
                <h3 className='text-2xl font-bold'>$20/mo</h3>
                <p className='text-gray-500 dark:text-gray-400'>
                  Unlock advanced features and support.
                </p>
              </div>
              <ul className='space-y-2 text-sm text-gray-500 dark:text-gray-400'>
                <li>Unlimited CSV uploads</li>
                <li>Advanced analytics and insights</li>
                <li>Priority email support</li>
                <li>Early access to new features</li>
              </ul>
            </CardContent>
            <CardFooter>
              <Button
                className='w-full'
                onClick={handleUpgrade}
                disabled={loading || subscriptionTier === SubscriptionTier.PREMIUM}
              >
                {loading
                  ? 'Loading...'
                  : subscriptionTier === SubscriptionTier.PREMIUM
                  ? 'Current Plan'
                  : 'Upgrade'}
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
