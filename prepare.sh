#!/bin/sh
set -e
node --check play.mjs
node --check model.mjs
node_modules/.bin/esbuild play.mjs --bundle --minify --target=safari15,chrome96 --outfile=public/wild3.js
