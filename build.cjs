const esbuild = require('esbuild');
const path = require('path');

async function build() {
  // UMD-style IIFE bundle for browser <script> tag
  await esbuild.build({
    entryPoints: ['src/index.js'],
    bundle: true,
    format: 'iife',
    globalName: 'DefuddleLib',
    outfile: 'dist/defuddle.umd.js',
    target: ['es2017'],
    footer: {
      js: [
        'if (typeof module !== "undefined" && module.exports) {',
        '  module.exports = DefuddleLib;',
        '} else if (typeof define === "function" && define.amd) {',
        '  define(function() { return DefuddleLib; });',
        '}',
      ].join('\n'),
    },
  });

  // CommonJS bundle for Node.js require()
  await esbuild.build({
    entryPoints: ['src/index.js'],
    bundle: true,
    format: 'cjs',
    outfile: 'dist/defuddle.cjs.js',
    target: ['node14'],
    platform: 'node',
  });

  console.log('Build complete: dist/defuddle.umd.js and dist/defuddle.cjs.js');
}

build().catch(err => {
  console.error(err);
  process.exit(1);
});
