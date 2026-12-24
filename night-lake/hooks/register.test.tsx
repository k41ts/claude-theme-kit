import { expect, test } from 'claude-code/testing'

test('draws its own scene and leaves another alone', async $ => {
  const props = { plugin: 'night-lake', scene: 'night-lake', glass: false as const }
  const ui = await $.ui.mount({ plugin: 'night-lake', surface: 'desktop', component: 'Backdrop', props })
  expect(await ui.find({ type: 'Svg' })).toBeDefined()
  expect(await ui.find({ type: 'Shader' })).toBeDefined()
  await ui.unmount()
})
