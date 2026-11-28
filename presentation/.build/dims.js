const s=require('image-size');const fs=require('fs');const d='D:/code/ai-for-campus/.refind/';
for(const f of fs.readdirSync(d)){if(/\.(png|jpg)$/.test(f)){try{const r=s(d+f);console.log(f,r.width,r.height)}catch(e){}}}
