import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

const GREETING = 'Halo. Mau ngerjain apa hari ini?'
const FRAME_MS = 62
// What glitch.hlsl plays while Claude waits: a frame's number, or null for a rest, and for how long.
const SCRIPT: readonly (readonly [number | null, number])[] = [
  [null, 2100],
  ...Array.from({ length: 31 }, (_, i) => [i, FRAME_MS] as const),
  [null, 2650],
  ...Array.from({ length: 4 }, (_, i) => [31 + i, FRAME_MS] as const),
]

/** The color glitch.hlsl reads: green says it is ours, blue which frame, red which round. */
const toMarker = (frame: number, round: number) =>
  `#${[2 + 2 * (round % 8), 29, 64 + 2 * frame].map(n => n.toString(16).padStart(2, '0')).join('')}`

const typed = atom({ plugin: 'hacker-look', key: 'typed' } as const, 0)
const marker = atom({ plugin: 'hacker-look', key: 'marker' } as const, null)

let timer: { cancel: () => void } | undefined
let isWaiting = false
let run = 0

async function calm($: EngineInterface): Promise<void> {
  if (!isWaiting) {
    return
  }

  isWaiting = false
  run += 1
  timer?.cancel()
  await update($, marker, () => null)
}

async function play($: EngineInterface, id: number, index: number, round: number): Promise<void> {
  const [frame, ms] = SCRIPT[index] ?? [null, 1000]
  if (id !== run) {
    return
  }

  await update($, marker, () => (frame === null ? null : toMarker(frame, round)))
  if (id !== run) {
    return
  }

  const isLast = index + 1 >= SCRIPT.length
  timer = $.clock.after(ms, () => play($, id, isLast ? 0 : index + 1, isLast ? round + 1 : round))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    let count = 0
    await update($, typed, () => 0)
    const timer = $.clock.every(55, async () => {
      count += 1
      await update($, typed, () => count)
      if (count >= GREETING.length) {
        timer.cancel()
      }
    })

    return result
  })

  on('prompt.submit', async ($, e, next) => {
    await calm($)

    return next(e)
  })

  // The first key of an answer calms the screen: typed, or a prompt from the history.
  on('prompt.edit', async ($, e, next) => {
    const box = await next(e)
    if (box.text !== '') {
      await calm($)
    }

    return box
  })

  on('prompt.change', async ($, e, next) => {
    if (e.text !== '') {
      await calm($)
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    // A helper agent's turn ends here too, with Claude still at work.
    if (e.agentId === undefined) {
      await calm($)
      isWaiting = true
      run += 1
      await play($, run, 0, 0)
    }

    return result
  })

  on('ui.render', { component: 'Welcome' }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const count = await read($, typed)
    const isTyping = count < GREETING.length

    // One row less beneath, here and under a reply: the prompt sits close, as in cmd.
    return (
      <Box marginBottom={-1}>
        <Text color="#8CFFA8">{`● ${GREETING.slice(0, count)}${isTyping ? '█' : ''}`}</Text>
      </Box>
    )
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const { Box } = $.ui.resolve(e)

    return <Box marginBottom={-1}>{await next(e)}</Box>
  })

  on('ui.render', { component: 'UserMessage' }, ($, e, next) => {
    if (e.props.origin.kind !== 'composer') {
      return next(e)
    }

    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box marginTop={1}>
        <Text color="#E4FFEA">{`> ${e.props.text}`}</Text>
      </Box>
    )
  })

  on('ui.render', { component: 'Placeholder' }, ($, e, next) =>
    next({ ...e, props: { ...e.props, text: '' } }))

  on('ui.render', { component: 'InfoNotice' }, ($, e) => {
    const { Box } = $.ui.resolve(e)

    return <Box />
  })

  on('ui.render', { component: 'TurnDuration' }, ($, e) => {
    const { Box } = $.ui.resolve(e)

    return <Box />
  })

  // One row under the prompt, blank to the eye. It stays, so the prompt does not jump.
  on('ui.render', { component: 'StatusLine' }, async ($, e) => {
    const { Text } = $.ui.resolve(e)
    const color = await read($, marker)

    return color === null || e.props.isWorking
      ? <Text> </Text>
      : <Text backgroundColor={color}>{'    '}</Text>
  })

  on('ui.render', { component: 'PromptHint' }, ($, e) => {
    const { Box } = $.ui.resolve(e)

    return <Box />
  })
}
