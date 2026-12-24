import type { ElementConstructor, EngineInterface, Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { SCENE } from './scene.js'

// 1. The scene's name. Any short name does.
const SCENE_NAME = 'night-lake'

// 2. The app's colors. `makeColors` works out the rest and lists what is hard to read.
const { theme, problems } = makeColors({
  label: 'Night Lake',
  only: 'dark',
  roles: { accent: '#4f8fd6', danger: '#e5534b', success: '#4fa98a', warning: '#d9a441', pro: '#a07be0' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#080c15',
        'surface-1': '#0d131f',
        'surface-2': '#131b29',
        'surface-3': '#1a2434',
        'text-primary': '#eaf1f7',
        'text-secondary': '#bfccd9',
        'text-muted': '#97a7b8',
      },
    },
  },
})

const LOOK: ThemeSetArgs = {
  colors: theme,
  // Keep blur at 0: the app's glass also covers the chat, and would blur the picture there.
  backdrop: { scene: SCENE_NAME, glass: { blur: 0, tint: '#0d131f', opacity: 0.3 } },
  overrideColorScheme: 'dark',
}

// 3. The chat bubbles. The last two digits of a color are how solid it is.
const STYLE: ThemeSetArgs['style'] = {
  UserMessage: {
    color: '#f3f8fd',
    backgroundColor: '#1a3050eb',
    fill: { gradient: { stops: ['#1f3a5feb', '#14243feb'] } },
    radius: [20, 20, 6, 20],
    borderColor: '#f2c46d80',
    borderWidth: 1,
    paddingX: 16,
    paddingY: 10,
    shadow: { y: 2, blur: 12, color: '#00000080' },
  },
  AssistantMessage: {
    color: '#e6eef5',
    backgroundColor: '#0c131fd9',
    radius: [6, 20, 20, 20],
    borderColor: '#ffffff1f',
    borderWidth: 1,
    paddingX: 16,
    paddingY: 12,
    shadow: { y: 2, blur: 12, color: '#00000066' },
  },
  ToolUse: { color: '#c3d0dc', backgroundColor: '#101826d9', radius: 10, paddingX: 10 },
}

async function applyLook($: EngineInterface): Promise<void> {
  let set: Awaited<ReturnType<EngineInterface['theme']['set']>>

  try {
    set = await $.theme.set({ ...LOOK, style: STYLE })
  } catch (error) {
    // A build without message styles still gets the picture and the colors.
    $.ui.log(String(error))
    set = await $.theme.set(LOOK)
  }
  $.ui.status(set.isDrawn ? undefined : set.reason)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }
    const result = await next(e)

    await applyLook($)

    return result
  })

  on('session.attach', async ($, e, next) => {
    const result = await next(e)

    await applyLook($)

    return result
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.props.plugin !== $.plugin.name || e.props.scene !== SCENE_NAME) {
      return next(e)
    }
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    const still = <Svg source={SCENE} alt="A moonlit lake between dark mountains, with a small lantern boat" />
    const { Shader } = $.ui.resolve(e) as unknown as { Shader?: ElementConstructor<{ module: string }> }

    // Where the app has no shaders, the picture simply stands still.
    return Shader === undefined ? still : <Shader module="./sway.ts">{still}</Shader>
  })
}
