import { defineConfig } from 'vite';

const safeLabel=(value:string|undefined,max=120)=>value&&/^[\w./-]+$/.test(value)?value.slice(0,max):'';
const buildInfo={
  branch:safeLabel(process.env.VERCEL_GIT_COMMIT_REF??process.env.GITHUB_HEAD_REF),
  commit:safeLabel(process.env.VERCEL_GIT_COMMIT_SHA??process.env.GITHUB_SHA,64),
  pullRequest:safeLabel(process.env.VERCEL_GIT_PULL_REQUEST_ID??process.env.GITHUB_PR_NUMBER,12),
};

// Static-only bundle for the Vercel demo. This deliberately does not import vite.config.ts:
// the local config reads .env and sets a development API proxy to the user's local server.
export default defineConfig({
  envDir:false,
  envPrefix:[],
  plugins:[{
    name:'synthetic-preview-media',
    configurePreviewServer(server){
      server.middlewares.use((req,_res,next)=>{
        if(req.method==='GET'&&/^\/api\/assets\/[^/?]+(?:\?.*)?$/.test(req.url??''))req.url='/demo-media/preview-scene.svg';
        next();
      });
    },
  }],
  define:{
    __WANDERHUB_PREVIEW__:'true',
    __WANDERHUB_BUILD_INFO__:JSON.stringify(buildInfo),
  },
  build:{outDir:'dist-preview',emptyOutDir:true},
});
