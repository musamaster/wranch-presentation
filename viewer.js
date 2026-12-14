'use strict';
(() => {
 const fragment = location.hash.slice(1);
 addEventListener('hashchange',()=>location.reload());
 if(!/^[A-Za-z0-9_-]{43}$/.test(fragment))return;
 const title=document.querySelector('h1'),message=document.querySelector('p'),progress=document.querySelector('progress');
 const bytes = new TextEncoder(), decode = new TextDecoder();
 const version = '0cfbefcb5e5f';
 let key;
 async function unlock(name,display=false){
   const response=await fetch('./'+version+'-'+name+'.bin',{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
   if(!response.ok)throw new Error('download');
   const length=Number(response.headers.get('content-length'));
   let data;
   if(display&&length&&response.body&&length<40000000){
     progress.hidden=false; progress.max=length; progress.value=0;
     const reader=response.body.getReader(),chunks=[];
     let position=0;
     while(true){
       const {done,value}=await reader.read();if(done)break;
       chunks.push(value);position+=value.length;progress.value=position;
     }
     // HTTP content length can include transfer compression. GCM authenticates the actual bytes.
     data=new Uint8Array(await new Blob(chunks).arrayBuffer());
   } else data=new Uint8Array(await response.arrayBuffer());
   return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.subarray(0,12),additionalData:bytes.encode(version+'/'+name)},key,data.subarray(12)));
 }
 const makeURL=(content,type)=>URL.createObjectURL(new Blob([content],{type}));
 async function start(){
   title.textContent='Opening presentation';
   message.textContent='Checking the shared linkâ€¦';
   const raw=Uint8Array.from(atob(fragment.replaceAll('-','+').replaceAll('_','/')+'='),c=>c.charCodeAt(0));
   key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
   raw.fill(0);
   const meta=JSON.parse(decode.decode(await unlock('deck4')));
   message.textContent='Loading photographs and typeâ€¦';
   const assets=await unlock('images4',true);
   const media=new Map();
   for(const [name,offset,size,type] of meta.entries){
     media.set(name,makeURL(assets.subarray(offset,offset+size),type));
   }
   const clips=new Map();
   globalThis.openClip=async name=>{
     if(!clips.has(name)){
       clips.set(name,unlock(meta.films[name]).then(data=>makeURL(data,'video/mp4')).catch(e=>{clips.delete(name);throw e}));
     }
     return clips.get(name);
   };
   const replace=s=>s.replace(/assets\/([\w.-]+\.(?:jpg|ttf|otf))/g,(_,n)=>media.get(n));
   const style=document.createElement('style');style.textContent=replace(meta.style);
   document.head.append(style);document.getElementById('loading').remove();
   document.title=meta.title;
   document.body.innerHTML=meta.body;
   globalThis.reviewData={pages:meta.pages.map(p=>({...p,html:replace(p.html)})),images:Object.fromEntries(media),options:meta.options,workflowRows:meta.workflowRows};
   const script=document.createElement('script');script.src=makeURL(meta.player,'text/javascript');
   script.onload=()=>URL.revokeObjectURL(script.src);document.body.append(script);
 }
 start().catch(err=>{
   progress.hidden=true;
   title.textContent='Unable to open';
   message.textContent=err.name==='OperationError'?'Check the full link with the sender.':'Reload the complete link in a current browser with an internet connection.';
 });
})();
