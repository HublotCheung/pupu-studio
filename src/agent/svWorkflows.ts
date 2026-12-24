/* Hublot_Cheung · Dedicated routes from platform.soundverse.ai/docs; never guess enterprise tool IDs. */
import type {Tool,Field} from './soundverse';
const definitions=[
 ['song-translations','song_file_id target_language song_style','syllable_matched:boolean'],
 ['beat-swaps','song_file_id beat_style',''],['karaoke-tracks','song_file_id',''],['drumless-mixes','song_file_id',''],
 ['revoicings','song_file_id voice_style',''],['instrument-layers','song_file_id instrument_brief',''],
 ['hummed-songs','melody_file_id lyrics song_style',''],['trending-songs','genre lyrics',''],
 ['voice-songs','voice_file_id genre lyrics',''],['genre-remixes','song_file_id remix_style',''],
 ['midi-songs','midi_file_id style','lyrics'],['vocal-layers','song_file_id vocal_brief lyrics',''],
 ['audio-inpainting','source_file_id lyrics','section start_seconds:number end_seconds:number prompt'],
 ['voice-clones','reference_file_id consent:boolean rights_attestation','name description version'],
] as const;
export const workflowTools:Tool[]=definitions.map(([route,need,extra])=>{
  const fields=[...need.split(' '),...extra.split(' ')].filter(Boolean),properties:Record<string,Field>={};for(const f of fields){const [k,ty]=f.split(':');properties[k]={type:ty??'string'};}
  return {id:'route:'+route,operation:route,model:'workflow',route:'/v1/'+route,input_schema:{properties,required:need.split(' ').map(f=>f.split(':')[0])}};
});
for(const op of ['search','comprehensive1','comprehensive2','cover','remix','genre','lyrics','melody','sample','timbre']){
  workflowTools.push({id:'trace:'+op,operation:'Trace · '+op,model:'Trace v3',route:'/trace/v3/'+op,input_schema:{required:['search_type','query_file_id'],properties:{search_type:{type:'string',enum:['1:1','1:n'],default:'1:1'},query_file_id:{type:'string'},candidate_file_id:{type:'string'},candidate_dataset_name:{type:'string'},...(op==='search'?{depth:{type:'array',default:['track']}}:{})}}});
}
export const needsFile=(key:string)=>key.endsWith('_file_id')||['audio','song','music','song_reference','instrumental_reference','melody','midi','vocal_reference','voice','video','image'].includes(key);
