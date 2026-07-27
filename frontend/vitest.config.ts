import { fileURLToPath } from 'node:url'
import { mergeConfig, defineConfig } from 'vitest/config'
// `tsconfig.node.json`이 module: nodenext라 확장자 없는 임포트가 해석되지 않는다.
// 같은 tsconfig의 allowImportingTsExtensions가 켜져 있어 `.ts`를 명시하는 게 정답이다.
import viteConfig from './vite.config.ts'

// vite.config.ts를 그대로 물려받는다 — `@` 별칭과 `.vue` SFC 트랜스폼이 여기서 온다.
// 별도로 다시 선언하면 두 곳이 갈라지므로 mergeConfig로 얹기만 한다.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      // 컴포넌트를 마운트하려면 DOM이 필요하다. 이게 없으면 `document is not defined`로 죽는다.
      environment: 'jsdom',
      // 테스트 파일은 소스 옆에 `*.spec.ts`로 둔다 (별도 tests/ 디렉터리를 만들지 않는다).
      include: ['src/**/*.spec.ts'],
      root: fileURLToPath(new URL('./', import.meta.url)),
    },
  }),
)
