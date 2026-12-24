import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

const GREETING = 'Halo. Mau ngerjain apa hari ini?'
// glitch.hlsl looks for a cell of exactly this color, and shakes the screen while it is there.
const MARKER = '#021D0B'

const typed = atom({ plugin: 'hacker-look', key: 'typed' } as const, 0)
const isAnswered = atom({ plugin: 'hacker-look', key: 'isAnswered' } as const, false)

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
    await update($, isAnswered, () => false)

    return next(e)
  })

  // The first key of an answer calms the screen: typed, or a prompt from the history.
  on('prompt.edit', async ($, e, next) => {
    const box = await next(e)
    if (box.text !== '' && (await read($, isAnswered))) {
      await update($, isAnswered, () => false)
    }

    return box
  })

  on('prompt.change', async ($, e, next) => {
    if (e.text !== '' && (await read($, isAnswered))) {
      await update($, isAnswered, () => false)
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    // A helper agent's turn ends here too, with Claude still at work.
    if (e.agentId === undefined) {
      await update($, isAnswered, () => true)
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
    const isWaiting = (await read($, isAnswered)) && !e.props.isWorking

    return isWaiting ? <Text backgroundColor={MARKER}>{'    '}</Text> : <Text> </Text>
  })

  on('ui.render', { component: 'PromptHint' }, ($, e) => {
    const { Box } = $.ui.resolve(e)

    return <Box />
  })
}
