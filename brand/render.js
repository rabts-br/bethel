const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch(),p=await b.newPage(),dir=path.join(__dirname,'out');
for(const [src,dst,w,h] of JSON.parse(fs.readFileSync(path.join(__dirname,'render.json')))){
 await p.setViewportSize({width:w,height:h});
 const s=fs.readFileSync(path.join(dir,src),'utf8').replace(/width="[^"]*" height="[^"]*"/,`width="${w}" height="${h}"`);
 await p.setContent('<body style="margin:0">'+s);await p.screenshot({path:path.join(dir,dst),omitBackground:true});}
await b.close()})();
