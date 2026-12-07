#!/bin/sh
set -eu
start=$(date +%s)
cd /opt/fixtures/hh2
./node_modules/.bin/hardhat compile
node <<'JS'
const {getCompilersDir}=require('hardhat/internal/util/global-dir');
const {CompilerDownloader,CompilerPlatform}=require('hardhat/internal/solidity/compiler/downloader');
(async()=>{const dir=await getCompilersDir(); console.log('HH2 cache',dir); await CompilerDownloader.getConcurrencySafeDownloader(CompilerPlatform.WASM,dir).downloadCompiler('0.8.31',async()=>{},async()=>{});})().catch(e=>{console.error(e);process.exit(1)});
JS
cd /opt/fixtures/hh3
./node_modules/.bin/hardhat compile
node --input-type=module -e 'import {getCacheDir} from "@nomicfoundation/hardhat-utils/global-dir"; console.log("HH3 cache",await getCacheDir())'
cp -a "$XDG_CACHE_HOME/hardhat-nodejs" /opt/compiler-cache
du -sb /opt/compiler-cache
find /opt/compiler-cache -type f -exec sha256sum {} \; > /opt/compiler-cache.sha256
find /opt/compiler-cache -name list.json -exec cat {} \; > /opt/compiler-lists.txt
rm -rf /opt/fixtures/hh2/artifacts /opt/fixtures/hh2/cache /opt/fixtures/hh3/artifacts /opt/fixtures/hh3/cache /opt/warm-home
printf 'cache_preparation_seconds=%s\n' "$(($(date +%s)-start))" | tee /opt/cache-preparation.txt
