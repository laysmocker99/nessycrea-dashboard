import { useState } from 'react'
import { toast } from 'react-hot-toast'
import { log } from '@/lib/logger'

interface CreateCheckoutSessionParams {
  orderId: string
}

interface CheckoutSessionResponse {
  sessionId: string
  url: string
}

/**
 * Hook pour créer une session Stripe Checkout
 */
export function useStripeCheckout() {
  const [isLoading, setIsLoading] = useState(false)

  /**
   * Crée une session de paiement Stripe et redirige vers le checkout
   */
  const createCheckoutSession = async ({ orderId }: CreateCheckoutSessionParams): Promise<string | null> => {
    setIsLoading(true)

    try {
      const response = await fetch('/api/stripe/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ orderId }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to create checkout session')
      }

      const data: CheckoutSessionResponse = await response.json()

      log.info('Checkout session created', { sessionId: data.sessionId, orderId })

      // Retourner l'URL pour que le composant puisse la gérer
      return data.url

    } catch (error) {
      log.error('Error creating checkout session', error)
      toast.error('Erreur lors de la création du lien de paiement')
      return null
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * Crée une session et copie le lien dans le presse-papier
   */
  const createAndCopyLink = async ({ orderId }: CreateCheckoutSessionParams): Promise<boolean> => {
    const url = await createCheckoutSession({ orderId })

    if (url) {
      try {
        await navigator.clipboard.writeText(url)
        toast.success('Lien de paiement copié dans le presse-papier')
        return true
      } catch (error) {
        log.error('Failed to copy to clipboard', error)
        toast.error('Impossible de copier le lien')
        return false
      }
    }

    return false
  }

  /**
   * Crée une session et redirige immédiatement vers le checkout
   */
  const createAndRedirect = async ({ orderId }: CreateCheckoutSessionParams): Promise<void> => {
    const url = await createCheckoutSession({ orderId })

    if (url) {
      window.location.href = url
    }
  }

  return {
    isLoading,
    createCheckoutSession,
    createAndCopyLink,
    createAndRedirect,
  }
}
