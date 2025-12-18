'use client'

import { useState } from 'react'
import { CreditCard, Copy, ExternalLink, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useStripeCheckout } from '@/hooks/useStripeCheckout'

interface CreatePaymentLinkButtonProps {
  orderId: string
  orderNumber: string
  variant?: 'default' | 'outline' | 'ghost' | 'secondary'
  size?: 'default' | 'sm' | 'lg' | 'icon'
  showDropdown?: boolean
}

/**
 * Bouton pour créer un lien de paiement Stripe
 */
export function CreatePaymentLinkButton({
  orderId,
  orderNumber,
  variant = 'default',
  size = 'default',
  showDropdown = true,
}: CreatePaymentLinkButtonProps) {
  const { isLoading, createAndCopyLink, createAndRedirect } = useStripeCheckout()

  const handleCopyLink = async () => {
    await createAndCopyLink({ orderId })
  }

  const handleOpenCheckout = async () => {
    await createAndRedirect({ orderId })
  }

  if (!showDropdown) {
    return (
      <Button
        variant={variant}
        size={size}
        onClick={handleCopyLink}
        disabled={isLoading}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            Création...
          </>
        ) : (
          <>
            <CreditCard className="h-4 w-4 mr-2" />
            Créer lien de paiement
          </>
        )}
      </Button>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant={variant} size={size} disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Création...
            </>
          ) : (
            <>
              <CreditCard className="h-4 w-4 mr-2" />
              Créer paiement
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Paiement Stripe - {orderNumber}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleCopyLink} disabled={isLoading}>
          <Copy className="h-4 w-4 mr-2" />
          Copier le lien
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleOpenCheckout} disabled={isLoading}>
          <ExternalLink className="h-4 w-4 mr-2" />
          Ouvrir le paiement
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
