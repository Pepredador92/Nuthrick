// Local TEST transport using the authorized CLI. No credentials are exported.
import Stripe from 'stripe';
import {STRIPE_API_VERSION} from '../supabase/functions/billing/stripe-provider.ts';
export const stripe = new Stripe('sk_test_local_cli_transport', {
 apiVersion: STRIPE_API_VERSION, maxNetworkRetries:0,
 httpClient: Stripe.createFetchHttpClient(async (url, options) => {
  const u=new URL(String(url));
  if(u.hostname!=='api.stripe.com')throw Error('Unexpected Stripe host');
  const args=['--project-name','nuthrick-phase3',(options?.method??'GET').toLowerCase(),u.pathname,'--stripe-version',STRIPE_API_VERSION];
  for(const [k,v] of new URLSearchParams(options?.body ? String(options.body):u.search))args.push('-d',k+'='+v);
  const headers=new Headers(options?.headers);
  if(headers.get('idempotency-key'))args.push('--idempotency',headers.get('idempotency-key')!);
  const r=await new Deno.Command('stripe',{args,stdout:'piped',stderr:'piped'}).output();
  const body=new TextDecoder().decode(r.stdout);
  let data;try{data=JSON.parse(body)}catch{throw Error('Stripe CLI returned a non-JSON response')}
  if(data.livemode===true)throw Error('Live object forbidden');
  return new Response(body,{status:data.error?400:200,headers:{'content-type':'application/json'}});
 }),
});
