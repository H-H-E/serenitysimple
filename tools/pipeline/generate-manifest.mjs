#!/usr/bin/env node
/**
 * Serenity Power — Generation Manifest & Nano Banana Wrapper.
 *
 * Tracks resumable generation tasks for both:
 *   1. Built-in Nano Banana generation (artifact staging -> source-artwork/)
 *   2. External GEMINI_API_KEY headless runs via skills/nano-banana-parallax/scripts/layer_pipeline.mjs
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';

const ROOT = path.resolve(process.cwd());
const SKILL_PIPELINE = path.join(ROOT, 'skills/nano-banana-parallax/scripts/layer_pipeline.mjs');

function main() {
  const { values } = parseArgs({
    options: {
      plan: { type: 'string', default: 'source-artwork/generation-plan.json' },
      run: { type: 'boolean', default: false },
    },
  });

  const planPath = path.resolve(ROOT, values.plan);
  if (!fs.existsSync(planPath)) {
    console.log(`No generation plan at ${planPath} yet.`);
    return;
  }

  const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
  const pending = [];
  const complete = [];

  for (const job of plan.jobs || []) {
    const outAbs = path.resolve(ROOT, job.out);
    if (fs.existsSync(outAbs) && fs.statSync(outAbs).size > 4096) {
      complete.push(job);
    } else {
      pending.push(job);
    }
  }

  console.log(`Generation Status: ${complete.length}/${(plan.jobs || []).length} cached complete, ${pending.length} pending.`);
  if (!values.run || pending.length === 0) return;

  if (!process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY) {
    console.log('No GEMINI_API_KEY set; run pending jobs via built-in Nano Banana generate_image tool.');
    process.exit(0);
  }

  for (const job of pending) {
    const args = [
      SKILL_PIPELINE,
      'generate',
      '--background', job.background || 'opaque',
      '--ratio', job.ratio || '16:9',
      '--size', job.size || '4K',
      '--prompt', job.prompt,
      '--out', path.resolve(ROOT, job.out),
    ];
    for (const ref of job.refs || []) {
      args.push('--ref', path.resolve(ROOT, ref));
    }
    console.log(`Generating via layer_pipeline.mjs -> ${job.out}`);
    execFileSync('node', args, { stdio: 'inherit' });
  }
}

main();
