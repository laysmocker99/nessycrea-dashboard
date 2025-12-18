import { NextRequest, NextResponse } from 'next/server'
import { headers } from 'next/headers'
import Stripe from 'stripe'
import { stripe } from '@/lib/stripe'
import { supabase } from '@/lib/supabase'
import { log } from '@/lib/logger'

/**
 * POST /api/stripe/webhook
 * Gère les événements webhook de Stripe
 */
export async function POST(req: NextRequest) {
  const body = await req.text()
  const signature = (await headers()).get('stripe-signature')

  if (!signature) {
    log.error('Missing stripe-signature header')
    return NextResponse.json(
      { error: 'Missing stripe-signature header' },
      { status: 400 }
    )
  }

  let event: Stripe.Event

  try {
    // Vérifier la signature du webhook
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    )
  } catch (error) {
    log.error('Webhook signature verification failed', error)
    return NextResponse.json(
      { error: 'Webhook signature verification failed' },
      { status: 400 }
    )
  }

  log.info('Stripe webhook received', { type: event.type, id: event.id })

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        await handleCheckoutSessionCompleted(session)
        break
      }

      case 'payment_intent.succeeded': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent
        await handlePaymentIntentSucceeded(paymentIntent)
        break
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent
        await handlePaymentIntentFailed(paymentIntent)
        break
      }

      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge
        await handleChargeRefunded(charge)
        break
      }

      default:
        log.info('Unhandled webhook event type', { type: event.type })
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    log.error('Error processing webhook', error)
    return NextResponse.json(
      { error: 'Webhook processing failed' },
      { status: 500 }
    )
  }
}

/**
 * Gère l'événement checkout.session.completed
 */
async function handleCheckoutSessionCompleted(session: Stripe.Checkout.Session) {
  const orderId = session.metadata?.orderId

  if (!orderId) {
    log.error('No orderId in session metadata', { sessionId: session.id })
    return
  }

  log.info('Processing checkout session completed', {
    sessionId: session.id,
    orderId,
    paymentStatus: session.payment_status,
  })

  // Mettre à jour le statut de la commande
  const { error: orderError } = await supabase
    .from('orders')
    .update({
      status: 'paid',
      paid_at: new Date().toISOString(),
    })
    .eq('id', orderId)

  if (orderError) {
    log.error('Failed to update order status', { orderId, error: orderError })
  }

  // Créer un enregistrement de paiement
  const { error: paymentError } = await supabase
    .from('payments')
    .insert({
      order_id: orderId,
      provider: 'stripe',
      transaction_id: session.id,
      payment_status: 'completed',
      amount: (session.amount_total || 0) / 100, // Convertir de centimes en euros
      fee: 0, // Stripe ne fournit pas les frais dans la session
      currency: session.currency || 'eur',
      payer_email: session.customer_details?.email,
      payer_name: session.customer_details?.name,
      completed_at: new Date().toISOString(),
    })

  if (paymentError) {
    log.error('Failed to create payment record', { orderId, error: paymentError })
  }

  log.info('Checkout session completed successfully', { orderId, sessionId: session.id })
}

/**
 * Gère l'événement payment_intent.succeeded
 */
async function handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent) {
  log.info('Payment intent succeeded', {
    paymentIntentId: paymentIntent.id,
    amount: paymentIntent.amount,
  })

  // Si le payment intent a des métadonnées avec orderId, on pourrait mettre à jour ici
  // Pour l'instant, on se base sur checkout.session.completed
}

/**
 * Gère l'événement payment_intent.payment_failed
 */
async function handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent) {
  log.error('Payment intent failed', {
    paymentIntentId: paymentIntent.id,
    lastError: paymentIntent.last_payment_error,
  })

  // On pourrait mettre à jour le statut de la commande ou créer une notification
}

/**
 * Gère l'événement charge.refunded
 */
async function handleChargeRefunded(charge: Stripe.Charge) {
  log.info('Charge refunded', {
    chargeId: charge.id,
    amount: charge.amount,
  })

  // Mettre à jour le statut du paiement dans Supabase
  const { error } = await supabase
    .from('payments')
    .update({
      payment_status: 'refunded',
    })
    .eq('transaction_id', charge.payment_intent as string)

  if (error) {
    log.error('Failed to update payment status for refund', { chargeId: charge.id, error })
  }
}
