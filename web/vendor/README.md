# Vendored code

`trystero.js` is the only third-party code the web version runs. It connects the
browsers of a room over WebRTC. Playing or building the game needs no npm.

To regenerate or upgrade it, run this in an empty directory outside the repository:

```bash
npm init -y
npm install trystero@0.27.0 @noble/secp256k1@3.3.0 esbuild@0.28.2
echo "export {joinRoom, getRelaySockets, defaultRelayUrls} from 'trystero'" > trystero.in.js
npx esbuild trystero.in.js --bundle --format=esm --target=es2022 --minify --legal-comments=inline --outfile=trystero.js
```

Keep the `/*! ... */` line at the top of the file up to date, and copy the
licenses of both packages to `LICENSES.txt`.
