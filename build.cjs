'use strict';
// Explicit publish allow-list prevents .env and server-side files from being published.
const fs=require('node:fs');const path=require('node:path');const root=__dirname;const out=path.join(root,'dist');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
for(const entry of fs.readdirSync(root,{withFileTypes:true})){
  const allowedFile=entry.isFile()&&(/\.(html|css|js|pdf|mp3)$/i.test(entry.name)||entry.name==='portfolio-knowledge.json');
  if(allowedFile||(entry.isDirectory()&&['images','ai-lab'].includes(entry.name)))fs.cpSync(path.join(root,entry.name),path.join(out,entry.name),{recursive:true});
}
console.log('Static website built in dist. Serverless function source and secrets excluded.');
