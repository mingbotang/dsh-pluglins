import { createRuntime, resolveConfig } from './server/runtime.js'

export const inject = ['webServer', 'connection']

export function apply(ctx, config) {
  const runtime = createRuntime(resolveConfig(config), {
    // webServer HTTP resources receive no Peer; use the Web connection's
    // Host/Origin fence and browser/API credential admission.
    admit: (request) => ctx.connection.admit({ headers: request.headers }),
  })
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/etf-api',
    resource: (request, peer) => runtime.handle(request, peer),
  }))
  ctx.effect(() => () => runtime.dispose())
}
