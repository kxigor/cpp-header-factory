const esbuild = require("esbuild");

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

async function main() {
  const ctx = await esbuild.context({
    entryPoints: ['src/extension.ts'],
    bundle: true,
    format: 'cjs',
    minify: production,
    sourcemap: !production,
    sourcesContent: false,
    platform: 'node',
    outfile: 'dist/extension.js',
    external: ['vscode'],
    logLevel: 'silent',
  });

  if (watch) {
    console.log('[watch] build started');
    await ctx.watch();
    console.log('[watch] build finished');
  } else {
    const result = await ctx.rebuild();
    
    // Вывод ошибок если есть
    if (result.errors.length > 0) {
      console.error('Build failed with errors:');
      result.errors.forEach(error => {
        console.error(`✘ ${error.text}`);
        if (error.location) {
          console.error(`  ${error.location.file}:${error.location.line}:${error.location.column}`);
        }
      });
      process.exit(1);
    }
    
    await ctx.dispose();
  }
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});