#!/usr/bin/env node
import fs from 'node:fs/promises';
import { optimize } from 'svgo';
const [source, destination, prefix = 'asset', precision = '2'] = process.argv.slice(2);
if (!source || !destination) throw new Error('Usage: optimize-svg.mjs input.svg output.svg id-prefix [precision]');
const data = await fs.readFile(source, 'utf8');
const result = optimize(data, {
  multipass: true,
  floatPrecision: Number(precision),
  plugins: [
    { name: 'preset-default', params: { overrides: { cleanupIds: false } } },
    { name: 'prefixIds', params: { prefix, delim: '-' } },
    'removeDimensions'
  ]
});
await fs.writeFile(destination, result.data);
