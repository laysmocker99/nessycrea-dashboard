import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { stripe, STRIPE_CONFIG } from '@/lib/stripe'
import { supabase } from '@/lib/supabase'
import { log } from '@/lib/logger'

/**
 * POST /api/stripe/create-checkout-session
 * Crée une session Stripe Checkout pour une commande
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { orderId } = body

    if (!orderId) {
      return NextResponse.json(
        { error: 'Order ID is required' },
        { status: 400 }
      )
    }

    // Récupérer la commande depuis Supabase
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select(`
        id,
        order_number,
        total_amount,
        currency,
        status,
        contacts (
          username,
          full_name,
          email
        )
      `)
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      log.error('Order not found', { orderId, error: orderError })
      return NextResponse.json(
        { error: 'Order not found' },
        { status: 404 }
      )
    }

    // Vérifier que la commande n'est pas déjà payée
    if (order.status === 'paid' || order.status === 'processing' || order.status === 'shipped' || order.status === 'delivered') {
      return NextResponse.json(
        { error: 'Order already paid' },
        { status: 400 }
      )
    }

    // Récupérer les items de la commande
    const { data: items, error: itemsError } = await supabase
      .from('order_items')
      .select('*')
      .eq('order_id', orderId)

    if (itemsError || !items || items.length === 0) {
      log.error('Order items not found', { orderId, error: itemsError })
      return NextResponse.json(
        { error: 'Order items not found' },
        { status: 404 }
      )
    }

    // Normaliser les contacts (peut être un tableau ou un objet)
    const contact = Array.isArray(order.contacts) ? order.contacts[0] : order.contacts

    // Créer les line items pour Stripe
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = items.map((item) => ({
      price_data: {
        currency: order.currency || 'eur',
        unit_amount: Math.round(item.price * 100), // Convertir en centimes
        product_data: {
          name: item.product_name,
          description: `Quantité: ${item.quantity}`,
        },
      },
      quantity: item.quantity,
    }))

    // URL de base pour les redirections
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3002'

    // Créer la session Stripe Checkout
    const session = await stripe.checkout.sessions.create({
      ...STRIPE_CONFIG,
      line_items: lineItems,
      customer_email: contact?.email || undefined,
      metadata: {
        orderId: order.id,
        orderNumber: order.order_number,
        contactUsername: contact?.username || 'unknown',
      },
      success_url: `${baseUrl}/dashboard/orders?session_id={CHECKOUT_SESSION_ID}&success=true`,
      cancel_url: `${baseUrl}/dashboard/orders?canceled=true`,
    })

    // Mettre à jour la commande avec le lien de paiement
    const { error: updateError } = await supabase
      .from('orders')
      .update({
        payment_link: session.url,
        payment_method: 'stripe',
        status: 'pending_payment',
      })
      .eq('id', orderId)

    if (updateError) {
      log.error('Failed to update order with payment link', { orderId, error: updateError })
    }

    log.info('Stripe checkout session created', {
      orderId,
      sessionId: session.id,
      url: session.url,
    })

    return NextResponse.json({
      sessionId: session.id,
      url: session.url,
    })
  } catch (error) {
    log.error('Error creating Stripe checkout session', error)
    return NextResponse.json(
      { error: 'Failed to create checkout session' },
      { status: 500 }
    )
  }
}
