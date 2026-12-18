/* Hublot_Cheung */
import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {COAST,createBeach} from './beach';
import {ProjectSchema} from './schema';
it('ships a playable beach session using 12 instrument parts and twenty independent foley packs',()=>{
 const p=ProjectSchema.parse(createBeach());
 expect(p.lengthBeats*60/p.bpm).toBeGreaterThan(120);
 const instruments=p.tracks.filter(t=>t.kind!=='audio');expect(instruments.length).toBe(12);
 expect(instruments.every(t=>t.clips.some(c=>c.kind==='midi'&&c.notes.length))).toBe(true);
 const used=new Set<string>();
 for(const track of p.tracks)for(const clip of track.clips){
   expect(clip.startBeat+clip.lengthBeats).toBeLessThanOrEqual(p.lengthBeats);
   if(clip.kind==='audio'){const [pack,id]=clip.assetId.split(':');const m=JSON.parse(readFileSync(`packs-src/${pack}/pack.json`,'utf8'));expect(m.items.some((a:{id:string})=>a.id===id)).toBe(true);used.add(pack);}
 }
 expect([...used].filter(k=>k.startsWith('coast-')).sort()).toEqual(COAST.map(s=>'coast-'+s).sort());
});
