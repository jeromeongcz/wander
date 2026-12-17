import type {IncomingHttpHeaders,IncomingMessage,ServerResponse} from 'node:http';
export type RemoteAccess={hosts:Set<string>;origins:Set<string>};
export function loadLocalEnvironment(path:string):void;
export function readPort(value:string|undefined):number;
export function readRemoteAccess(env?:NodeJS.ProcessEnv):RemoteAccess;
export function requestAccess(req:{headers:IncomingHttpHeaders;method?:string},port:number,development:boolean,remote:RemoteAccess):'host'|'origin'|null;
export function trustedLocalRequest(req:{headers:IncomingHttpHeaders},port:number):boolean;
export function createRemoteLogin(env:NodeJS.ProcessEnv,remote:RemoteAccess,options?:{now?:()=>number}):(req:IncomingMessage,res:ServerResponse,port:number)=>Promise<boolean>;
