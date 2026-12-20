// The worker serves raw HTML. Emit its ES modules alongside the existing public assets.
import {build} from 'vite';
import {copyFile} from 'node:fs/promises';
await build({
  configFile:false,publicDir:false,
  build:{
    outDir:'public/motion',emptyOutDir:true,
    rollupOptions:{input:'motion/main.js',output:{entryFileNames:'main.js'}}
  }
});
await copyFile('node_modules/three/LICENSE','public/motion/three-LICENSE.txt');
