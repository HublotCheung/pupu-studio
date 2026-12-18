/* Hublot_Cheung */
import {deleteItem,listItems,readItem,writeItem} from './workspaceDb';
import {makeId} from './id';
import {ProjectSchema,type Project} from './schema';
export interface ArchivedProject {project:Project;modified:number}
export interface Folder{id:string;name:string;parent:string}
export interface Directory{folders:Folder[];locations:Record<string,string>}
export const emptyDirectory=():Directory=>({folders:[],locations:{}});
export const archiveProject=(project:Project)=>writeItem('project:'+project.id,{project,modified:Date.now()});
export const getArchive=(id:string)=>readItem<ArchivedProject>('project:'+id);
export const listArchive=()=>listItems<ArchivedProject>('project:');
export const removeArchive=(id:string)=>deleteItem('project:'+id);
export const getDirectory=async()=>await readItem<Directory>('directory')??emptyDirectory();
export const saveDirectory=(dir:Directory)=>writeItem('directory',dir);
export function folderPath(dir:Directory,id:string){const names:string[]=[],seen=new Set<string>();while(id&&!seen.has(id)){seen.add(id);const f=dir.folders.find(f=>f.id===id);if(!f)break;names.unshift(f.name);id=f.parent;}return '/'+names.join('/');}
export function newFolder(dir:Directory,parent:string,name:string):Directory{
  const n=name.trim();if(!n||n.includes('/')||dir.folders.some(f=>f.parent===parent&&f.name===n))throw Error('space.folderName');
  return {...dir,folders:[...dir.folders,{id:makeId('dir'),name:n,parent}]};
}
export function importCopy(input:unknown):Project{return {...ProjectSchema.parse(input),id:makeId('proj')};}
