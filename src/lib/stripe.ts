import Stripe from 'stripe'

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('STRIPE_SECRET_KEY is not defined in environment variables')
}

/**
 * Instance Stripe pour les opérations côté serveur
 */
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: '2025-12-15.clover',
  typescript: true,
})

/**
 * Configuration par défaut pour les sessions de checkout
 */
export const STRIPE_CONFIG = {
  currency: 'eur',
  paymentMethodTypes: ['card', 'paypal'] as Stripe.Checkout.SessionCreateParams.PaymentMethodType[],
  mode: 'payment' as Stripe.Checkout.SessionCreateParams.Mode,
  billingAddressCollection: 'required' as const,
  shippingAddressCollection: {
    allowedCountries: ['FR', 'BE', 'CH', 'LU', 'MC', 'CA', 'US'] as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[],
  },
}
