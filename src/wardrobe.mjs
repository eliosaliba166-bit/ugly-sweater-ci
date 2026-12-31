// SPDX-License-Identifier: MIT
export function configuredRepos(value=process.env.SWEATER_REPOS, fallback=process.env.SWEATER_REPO||'demo/sweater') {
  const valid=repo=>/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo);
  const repos=String(value||fallback).split(',').map(x=>x.trim()).filter(valid).slice(0,5);
  return [...new Set(repos.length?repos:[valid(fallback)?fallback:'demo/sweater'])];
}
export async function loadWardrobe(repos,fetcher) {
  return Promise.all(repos.map(async repo=>{try{return {repo,...await fetcher(repo),error:null}}catch(error){return {repo,data:null,sweater:null,error:String(error?.message||error).slice(0,180)}}}));
}
