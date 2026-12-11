#!/usr/bin/env node
/** Sequential, resumable native Nano Banana image generation. Never handles credentials directly. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { values } = parseArgs({ options: {
  manifest: { type: 'string' },
  'dry-run': { type: 'boolean', default: false },
  'pilot-approved': { type: 'boolean', default: false },
  limit: { type: 'string' },
  'retry-failed': { type: 'boolean', default: false },
} });
if (!values.manifest) throw new Error('Use --manifest art/generation-plan.json. Add --dry-run to inspect without generation.');
const manifestPath = path.resolve(values.manifest);
const plan = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
const jobs = plan.jobs ?? [];
const checkpointPath = manifestPath.replace(/\.json$/, '') + '.checkpoint.json';
let checkpoint = { schemaVersion: 1, provider: 'google-genai', jobs: {} };
try { checkpoint = JSON.parse(await fs.readFile(checkpointPath, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const hash = (x) => createHash('sha256').update(x).digest('hex');
async function flush() {
  const temporary = checkpointPath + '.tmp';
  await fs.writeFile(temporary, JSON.stringify(checkpoint, null, 2) + '\n');
  await fs.rename(temporary, checkpointPath);
}
async function run(script, args) {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], { stdio: 'inherit', cwd: root });
    child.on('error', reject);
    child.on('exit', (code) => code === 0 ? resolve() : reject(new Error(`Image generation exited ${code}`)));
  });
}
let done = 0;
const limit = values.limit ? Number(values.limit) : Infinity;
if (!(limit > 0)) throw new Error('--limit must be positive.');
for (const job of jobs) {
  if (!job.id || !job.prompt || !job.output) throw new Error('Each job requires id, prompt, output.');
  if (job.phase !== 'pilot' && !(values['pilot-approved'] || plan.pilotApproved === true)) {
    console.log(`GATED ${job.id}: inspect a vectorized pilot scene before approving mass production.`);
    continue;
  }
  const references = job.references ?? [];
  const referenceHashes = await Promise.all(references.map(async file => hash(await fs.readFile(path.resolve(root, file)))));
  const fingerprint = hash(JSON.stringify({ ...job, referenceHashes }));
  const output = path.resolve(root, job.output);
  const prior = checkpoint.jobs[job.id];
  if (prior?.status === 'complete' && prior.fingerprint === fingerprint) {
    try {
      if (hash(await fs.readFile(output)) === prior.sha256) {
        console.log(`CACHED ${job.id}`);
        continue;
      }
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  if (prior?.status === 'failed' && !values['retry-failed']) {
    console.log(`FAILED ${job.id}: use --retry-failed after resolving the recorded failure.`);
    continue;
  }
  if (values['dry-run']) {
    console.log(JSON.stringify({ id: job.id, output: job.output, background: job.background ?? 'transparent', referenceCount: references.length, fingerprint }));
    continue;
  }
  if (!process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY) {
    throw new Error('Native generation needs GEMINI_API_KEY or GOOGLE_API_KEY in your environment. No generation was attempted.');
  }
  if (done >= limit) break;
  checkpoint.jobs[job.id] = { status: 'running', fingerprint, startedAt: new Date().toISOString() };
  await flush();
  try {
    const args = ['generate', '--prompt', job.prompt, '--out', output,
      '--background', job.background ?? 'transparent', '--size', job.size ?? '4K',
      '--ratio', job.ratio ?? '16:9'];
    for (const ref of references) args.push('--ref', path.resolve(root, ref));
    if (job.model) args.push('--model', job.model);
    await run(path.join(root, '.agents/skills/nano-banana-parallax/scripts/layer_pipeline.mjs'), args);
    checkpoint.jobs[job.id] = { ...checkpoint.jobs[job.id], status: 'complete', completedAt: new Date().toISOString(), sha256: hash(await fs.readFile(output)) };
    done++;
  } catch (error) {
    checkpoint.jobs[job.id] = { ...checkpoint.jobs[job.id], status: 'failed', failedAt: new Date().toISOString(), error: error.message };
    await flush();
    throw error; // Native script handles bounded retry; stop on persistent failure/rate limit.
  }
  await flush();
}
console.log(`Completed ${done} new native image generation job(s).`);
