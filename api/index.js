import webpush from 'web-push';
import crypto from 'node:crypto';
const messages=['Remember why you started. Protect the money that gets you there.','Your parents deserve your discipline. Stick to your plan.','A missed pump costs nothing. Chasing it can cost plenty.','Protect your capital. Stick to your limit.','You don’t need every trade. You need control.','Don’t try to win it back. One bad decision doesn’t need a second.','Think about the life you’re building before you tap buy.','Session over. Close the charts and come back clear-headed.'];
const equal=(a,b)=>{if(!a||!b)return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&crypto.timingSafeEqual(x,y)};
async function redis(...command){const r=await fetch(process.env.UPSTASH_REDIS_REST_URL,{method:'POST',headers:{Authorization:`Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify(command)});if(!r.ok)throw Error('Storage unavailable');const d=await r.json();if(d.error)throw Error('Storage error');return d.result;}
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function validEndpoint(s){try{const u=new URL(s);return u.protocol==='https:'&&(u.hostname==='web.push.apple.com'||u.hostname.endsWith('.push.apple.com')||u.hostname==='fcm.googleapis.com'||u.hostname.endsWith('.notify.windows.com'))}catch{return false}}
export default async function handler(req,res){try{
 const {VAPID_PUBLIC_KEY,VAPID_PRIVATE_KEY,VAPID_SUBJECT,APP_TOKEN,CRON_SECRET,UPSTASH_REDIS_REST_URL,UPSTASH_REDIS_REST_TOKEN}=process.env;
 if(!VAPID_PUBLIC_KEY||!VAPID_PRIVATE_KEY||!VAPID_SUBJECT||!APP_TOKEN||APP_TOKEN.length<24||!CRON_SECRET||CRON_SECRET.length<24||!UPSTASH_REDIS_REST_URL||!UPSTASH_REDIS_REST_TOKEN)return res.status(503).json({error:'Server configuration incomplete'});
 const url=new URL(req.url,'http://localhost');const path=url.searchParams.has('route')?'/api/'+url.searchParams.get('route'):url.pathname;
 if(path==='/api/key'&&req.method==='GET')return res.json({key:VAPID_PUBLIC_KEY});
 if(path==='/api/subscribe'&&req.method==='POST'){
  if(!equal(req.headers['x-app-token'],APP_TOKEN))return res.status(401).end();
  const {subscription,timezone}=req.body||{};try{if(typeof timezone!=='string')throw Error();new Intl.DateTimeFormat('en',{timeZone:timezone})}catch{return res.status(400).end()}
  if(!validEndpoint(subscription?.endpoint)||!subscription?.keys?.p256dh||!subscription?.keys?.auth)return res.status(400).end();
  const key='lockin:sub:'+hash(subscription.endpoint);await redis('SET',key,JSON.stringify({subscription,timezone}));await redis('SADD','lockin:subscriptions',key);return res.status(204).end();
 }
 if(path==='/api/unsubscribe'&&req.method==='POST'){
  if(!equal(req.headers['x-app-token'],APP_TOKEN))return res.status(401).end();if(typeof req.body?.endpoint!=='string')return res.status(400).end();
  const key='lockin:sub:'+hash(req.body.endpoint);await redis('DEL',key);await redis('SREM','lockin:subscriptions',key);return res.status(204).end();
 }
 if(path==='/api/cron'&&req.method==='GET'){
  if(!equal(req.headers.authorization,`Bearer ${CRON_SECRET}`))return res.status(401).end();webpush.setVapidDetails(VAPID_SUBJECT,VAPID_PUBLIC_KEY,VAPID_PRIVATE_KEY);
  const keys=await redis('SMEMBERS','lockin:subscriptions');let sent=0,failed=0;
  for(const key of keys){const raw=await redis('GET',key);if(!raw){await redis('SREM','lockin:subscriptions',key);continue}const record=typeof raw==='string'?JSON.parse(raw):raw;
   const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:record.timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));const hour=Number(parts.hour);if(hour<16||hour>23)continue;
   const lock='lockin:sent:'+hash(key+`${parts.year}-${parts.month}-${parts.day}-${parts.hour}`);if(await redis('SET',lock,'1','NX','EX',172800)!=='OK')continue;
   try{await webpush.sendNotification(record.subscription,JSON.stringify({title:'LOCK IN',body:messages[hour-16]}),{TTL:300});sent++}catch(e){if(e.statusCode===404||e.statusCode===410){await redis('DEL',key);await redis('SREM','lockin:subscriptions',key)}else{await redis('DEL',lock);failed++;console.error('Push failed',e.statusCode||e.message)}}
  }return res.status(failed?502:200).json({sent,failed});
 }return res.status(404).end();
 }catch(e){console.error('Request failed',e.message);return res.status(500).json({error:'Request failed'})}}
