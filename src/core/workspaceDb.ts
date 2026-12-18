/* Hublot_Cheung · 单一连接保证写入顺序，事务完成后才报告成功。 */
let connection:Promise<IDBDatabase>|undefined;
function db(){
  if(!connection)connection=new Promise<IDBDatabase>((ok,fail)=>{
    const request=indexedDB.open('pupu-workspace-v1',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('items');
    request.onsuccess=()=>{const d=request.result;d.onversionchange=()=>{d.close();connection=undefined;};ok(d);};
    request.onerror=()=>fail(request.error);
  }).catch(e=>{connection=undefined;throw e;});
  return connection;
}
async function operation<T>(mode:IDBTransactionMode,work:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
  const d=await db();return new Promise((ok,fail)=>{
    const tx=d.transaction('items',mode),request=work(tx.objectStore('items'));
    tx.oncomplete=()=>ok(request.result);tx.onabort=tx.onerror=()=>fail(tx.error??new Error('Local storage failed'));
  });
}
export const readItem=<T>(key:string)=>operation<T|undefined>('readonly',s=>s.get(key));
export const writeItem=<T>(key:string,value:T)=>operation('readwrite',s=>s.put(value,key));
export const deleteItem=(key:string)=>operation('readwrite',s=>s.delete(key));
export const listItems=<T>(prefix:string)=>operation<T[]>('readonly',s=>s.getAll(IDBKeyRange.bound(prefix,prefix+'\uffff')));
