import { expect, mock, test } from 'claude-code/testing'

const STATUS = {
  plugin: 'hacker-look',
  component: 'StatusLine',
  requestId: 'site:status-line',
  surface: 'terminal',
  props: { text: null, isManaged: false, isWorking: false, maxRows: 5, columns: 100 },
} as const
const TURN = { reason: 'answer', answer: 'hi', durationMs: 10, isAborted: false, turnId: 't1' } as const

test('frames play once Claude has answered, rest in between, and stop with a prompt', async ($, on) => {
  const clock = mock.clock(on)
  on('turn.complete', () => ({ text: '' }))
  on('prompt.submit', (_, e) => ({ text: e.text }))

  const ui = await $.ui.mount(STATUS)
  const marker = async () => (await ui.find({ type: 'Text' }))?.props.backgroundColor

  await $.turn.complete({ ...TURN, agentId: 'a1' })
  await clock.advance(2150)
  expect(await marker()).toBe(undefined)

  await $.turn.complete(TURN)
  await clock.advance(2000)
  expect(await marker()).toBe(undefined)
  await clock.advance(110)
  expect(await marker()).toBe('#021d40')
  await clock.advance(62)
  expect(await marker()).toBe('#021d42')
  await clock.advance(31 * 62)
  expect(await marker()).toBe(undefined)

  await clock.advance(2600)
  expect(await marker()).toBe('#021d7e')
  await $.prompt.submit({ text: 'ok', wait: false, origin: { kind: 'composer' } })
  expect(await marker()).toBe(undefined)
  await clock.advance(9000)
  expect(await marker()).toBe(undefined)
  await ui.unmount()
})
