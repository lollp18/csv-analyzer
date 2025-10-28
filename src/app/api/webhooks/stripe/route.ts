import {NextRequest, NextResponse} from "next/server";
import {headers} from "next/headers";
import {stripe} from "@/lib/stripe";
import {prisma} from "@/lib/prisma";
import Stripe from "stripe";

export async function POST(req: NextRequest) {
    const body = await req.text();
    const signature = headers().get("Stripe-Signature") as string;

    let event: Stripe.Event;

    try {
        event = stripe.webhooks.constructEvent(
            body,
            signature,
            process.env.STRIPE_WEBHOOK_SECRET as string
        );
    } catch (error: any) {
        return NextResponse.json({error: `Webhook Error: ${error.message}`}, {status: 400});
    }

    const session = event.data.object as Stripe.Checkout.Session;

    if (event.type === "checkout.session.completed") {
        const subscription = await stripe.subscriptions.retrieve(
            session.subscription as string
        );

        await prisma.user.update({
            where: {
                id: session.metadata?.userId,
            },
            data: {
                stripeCustomerId: subscription.customer as string,
                subscriptionId: subscription.id,
                subscriptionStatus: subscription.status,
                subscriptionTier: "PREMIUM",
            },
        });
    }

    if (event.type === "invoice.payment_succeeded") {
        const subscription = await stripe.subscriptions.retrieve(
            session.subscription as string
        );

        await prisma.user.update({
            where: {
                subscriptionId: subscription.id,
            },
            data: {
                subscriptionStatus: subscription.status,
            },
        });
    }

    if (event.type === "invoice.payment_failed") {
        const subscription = await stripe.subscriptions.retrieve(
            session.subscription as string
        );

        await prisma.user.update({
            where: {
                subscriptionId: subscription.id,
            },
            data: {
                subscriptionStatus: subscription.status,
            },
        });
    }

    return NextResponse.json({received: true});

}