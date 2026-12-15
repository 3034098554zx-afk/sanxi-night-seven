'use strict';
const winParts=[["windows-1.bin", 8400000], ["windows-2.bin", 8400000], ["windows-3.bin", 8400000], ["windows-4.bin", 8400000], ["windows-5.bin", 8400000], ["windows-6.bin", 6126804]];
const winButton=$('pczip');
winButton.onclick=async()=>{
 winButton.disabled=true;
 try{
  winButton.textContent='正在下载 Windows 版…';
  let done=0;
  const files=await Promise.all(winParts.map(async([part,len])=>{
   let error;
   for(let n=0;n<2;n++){
    try{
     const res=await fetch(part,{cache:n?'reload':'default'});
     if(!res.ok)throw Error(res.status);
     const blob=await res.blob();if(blob.size!==len)throw Error('length');
     done+=len;winButton.textContent='正在下载 '+Math.floor(done/48126804*100)+'%';
     return blob;
    }catch(e){error=e}
   }throw error;
  }));
  const zip=new Blob(files,{type:'application/zip'});
  winButton.textContent='正在校验文件…';
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',await zip.arrayBuffer()));
  if([...digest].map(v=>v.toString(16).padStart(2,'0')).join('')!=='b2e866c3d38a0afc0f7b551fdbb96ec8180daa9f0588edf85a56c268116d218b')throw Error('hash');
  const a=document.createElement('a');a.href=URL.createObjectURL(zip);
  a.download='散席-七卷-惊悚版-Windows.zip';document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),120000);
  winButton.textContent='校验通过 · 再次下载 ↓';
 }catch(e){winButton.textContent='下载未完成 · 点击重试';console.error(e)}
 finally{winButton.disabled=false}
};
surface.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button===2&&playable()&&choice)use()});
