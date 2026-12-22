import "jsr:@supabase/functions-js/edge-runtime.d.ts";
Deno.serve(()=>new Response(JSON.stringify({error:"EURES import is disabled pending written reuse authorization from the data originators."}),{status:403,headers:{"Content-Type":"application/json"}}));
