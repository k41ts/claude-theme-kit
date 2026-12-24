export type Typed = number

declare module 'claude-code' {
  interface PluginState {
    'hacker-look': { typed: Typed; isAnswered: boolean }
  }
}
