/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  // Standard-Shim aus dem Vite-Vue-Template: Für .vue-Importe sind Props und Daten
  // bewusst untypisiert. Die echte Typprüfung übernimmt vue-tsc.
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type, @typescript-eslint/no-explicit-any
  const component: DefineComponent<{}, {}, any>
  export default component
}
