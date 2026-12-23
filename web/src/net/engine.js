// Loads the Go server (engine, rules and protocol) compiled to WebAssembly.
// Only the browser that hosts a room needs it.

let loading

export function loadEngine(base = new URL('../../', import.meta.url)) {
  loading ??= start(base).catch(error => {
    loading = undefined // let the player retry
    throw error
  })
  return loading
}

async function start(base) {
  await import(new URL('wasm_exec.js', base).href)
  const go = new globalThis.Go()
  const response = await fetch(new URL('loba.wasm', base))
  if (!response.ok) throw new Error(`loba.wasm: HTTP ${response.status}`)
  const {instance} = await WebAssembly.instantiate(await response.arrayBuffer(), go.importObject)
  go.run(instance)
  return globalThis.lobaCreateRoom
}
