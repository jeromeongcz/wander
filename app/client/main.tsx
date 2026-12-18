import { createRoot } from 'react-dom/client';
import { Studio } from './studio.tsx';
import './studio.css';
import { installPreviewNetworkGuard } from './preview/demo-api.ts';

installPreviewNetworkGuard();

const root=document.getElementById('root');
if(!root) throw new Error('Missing studio root');
createRoot(root).render(<Studio/>);
