import {createEdgeHandler} from './server/supabase-edge.js';
const url=Deno.env.get('SUPABASE_URL'),anonKey=Deno.env.get('SUPABASE_ANON_KEY'),serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if(!url||!anonKey||!serviceKey)throw Error('Missing Supabase server configuration');
Deno.serve(createEdgeHandler({url,anonKey,serviceKey}));
