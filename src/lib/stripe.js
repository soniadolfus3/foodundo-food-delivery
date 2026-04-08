import { loadStripe } from "@stripe/stripe-js";

const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const checkoutUrl = import.meta.env.VITE_STRIPE_CHECKOUT_URL;

export const isStripeConfigured = Boolean(publishableKey && checkoutUrl);
export const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

export async function beginCheckout(payload) {
  if (!checkoutUrl) {
    return { ok: false, message: "Add VITE_STRIPE_CHECKOUT_URL to enable live payments." };
  }

  const stripe = await stripePromise;

  if (!stripe) {
    return { ok: false, message: "Add VITE_STRIPE_PUBLISHABLE_KEY to enable live payments." };
  }

  const response = await fetch(checkoutUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    return { ok: false, message: "Checkout service is unavailable right now." };
  }

  const data = await response.json();

  if (!data.sessionId) {
    return { ok: false, message: "Checkout session did not return a session id." };
  }

  const result = await stripe.redirectToCheckout({ sessionId: data.sessionId });

  if (result.error) {
    return { ok: false, message: result.error.message || "Stripe could not redirect to checkout." };
  }

  return { ok: true };
}
