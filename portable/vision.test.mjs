import {test} from 'node:test';
import assert from 'node:assert/strict';
import {visionRoute,parseFit,frameBytes} from '../hosting/vision.mjs';

const config={preview:'0123456789abcdef',model:'test',endpoint:'http://127.0.0.1:8080/v1/chat/completions'};
const origin='https://127.0.0.1:8443';

test('vision output is limited to supported styles and a finite estimate',()=>{
  assert.deepEqual(parseFit('{"style":"cat","hipPercent":61.8,"extra":"text"}'),{style:'cat',hipPercent:62});
  assert.deepEqual(parseFit('{"style":"explorer","hipPercent":52,"details":{"smile":true,"scarf":"#ff2233","hat":"invalid","other":2}}'),
    {style:'explorer',hipPercent:52,details:{smile:true,scarf:'#ff2233'}});
  assert.deepEqual(parseFit('{"style":"unknown"}'),{style:'unknown'});
  for(const value of ['null','invalid','{"style":"wolf"}','{"style":"constructor","hipPercent":50}',
    '{"style":"robot","hipPercent":120}'])assert.throws(()=>parseFit(value));
});

test('vision accepts only a fixed local provider and a same-origin frame',async t=>{
  for(const endpoint of ['http://example.org/v1/chat/completions','http://127.0.0.1/admin',
    'http://10.0.0.1.example.org/v1/chat/completions'])assert.throws(()=>visionRoute({...config,endpoint},origin));
  const route=visionRoute(config,origin);
  assert.equal(route.path,'/preview/'+config.preview+'/vision');
  const calls=t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,config.endpoint);
    assert.equal(options.redirect,'error');
    const body=JSON.parse(options.body);
    assert.equal(body.model,config.model);
    const image=body.messages[0].content[0].image_url.url;
    assert.match(image,/^data:image\/png;base64,iVBOR/);
    return Response.json({choices:[{message:{content:'{"style":"dog","hipPercent":62}'}}]});
  });
  async function request(headers){
    const req={headers:{origin,'content-length':String(frameBytes),'content-type':'application/octet-stream',...headers},
      async *[Symbol.asyncIterator](){yield Buffer.alloc(frameBytes);}};
    const res={writeHead(status){this.status=status;},end(data){this.body=data;}};
    await route.submit(req,res);
    return res;
  }
  assert.equal((await request({origin:'null'})).status,403);
  assert.equal((await request({'content-length':'12'})).status,400);
  assert.equal((await request({'content-type':'text/plain'})).status,415);
  assert.equal(calls.mock.callCount(),0);
  const res=await request({});
  assert.equal(res.status,200);
  assert.deepEqual(JSON.parse(res.body),{style:'dog',hipPercent:62});
  assert.equal((await request({})).status,429);
  assert.equal(calls.mock.callCount(),1);
});
