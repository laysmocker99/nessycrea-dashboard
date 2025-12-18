# 💳 Intégration Stripe - Guide Complet

Ce document explique comment configurer et utiliser l'intégration Stripe pour les paiements dans le dashboard NessyCrea.

## 📋 Table des Matières

- [Configuration](#configuration)
- [Fonctionnalités](#fonctionnalités)
- [Utilisation](#utilisation)
- [Webhooks](#webhooks)
- [Tests](#tests)
- [Sécurité](#sécurité)

---

## ⚙️ Configuration

### 1. Créer un compte Stripe

1. Allez sur [stripe.com](https://stripe.com)
2. Créez un compte ou connectez-vous
3. Récupérez vos clés API dans **Developers > API keys**

### 2. Variables d'Environnement

Ajoutez ces variables dans votre fichier `.env.local` :

```bash
# Stripe Configuration
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_votre_cle_publique
STRIPE_SECRET_KEY=sk_test_votre_cle_secrete
STRIPE_WEBHOOK_SECRET=whsec_votre_webhook_secret
```

**Important** :
- ✅ `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` : Clé publique (commence par `pk_test_` ou `pk_live_`)
- 🔒 `STRIPE_SECRET_KEY` : Clé secrète (commence par `sk_test_` ou `sk_live_`)
- 🪝 `STRIPE_WEBHOOK_SECRET` : Secret webhook (voir section Webhooks)

### 3. Installation des Dépendances

Les dépendances sont déjà installées :

```bash
npm install stripe @stripe/stripe-js
```

---

## 🎯 Fonctionnalités

### Créer un Lien de Paiement

L'intégration permet de créer des liens de paiement Stripe Checkout pour les commandes.

**Ce qui est inclus :**
- ✅ Création automatique de sessions Stripe Checkout
- ✅ Support de PayPal via Stripe
- ✅ Calcul automatique des montants
- ✅ Métadonnées de commande (numéro, client)
- ✅ Redirection après paiement réussi/annulé
- ✅ Webhooks pour mise à jour automatique

### Méthodes de Paiement Supportées

- 💳 **Cartes bancaires** (Visa, Mastercard, Amex, etc.)
- 💰 **PayPal** (via Stripe)

---

## 📱 Utilisation

### Dans le Dashboard Admin

#### 1. Page des Commandes (`/dashboard/orders`)

Pour créer un lien de paiement pour une commande :

1. Cliquez sur une commande pour ouvrir les détails
2. Si la commande est en statut `draft` ou `pending_payment`, vous verrez :
   - Un bouton **"Créer paiement"** si aucun lien n'existe
   - Les options **"Copier le lien"** et **"Ouvrir le paiement"** si un lien existe déjà

3. Actions disponibles :
   - **Copier le lien** : Copie l'URL de paiement dans le presse-papier
   - **Ouvrir le paiement** : Ouvre la page de paiement Stripe dans un nouvel onglet

#### 2. Menu Actions Rapides

Dans le tableau des commandes, cliquez sur `⋮` (trois points) pour :
- Créer un lien de paiement directement
- Mettre à jour le statut de la commande

### Workflow de Paiement

```mermaid
graph LR
    A[Commande créée] --> B[Créer lien Stripe]
    B --> C[Copier/Envoyer le lien au client]
    C --> D[Client paye via Stripe]
    D --> E[Webhook met à jour la commande]
    E --> F[Statut: Payée]
    F --> G[Enregistrement dans payments]
```

**Statuts de commande :**
1. `draft` → Commande brouillon
2. `pending_payment` → En attente de paiement (lien créé)
3. `paid` → Payée (webhook reçu)
4. `processing` → En préparation
5. `shipped` → Expédiée
6. `delivered` → Livrée

---

## 🪝 Webhooks

Les webhooks Stripe permettent de recevoir des notifications en temps réel sur les paiements.

### Configuration des Webhooks

#### En Développement (Local)

Utilisez **Stripe CLI** pour tester localement :

```bash
# Installer Stripe CLI
# Mac: brew install stripe/stripe-cli/stripe
# Windows: scoop install stripe
# Linux: https://stripe.com/docs/stripe-cli

# Se connecter
stripe login

# Écouter les webhooks
stripe listen --forward-to http://localhost:3002/api/stripe/webhook
```

La CLI affichera votre `STRIPE_WEBHOOK_SECRET` - copiez-le dans `.env.local`.

#### En Production

1. Allez dans **Stripe Dashboard > Developers > Webhooks**
2. Cliquez sur **Add endpoint**
3. URL : `https://votre-domaine.com/api/stripe/webhook`
4. Événements à sélectionner :
   - ✅ `checkout.session.completed`
   - ✅ `payment_intent.succeeded`
   - ✅ `payment_intent.payment_failed`
   - ✅ `charge.refunded`
5. Copiez le **Signing secret** dans votre `.env.local`

### Événements Gérés

| Événement | Action |
|-----------|--------|
| `checkout.session.completed` | Met à jour la commande en `paid`, crée l'enregistrement de paiement |
| `payment_intent.succeeded` | Log du paiement réussi |
| `payment_intent.payment_failed` | Log de l'échec du paiement |
| `charge.refunded` | Met à jour le statut en `refunded` |

### Vérifier les Webhooks

```bash
# Tester manuellement avec Stripe CLI
stripe trigger checkout.session.completed
```

---

## 🧪 Tests

### Mode Test

Par défaut, utilisez les clés de test Stripe (commencent par `pk_test_` et `sk_test_`).

#### Cartes de Test

| Numéro | Résultat |
|--------|----------|
| `4242 4242 4242 4242` | Paiement réussi |
| `4000 0000 0000 0002` | Carte déclinée |
| `4000 0000 0000 9995` | Fonds insuffisants |

**CVV** : N'importe quel code 3 chiffres
**Date d'expiration** : N'importe quelle date future
**Code postal** : N'importe quel code

### Tester le Workflow Complet

1. Créez une commande test dans le dashboard
2. Générez un lien de paiement
3. Ouvrez le lien et payez avec une carte de test
4. Vérifiez que :
   - La commande passe en statut `paid`
   - Un enregistrement est créé dans `payments`
   - Les webhooks apparaissent dans Stripe Dashboard

---

## 🔒 Sécurité

### Bonnes Pratiques

✅ **À FAIRE :**
- Utilisez HTTPS en production
- Ne committez JAMAIS vos clés secrètes dans Git
- Validez les webhooks avec la signature
- Utilisez des clés de test en développement
- Activez l'authentification 3D Secure (activée par défaut)

❌ **À ÉVITER :**
- Exposer `STRIPE_SECRET_KEY` côté client
- Faire confiance aux montants envoyés par le client
- Ignorer les erreurs de webhook

### Variables d'Environnement

```bash
# ✅ Correct
STRIPE_SECRET_KEY=sk_test_xxxxx

# ❌ Incorrect - Ne pas committer dans Git
# Utilisez .env.local (ignoré par Git)
```

### Validation des Montants

Le montant de la commande est **toujours récupéré depuis la base de données**, jamais depuis le client.

```typescript
// ✅ Sécurisé - Montant récupéré de la DB
const { data: order } = await supabase
  .from('orders')
  .select('total_amount')
  .eq('id', orderId)
  .single()

// ❌ Dangereux - Ne jamais faire ça
const amount = req.body.amount // Client peut modifier
```

---

## 📂 Architecture des Fichiers

```
src/
├── app/api/stripe/
│   ├── create-checkout-session/
│   │   └── route.ts           # Créer une session de paiement
│   └── webhook/
│       └── route.ts           # Gérer les webhooks Stripe
├── components/stripe/
│   └── CreatePaymentLinkButton.tsx  # Bouton pour créer un lien
├── hooks/
│   └── useStripeCheckout.ts   # Hook pour interagir avec Stripe
└── lib/
    └── stripe.ts              # Configuration Stripe serveur
```

---

## 🚀 Passage en Production

### Checklist

- [ ] Remplacer les clés de test par les clés de production
- [ ] Configurer les webhooks en production
- [ ] Activer HTTPS
- [ ] Tester avec de vraies cartes
- [ ] Vérifier les logs de webhooks
- [ ] Configurer les emails de confirmation (Stripe Dashboard)
- [ ] Activer la détection de fraude (Stripe Radar)

### Clés de Production

```bash
# .env.local (production)
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_xxxxx
STRIPE_SECRET_KEY=sk_live_xxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxx
```

---

## 📞 Support

- **Documentation Stripe** : [stripe.com/docs](https://stripe.com/docs)
- **Dashboard Stripe** : [dashboard.stripe.com](https://dashboard.stripe.com)
- **Status Stripe** : [status.stripe.com](https://status.stripe.com)

---

## 📝 Notes Importantes

1. **Devise** : Par défaut EUR (€), configurable dans `src/lib/stripe.ts`
2. **Frais Stripe** : ~1,4% + 0,25€ par transaction (cartes EU)
3. **Délai de paiement** : Instantané pour cartes, 1-2 jours pour PayPal
4. **Remboursements** : Disponibles dans Stripe Dashboard
5. **Litiges** : Gérés via Stripe Dashboard

---

**Intégration créée le** : 2025-12-18
**Version Stripe API** : 2024-12-18.acacia
