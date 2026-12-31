// SPDX-License-Identifier: MIT
import {fetchRepo,GatewayError} from '../src/gateway.mjs';
const base=process.env.GATEWAY_BASE||'http://sprite.internal/v1/gateway';
try{const data=await fetchRepo({base,connection:process.env.GITHUB_CONNECTION_ID||'demo',repo:process.env.SWEATER_REPO||'demo/sweater'});console.log('gateway: reachable');console.log('providers: github (connected)');console.log(`runs: ${data.runs.length}`)}catch(error){if(error instanceof GatewayError&&[403,404].includes(error.status)){console.log('gateway: no github connector');process.exitCode=2}else{console.log('gateway: not reachable');process.exitCode=1}}
