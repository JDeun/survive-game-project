import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {artwork, peopleArtwork, portraitArtwork, scaledPortraits, itemArtwork, vehicleArtwork, glyphArtwork,
 markerArtwork, endingArtwork, placeVariants} from './artwork.mjs';
import {sourceFiles} from './map.mjs';
import {audioFiles} from './audio.mjs';
export const security={
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob:; media-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
 'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
};
export const allowed=new Map([
 ['/prototype/index.html','text/html; charset=utf-8'],['/prototype/style.css','text/css; charset=utf-8'],['/prototype/app.mjs','text/javascript; charset=utf-8'],['/prototype/model.mjs','text/javascript; charset=utf-8'],
 ['/src/simulation/core.mjs','text/javascript; charset=utf-8'],['/src/simulation/contracts.mjs','text/javascript; charset=utf-8'],['/src/simulation/termination.mjs','text/javascript; charset=utf-8'],
 ['/scenarios/winter-evacuation-demo.json','application/json; charset=utf-8'],['/scenarios/winter-disruption-demo.json','application/json; charset=utf-8']
]);
for (const name of ['physiology', 'district', 'neighbors', 'incidents', 'actions', 'campaign','equipment','dialogue','history','slots','commands','selected','radio','resources'])
 allowed.set('/src/simulation/'+name+'.mjs','text/javascript; charset=utf-8');
for (const src of Object.values(audioFiles))
 allowed.set(new URL(src,'http://localhost/prototype/').pathname,'audio/wav');
for (const src of sourceFiles) allowed.set(src,'application/json; charset=utf-8');
allowed.set('/prototype/map.mjs','text/javascript; charset=utf-8');
allowed.set('/prototype/audio.mjs','text/javascript; charset=utf-8');
allowed.set('/prototype/font.css','text/css; charset=utf-8');
allowed.set('/prototype/assets/font/NotoSansKR-VF.ttf','font/ttf');
allowed.set('/prototype/assets/font/OFL.txt','text/plain; charset=utf-8');
allowed.set('/experiments/u151-review/assets/style-b.png','image/png');
allowed.set('/prototype/artwork.mjs','text/javascript; charset=utf-8');
for (const {src} of [artwork, peopleArtwork, portraitArtwork, ...Object.values(scaledPortraits), itemArtwork, vehicleArtwork,
 glyphArtwork, markerArtwork, endingArtwork, placeVariants].flatMap(Object.values))
 allowed.set(new URL(src,'http://localhost/prototype/').pathname,'image/png');
allowed.set('/prototype/game.html','text/html; charset=utf-8');
allowed.set('/prototype/game.mjs','text/javascript; charset=utf-8');
allowed.set('/prototype/game.css','text/css; charset=utf-8');
allowed.set('/prototype/saves.mjs','text/javascript; charset=utf-8');
for(const name of ['ODbL-1.0.txt','Electron.txt','NOTICE.txt','Chromium.html'])allowed.set('/licenses/'+name,'text/plain; charset=utf-8');
for(const name of ['/RegionPackage.json','/licenses/osm-objects.json','/licenses/osm-paths.json'])allowed.set(name,'application/json; charset=utf-8');
export const server=createServer(async(req,res)=>{
 for(const [key,value] of Object.entries(security))res.setHeader(key,value);
 const path=req.url.split('?', 1)[0];
 if(path==='/'){res.writeHead(302,{Location:'/prototype/game.html'});res.end();return}
 if(!['GET','HEAD'].includes(req.method)||!allowed.has(path)){res.writeHead(404);res.end('Not found');return}
 try{const data=await readFile(new URL('..'+path,import.meta.url));res.writeHead(200,{'Content-Type':allowed.get(path),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:data)}catch{res.writeHead(500);res.end('Unable to read prototype file')}
});
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const port=Number(process.env.PORT??4173);
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid PORT');
 server.listen(port,'127.0.0.1',()=>console.log("'Til When? · http://127.0.0.1:"+port+"/"));
}
