// Software fixture only. Production enrollment must verify hardware attestation.
import {generateKeyPairSync,createHash,sign} from 'node:crypto';
import {isoCBOR} from '@simplewebauthn/server/helpers';
export function fixture(){
 const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'P-256'});
 const {x,y}=publicKey.export({format:'jwk'});
 const cose=isoCBOR.encode(new Map([[1,2],[3,-7],[-1,1],[-2,Buffer.from(x,'base64url')],[-3,Buffer.from(y,'base64url')]]));
 const origin='https://test',id='Y3JlZGVudGlhbA';
 const digest=v=>createHash('sha256').update(v).digest();
 const enc=v=>Buffer.from(v).toString('base64url');
 return {key:{id,origin,publicKey:enc(cose)},assertion(challenge,flags=5){
  const client=Buffer.from(JSON.stringify({challenge,origin,type:'webauthn.get'}));
  const auth=Buffer.concat([digest('test'),Buffer.from([flags,0,0,0,1])]);
  const signature=sign('sha256',Buffer.concat([auth,digest(client)]),privateKey);
  return {id,rawId:id,type:'public-key',clientExtensionResults:{},response:{
   clientDataJSON:enc(client),authenticatorData:enc(auth),signature:enc(signature)}};
 }};
}
