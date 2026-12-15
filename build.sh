cp node_modules/solc/soljson.js docs/
npx esbuild engine.js --bundle --inject:./shim.js --outfile=runtime.tmp.js --minify && node pack.cjs && npx esbuild app.js --bundle --loader:.woff2=file --loader:.woff=file --outfile=docs/app.js --minify
