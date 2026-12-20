import {isoBase64URL} from '@simplewebauthn/server/helpers';
import {verifyAuthenticationResponse} from '@simplewebauthn/server';

function requireValid(ok,message,status=403){
 if(!ok)throw Object.assign(Error(message),{status});
}
function setting(env,key,p,role){
 const raw=env[key];
 if(!raw)return null;
 const config=JSON.parse(raw);
 return config[p.id]?.[role]??null;
}
// Only an operator-enrolled, device-bound credential is accepted. The browser
// cannot choose the trusted key, relying party, vendor or expected origin.
export function deviceFor(env,p,role){
 return setting(env,'IP_FIELD_KEYS',p,role);
}
export async function checkDevice(device,assertion,challenge){
 try{
  const origin=new URL(device.origin);
  if(origin.protocol!=='https:'||origin.origin!==device.origin||assertion.id!==device.id)throw Error();
  const result=await verifyAuthenticationResponse({
   response:assertion,expectedChallenge:challenge,expectedOrigin:device.origin,
   expectedRPID:origin.hostname,requireUserVerification:true,
   credential:{id:device.id,publicKey:isoBase64URL.toBuffer(device.publicKey),counter:0}
  });
  if(result.verified&&result.authenticationInfo.credentialDeviceType==='singleDevice'&&
    !result.authenticationInfo.credentialBackedUp)return;
 }catch{}
 requireValid(false,'Device verification failed. Use the enrolled security key and retake the photo.');
}

export function destination(env,p,j){
 if(!/^sk_test_[a-zA-Z0-9]+$/.test(env.IP_STRIPE_TEST_KEY||''))return null;
 const account=setting(env,'IP_TEST_ACCOUNTS',p,j.vendorId);
 return /^acct_[a-zA-Z0-9]+$/.test(account||'')?account:null;
}
// Mirror an already recorded simulation in Stripe Connect test mode only.
// Bounded retries stay inside the provider's minimum idempotency lifetime.
export async function testTransfer(env,p,j){
 const account=destination(env,p,j),receipt=j.receipt;
 requireValid(account,'Stripe test payments are not configured for this vendor.',503);
 requireValid(receipt?.bill&&receipt.rev===j.history.length&&j.paid&&receipt.at===j.paid,'Record a current simulated settlement first.',400);
 if(receipt.sandbox)return receipt.sandbox;
 const age=Date.now()-Date.parse(receipt.at);
 requireValid(age>=0&&age<23*3600000,'Sandbox replay window closed. Check the test dashboard.',400);
 const amount=receipt.net*100;
 requireValid(Number.isSafeInteger(amount)&&amount>0,'A positive net amount in paise is required.',400);
 let data;
 try{
  const res=await fetch('https://api.stripe.com/v1/transfers',{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
   headers:{Authorization:'Bearer '+env.IP_STRIPE_TEST_KEY,'Idempotency-Key':'ip-'+p.id+'-'+receipt.bill},
   body:new URLSearchParams({amount:String(amount),currency:'inr',destination:account})
  });
  if(res.ok)data=await res.json();
 }catch{}
 requireValid(data?.livemode===false&&data.object==='transfer'&&/^tr_[a-zA-Z0-9]+$/.test(data.id)&&
  data.destination===account&&data.amount===amount&&data.currency==='inr'&&!data.reversed,
  'Test transfer unconfirmed. Check the Stripe sandbox before retrying.',502);
 return {id:data.id,at:new Date(Date.now()).toISOString()};
}
