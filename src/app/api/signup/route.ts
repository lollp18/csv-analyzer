
import { PrismaClient, SubscriptionTier } from '@prisma/client';
import bcrypt from 'bcrypt';
import { NextResponse } from 'next/server';
import Stripe from 'stripe';

const prisma = new PrismaClient();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2024-04-10',
  typescript: true,
});

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json({ error: 'User with this email already exists' }, { status: 409 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
      },
    });

    const stripeCustomer = await stripe.customers.create({
      email,
      name: email,
    });

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        stripeCustomerId: stripeCustomer.id,
        subscriptionTier: SubscriptionTier.FREE,
      },
    });

    const { password: _, ...userToReturn } = updatedUser;

    return NextResponse.json({ user: userToReturn });
  } catch (error) {
    console.error('Signup Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return NextResponse.json({ error: 'Something went wrong during signup.', details: errorMessage }, { status: 500 });
  }
}
