/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>
  export default component
}

// Declare the open-agent-seal UMD module
declare module '../../../server/src/index.ts' {
  export * from '../../../server/src/index'
}
