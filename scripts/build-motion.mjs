// The worker serves raw HTML. Emit its ES modules alongside the existing public assets.
import {build} from 'vite';
import {copyFile,readdir,readFile,writeFile} from 'node:fs/promises';
await build({
  configFile:false,publicDir:false,
  build:{
    outDir:'public/motion',emptyOutDir:true,
    rollupOptions:{input:'motion/main.js',output:{entryFileNames:'main.js'}}
  }
});
await copyFile('node_modules/three/LICENSE','public/motion/three-LICENSE.txt');

// Some static hosts return HTML for .pbf assets. Keep a same-origin fallback
// for the bundled Fort vectors, fetched only if the binary tile fails.
for(const file of await readdir('public/assets/fort')){
  if(!file.endsWith('.pbf'))continue;
  const data=await readFile('public/assets/fort/'+file);
  await writeFile('public/motion/'+file.replace('.pbf','.json'),JSON.stringify(data.toString('base64')));
}
