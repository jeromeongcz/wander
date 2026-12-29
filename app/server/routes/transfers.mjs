import { next, idRoute, Fault, jsonBody, reply } from '../http.mjs';

/** Import, export and backups. Answers the request, or returns `next` when the address is not one of these. */
export async function transferRoutes({req,res,url,p,method},{contentTransfers,rangeResponse,transfers}){
  if(method==='GET'&&p==='/api/transfers/catalog')return reply(res,200,contentTransfers.catalog(url.searchParams.get('kind')));
  if(method==='POST'&&p==='/api/transfers/export')return reply(res,202,contentTransfers.export(await jsonBody(req,9_000_000)));
  if(method==='POST'&&p==='/api/transfers/upload/start')return reply(res,202,contentTransfers.reserveUpload(await jsonBody(req,2_000)));
  if(method==='POST'&&p==='/api/transfers/upload')return reply(res,202,await contentTransfers.upload(req,url.searchParams.get('jobId')??undefined));
  if(method==='POST'&&p==='/api/transfers/preview')return reply(res,202,contentTransfers.preview(await jsonBody(req,128_000)));
  if(method==='POST'&&p==='/api/transfers/import')return reply(res,202,contentTransfers.import(await jsonBody(req,128_000)));
  if(method==='GET'&&p==='/api/transfers/history')return reply(res,200,contentTransfers.history());
  if(method==='GET'&&p==='/api/transfers/safety')return reply(res,200,await contentTransfers.safetyCopies());
  if(method==='POST'&&p==='/api/transfers/safety/delete')return reply(res,200,await contentTransfers.deleteSafetyCopy(await jsonBody(req,2_000)));
  if(method==='GET'&&p==='/api/transfers/exports')return reply(res,200,await contentTransfers.savedExports());
  if(method==='POST'&&p==='/api/transfers/exports/delete')return reply(res,200,await contentTransfers.deleteSavedExport(await jsonBody(req,2_000)));
  const packageResult=idRoute('transfers','/result').exec(p);
  if(method==='GET'&&packageResult)return reply(res,200,contentTransfers.result(packageResult[1]));
  const packageDownload=idRoute('transfers','/download').exec(p);
  if(['GET','HEAD'].includes(method)&&packageDownload){res.setHeader('content-disposition','attachment; filename="WanderHub-'+packageDownload[1]+'.wanderhub"');return rangeResponse(req,res,contentTransfers.file(packageDownload[1]),'application/octet-stream');}
  if(method==='POST'&&p==='/api/transfers/inspect'){
    if(contentTransfers.busy()||contentTransfers.needsRestart())throw new Fault(409,'Wait for the transfer and any required restart before inspecting coverage.');
    return reply(res,202,transfers.start(await jsonBody(req,128_000)));
  }
  const transferReport=idRoute('transfers','/report').exec(p);
  if(method==='GET'&&transferReport)return reply(res,200,transfers.report(transferReport[1]));
  return next;
}
