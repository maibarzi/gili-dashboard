// Starter vs Pro. Demo defaults to Starter; ?plan=starter|pro overrides.
// The demo bar toggle updates the query string so a refresh keeps the choice.

const params = () => new URLSearchParams(location.search);

export function getPlan() {
  const q = params().get('plan');
  if (q === 'pro' || q === 'starter') return q;
  return params().has('demo') ? 'starter' : 'pro';
}

export const isStarter = () => getPlan() === 'starter';
export const isPro = () => getPlan() === 'pro';

export function setPlan(plan) {
  const next = plan === 'pro' ? 'pro' : 'starter';
  const url = new URL(location.href);
  url.searchParams.set('plan', next);
  history.replaceState(null, '', url.pathname + url.search + url.hash);
  return next;
}
