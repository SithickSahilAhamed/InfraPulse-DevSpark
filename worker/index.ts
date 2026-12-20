import community from './community.html?raw';
import reviewRules from './review.js?raw';
import metrics from './metrics.js?raw';
import sequence from './sequence.js?raw';
import page from './field.html?raw';
import { teamApi } from './team.js';
const app=page.replace('<!-- scheduling -->',()=>'<script type="module">'+sequence+'\n' +metrics+'\n'+reviewRules+'\nObject.assign(window,{stageFindings,workReview,previousFeatures,planSequence,screenEvidence,deliveryModel,briefData});</script>');
export default {
 async fetch(request:Request, env:any) {
  const url=new URL(request.url);
  if(url.pathname==='/api/team')return teamApi(request,env.DB,env);
  if(url.pathname.startsWith('/p/'))return new Response(community,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'strict-origin-when-cross-origin','X-Content-Type-Options':'nosniff'}});
  if(url.pathname==='/'||url.pathname==='/index.html')return new Response(app,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Permissions-Policy':'geolocation=(self), camera=(self), microphone=()'}});
  return new Response('Unknown page',{status:404});
 }
};
