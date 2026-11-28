import test from 'node:test';
import assert from 'node:assert/strict';
import { aiJson, getProviderConfig, setProviderConfig } from '../src/ai';

test('vision failover validates the JSON and keeps provider credentials private', async t => {
  const original = getProviderConfig().providers;
  const testKey = 'in-process-test-key';
  const chain = ['openrouter','groq'].map(id => original.find(p=>p.id===id)!);
  setProviderConfig(chain.map(p => ({...p, apiKey: testKey, enabled:true})));
  const urls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    urls.push(url);
    const body = JSON.parse(String(options.body));
    assert.match(body.messages[1].content[1].image_url.url, /^data:image\/jpeg;base64,/);
    if (url.includes('openrouter.ai')) return new Response(null, {status: 429});
    return Response.json({model:'fixture', choices:[{message:{content:'{"title":"Mavi matara"}'}}]});
  });
  const result = await aiJson({system:'test', input:{locale:'tr'}, image:{base64:'AA==',mime:'image/jpeg'},
    validate:(v):v is {title:string} => !!v && typeof v === 'object' && 'title' in v && typeof v.title === 'string'});
  assert.equal(result?.data.title, 'Mavi matara');
  assert.equal(result?.provider, 'groq · fixture');
  assert.equal(urls.length, 2);
  assert.ok(!JSON.stringify(getProviderConfig()).includes(testKey));
  assert.throws(() => setProviderConfig([{id:'groq',baseURL:'https://example.com'}]));
});
