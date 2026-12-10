// Local-only isolated runtime.
// Lab 1 (CHG-002): apply migrations and sql/seed.sql to a fresh local D1 before tests.
// Lab 2 (specs/002-purchase, T010): two isolated local Workers, each with its own fresh D1:
//   read-only: WRITES_ENABLED=false (committed default; Session 1 tests, AC-ORDER-08)
//   writes:    WRITES_ENABLED=true  (purchase, idempotency, FTS5 sync, concurrency tests)
// Tests read D1 directly with `wrangler d1 execute --local` (TEST_*_D1_STATE), never remote.
import {spawn} from 'node:child_process';
import {mkdtemp, rm, cp, symlink, readFile, writeFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import {resolve, join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
const root = process.cwd();
const temp = await mkdtemp(join(root,'.integration-'));
const workers = [];
const wranglerBin = resolve('node_modules/wrangler/bin/wrangler.js');
const env = {...process.env, CI:'true', WRANGLER_SEND_METRICS:'false'};
const run = (args) => new Promise((res,rej)=>{const p=spawn(process.execPath,[wranglerBin,...args],{cwd:temp,env,stdio:'inherit'});p.once('error',rej);p.once('exit',c=>c===0?res():rej(new Error(`wrangler ${args.slice(0,3).join(' ')} exited ${c}`)));});
async function freePort() {
  const server = createServer();
  await new Promise((res,rej)=>{server.once('error',rej);server.listen(0,'127.0.0.1',res);});
  const port = server.address().port;
  await new Promise(res=>server.close(res));
  return port;
}
async function startWorker(state, writes) {
  // Fresh local fixture (never remote): migrations, then the seed.
  await run(['d1','migrations','apply','DB','--local','--config','wrangler.json','--persist-to',state]);
  // The seed is passed with --command=<sql> (one argument, so leading '--' comments are not parsed as flags), not --file: wrangler 4.50.0 `d1 execute --file` intermittently fails with
  // "A FileHandle object was closed during garbage collection" (seen 2026-12-08 on Node 22 and Node 26).
  await run(['d1','execute','DB','--local','--config','wrangler.json','--persist-to',state,`--command=${await readFile(join(temp,'sql','seed.sql'),'utf8')}`]);
  // Lab 3 (specs/004-university-textbook-store): extension seed after the common seed.
  await run(['d1','execute','DB','--local','--config','wrangler.json','--persist-to',state,`--command=${await readFile(join(temp,'sql','seed-extension.sql'),'utf8')}`]);
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;
  const worker = spawn(process.execPath,[wranglerBin,'dev','--local','--config','wrangler.json','--ip','127.0.0.1','--port',String(port),'--persist-to',state,'--var',`WRITES_ENABLED:${writes}`],{cwd:temp,env,stdio:'inherit'});
  workers.push(worker);
  for(let i=0;i<120;i++) {
    if(worker.exitCode!==null) break;
    try {if((await fetch(`${url}/api/health`,{signal:AbortSignal.timeout(1000)})).ok) return url;} catch {}
    await sleep(500);
  }
  throw new Error('Local Worker did not start or D1 health failed');
}
try {
  for (const name of ['src','public','migrations','sql']) await cp(join(root,name),join(temp,name),{recursive:true});
  await symlink(join(root,'node_modules'),join(temp,'node_modules'),process.platform === 'win32' ? 'junction' : 'dir');
  // A fixed, local-only config: never inherit remote resources or .dev.vars.
  const config = JSON.parse(await readFile(join(root,'wrangler.jsonc'),'utf8'));
  const local = {name:'bookstore-integration',main:'src/index.ts',compatibility_date:config.compatibility_date,assets:config.assets,d1_databases:[{binding:'DB',database_name:'bookstore-test',database_id:'00000000-0000-0000-0000-000000000001',migrations_dir:'migrations'}],ratelimits:config.ratelimits,vars:{WRITES_ENABLED:'false',DEV_ROUTES:'false',SEMANTIC_MIN_SCORE:config.vars.SEMANTIC_MIN_SCORE,GENERATION_MODEL:config.vars.GENERATION_MODEL}};
  // Lab 3 (specs/003-events-recommendation FR-TEST-01): no Queue, AI or Vectorize bindings here, so tests never reach
  // remote services. Without ORDER_QUEUE every publication fails and events stay in the outbox (recoverable publication).
  await writeFile(join(temp,'wrangler.json'),JSON.stringify(local));
  const readState = join(temp,'state'), writeState = join(temp,'state-writes');
  const readUrl = await startWorker(readState, 'false');
  const writeUrl = await startWorker(writeState, 'true');
  const tests = spawn(process.execPath,[resolve('node_modules/vitest/vitest.mjs'),'run','--config','vitest.integration.config.ts',...process.argv.slice(2)],{cwd:root,env:{...env,
    TEST_BASE_URL:readUrl, TEST_WRITE_BASE_URL:writeUrl,
    TEST_D1_CONFIG:join(temp,'wrangler.json'), TEST_D1_STATE:readState, TEST_WRITE_D1_STATE:writeState},stdio:'inherit'});
  const code=await new Promise((res,rej)=>{tests.once('error',rej);tests.once('exit',res);});
  if(code!==0) process.exitCode=1;
} finally {
  for (const worker of workers) if(worker.exitCode===null) {worker.kill(); await Promise.race([new Promise(res=>worker.once('exit',res)),sleep(2500)]);}
  await rm(temp,{recursive:true,force:true,maxRetries:3,retryDelay:200});
}
