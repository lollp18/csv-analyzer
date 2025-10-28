import {NextRequest, NextResponse} from "next/server";
import {getServerSession} from "next-auth";
import {authOptions} from "@/app/api/auth/[...nextauth]/route";
import {stripe} from "@/lib/stripe";
import {prisma} from "@/lib/prisma";

export async function POST(req: NextRequest) {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
        return NextResponse.json({error: "Unauthorized"}, {status: 401});
    }

    const {priceId} = await req.json();

    try {
        const checkoutSession = await stripe.checkout.sessions.create({
            mode: "subscription",
            payment_method_types: ["card"],
            line_items: [
                {
                    price: priceId,
                    quantity: 1,
                },
            ],
            success_url: `http://localhost:3000/csvanalyzer?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `http://localhost:3000/pricing`,
            metadata: {
                // @ts-ignore
                userId: session.user.id,
            },
        });

        return NextResponse.json({sessionId: checkoutSession.id});
    } catch (error) {
        console.error("Error creating checkout session:", error);
        return NextResponse.json({error: "Error creating checkout session"}, {status: 500});
    }

}
