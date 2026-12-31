// SPDX-License-Identifier: MIT
export function createHourlyLookupLimiter({perIp=20,total=200,windowMs=3600000,now=Date.now}={}) {
  const visitsByIp=new Map(),globalVisits=[];
  return function allow(ip='unknown') {
    const at=now(),cutoff=at-windowMs;
    while(globalVisits.length&&globalVisits[0]<=cutoff)globalVisits.shift();
    const key=String(ip||'unknown'),visits=visitsByIp.get(key)||[];
    while(visits.length&&visits[0]<=cutoff)visits.shift();
    if(visits.length>=perIp||globalVisits.length>=total)return false;
    visits.push(at);visitsByIp.set(key,visits);globalVisits.push(at);return true;
  };
}
