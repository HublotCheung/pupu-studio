/* Hublot_Cheung · JSON score equality ignores object insertion order (including after schema migration). */
export function sameScore(a:unknown,b:unknown):boolean{
  if(a===b)return true;if(a===null||b===null||typeof a!=='object'||typeof b!=='object')return false;
  if(Array.isArray(a)||Array.isArray(b))return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>sameScore(v,b[i]));
  const l=a as Record<string,unknown>,r=b as Record<string,unknown>,keys=Object.keys(l).filter(k=>l[k]!==undefined);
  return keys.length===Object.keys(r).filter(k=>r[k]!==undefined).length&&keys.every(k=>Object.hasOwn(r,k)&&sameScore(l[k],r[k]));
}
