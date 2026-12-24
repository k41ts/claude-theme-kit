import { expect, test } from 'claude-code/testing'

const STATUS = {
  plugin: 'hacker-look',
  component: 'StatusLine',
  requestId: 'site:status-line',
  surface: 'terminal',
  props: { text: null, isManaged: false, isWorking: false, maxRows: 5, columns: 100 },
} as const
const TURN = { reason: 'answer', answer: 'hi', durationMs: 10, isAborted: false, turnId: 't1' } as const

test('the marker shows once Claude has answered, not when a helper has', async ($, on) => {
  on('turn.complete', () => ({ text: '' }))

  const ui = await $.ui.mount(STATUS)
  const marker = async () => (await ui.find({ type: 'Text' }))?.props.backgroundColor

  expect(await marker()).toBe(undefined)
  await $.turn.complete({ ...TURN, agentId: 'a1' })
  expect(await marker()).toBe(undefined)
  await $.turn.complete(TURN)
  expect(await marker()).toBe('#021D0B')
  await ui.unmount()
})
