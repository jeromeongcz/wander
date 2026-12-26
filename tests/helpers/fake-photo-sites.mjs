/** Wikimedia and Openverse, answered inside the test. Everything else goes through as usual. */
export const jpeg=Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=','base64');
export function fakePhotoSites(t){
  const real=globalThis.fetch,seen=[],files=[],state={busy:false,limited:false,commons:12,bytes:jpeg};
  const photo=(host,n,extra={})=>({title:`File:Forest ${n}.jpg`,index:n,imagerepository:host==='commons.wikimedia.org'?'local':'shared',imageinfo:[{mime:'image/jpeg',width:2000,height:1500,thumburl:`https://thumb.wikimedia.org/${n}/330px-${n}.jpg`,url:`https://upload.wikimedia.org/${n}.jpg`,
    descriptionurl:`https://commons.wikimedia.org/wiki/File:Forest_${n}.jpg`,extmetadata:{Artist:{value:`<a href="x">Maker ${n}</a>`},LicenseShortName:{value:'CC BY-SA 4.0'}},...extra}]});
  globalThis.fetch=async(input,init)=>{
    const url=new URL(typeof input==='string'||input instanceof URL?input:input.url),q=url.searchParams;
    if(/^(commons|en)\.wiki[mp]edia\.org$/.test(url.hostname)){
      seen.push({site:url.hostname.split('.')[0],words:q.get('gsrsearch'),all:url.search,agent:new Headers(init?.headers).get('user-agent')});
      if(url.hostname.startsWith('commons')){
        if(state.busy)return Response.json({error:{code:'cirrussearch-too-busy-error'}});
        const from=Number(q.get('gsroffset'));
        return Response.json({query:{pages:Array.from({length:from?2:state.commons},(_,i)=>photo(url.hostname,from+i+1)).concat(from?[]:[photo(url.hostname,90,{thumburl:'https://127.0.0.1/90.jpg'}),photo(url.hostname,91,{mime:'image/svg+xml'}),photo(url.hostname,92,{width:64,height:64})])}});
      }
      if(q.get('gsrsearch'))return Response.json({query:{pages:[{title:'Forest',index:1,pageimage:'Forest_40.jpg'},{title:'Tree',index:2,pageimage:'Forest_41.jpg'}]}});
      return Response.json({query:{pages:q.get('generator')?[photo(url.hostname,42)]:[photo(url.hostname,41),photo(url.hostname,40)]}});
    }
    if(url.hostname==='api.openverse.org'&&!url.pathname.endsWith('/thumb/')){
      seen.push({site:'openverse',words:q.get('q')});
      if(state.limited)return Response.json({},{status:429});
      return Response.json({results:[{title:'Flickr forest',creator:'Ana',license:'by',license_version:'2.0',thumbnail:'https://api.openverse.org/v1/images/7/thumb/',foreign_landing_url:'https://www.flickr.com/7'},{title:'Elsewhere',license:'by',thumbnail:'https://evil.example/7.jpg',foreign_landing_url:'https://www.flickr.com/8'}]});
    }
    if(/^(thumb|upload)\.wikimedia\.org$|^api\.openverse\.org$/.test(url.hostname)){files.push(url.href);return new Response(state.bytes);}
    return real(input,init);
  };
  t.after(()=>{globalThis.fetch=real;});
  return {seen,files,state};
}
