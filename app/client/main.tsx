import { createRoot } from 'react-dom/client';
import { Studio } from './studio.tsx';
import './studio.css';
import { installPreviewNetworkGuard } from './preview/demo-api.ts';

installPreviewNetworkGuard();

const root=document.getElementById('root');
if(!root) throw new Error('Missing studio root');
// A hidden browser on this computer opens the page with this address to check shots for an automatic run.
if(location.hash==='#autocheck')void import('./auto-check.ts');
else createRoot(root).render(<Studio/>);
