/* Hublot_Cheung */
import {create} from 'zustand';
import type {ClipRange} from '../core/studioEdits';
export const useClipScope=create<{range:(ClipRange&{projectId:string})|null}>(()=>({range:null}));
export const usePartLocation=create<{request?:ClipRange&{projectId:string;absolute:number;nonce:number}}>(()=>({}));
