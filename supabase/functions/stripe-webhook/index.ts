import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
function hex(bytes: Uint8Array) { return [...bytes].map(b=>b.toString(16).padStart(2,"0")).join(""); }
function fromHex(value: string) { const out=new Uint8Array(value.length/2); for(let i=0;i<out.length;i++)out[i]=parseInt(value.slice(i*2,i*2+2),16); return out; }
Deno.serve(async (req: Request) => {
  if(req.method!=="POST") return new Response("Method not allowed",{status:405});
  const secret=Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!secret||!serviceKey) return new Response("Webhook is not configured",{status:503});
  const signature=req.headers.get("Stripe-Signature")||"";
  const parts=Object.fromEntries(signature.split(",").map(x=>x.split("=",2)));
  const timestamp=parts.t;
  const signatures=signature.split(",").filter(x=>x.startsWith("v1=")).map(x=>x.slice(3));
  if(!timestamp||!signatures.length||Math.abs(Date.now()/1000-Number(timestamp))>300) return new Response("Invalid signature",{status:400});
  const raw=await req.text();
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const digest=new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(timestamp+"."+raw)));
  const expected=hex(digest);
  if(!signatures.some(s=>{const a=fromHex(s),b=fromHex(expected);if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a[i]^b[i];return d===0;})) return new Response("Invalid signature",{status:400});
  const event=JSON.parse(raw);
  if(!["customer.subscription.created","customer.subscription.updated","customer.subscription.deleted"].includes(event.type)) return Response.json({received:true,ignored:true});
  const sub=event.data?.object;
  const userId=sub?.metadata?.supabase_user_id;
  if(!userId) return new Response("Missing user metadata",{status:400});
  const admin=createClient(Deno.env.get("SUPABASE_URL")!,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const customerId=typeof sub.customer==="string"?sub.customer:sub.customer?.id||null;
  const priceId=sub.items?.data?.[0]?.price?.id||null;
  const {error}=await admin.from("subscriptions").upsert({
    user_id:userId,
    stripe_customer_id:customerId,
    stripe_subscription_id:sub.id,
    status:sub.status==="incomplete_expired"?"incomplete_expired":sub.status,
    price_id:priceId,
    current_period_end:sub.current_period_end?new Date(sub.current_period_end*1000).toISOString():null,
    cancel_at_period_end:Boolean(sub.cancel_at_period_end),
    updated_at:new Date().toISOString()
  },{onConflict:"user_id"});
  if(error) return new Response("Database update failed",{status:500});
  return Response.json({received:true});
});
