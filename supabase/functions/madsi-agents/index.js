import {createHandler} from './app.mjs';
Deno.serve(createHandler({getEnv:name=>Deno.env.get(name)}));
