// ============================================================
// ARKZEN — useRouter / usePathname for bare React Native
// src/hooks/useRouter.ts
//
// Gives bare RN the same `router.push('/<tatemono>/<page>')` calls the Expo
// stack gets from expo-router, on top of @react-navigation/native-stack.
// Route names are '<tatemono>/<page>' (see src/arkzen/generated/routes.ts),
// so a path is that name with its leading slash removed.
// Injected into a screen automatically when it uses useRouter or usePathname.
// ============================================================
import { useNavigation, useRoute } from '@react-navigation/native'

type Href = string | { pathname: string; params?: Record<string, unknown> }

function routeName(href: Href): string {
  const path = typeof href === 'string' ? href : href.pathname
  return path.split('?')[0].replace(/^\/+/, '')
}

function routeParams(href: Href): Record<string, unknown> | undefined {
  if (typeof href !== 'string') return href.params
  const query = href.split('?')[1]
  if (!query) return undefined
  const out: Record<string, unknown> = {}
  new URLSearchParams(query).forEach((value, key) => { out[key] = value })
  return out
}

export function useRouter() {
  const navigation = useNavigation<any>()
  return {
    push: (href: Href) => navigation.push(routeName(href), routeParams(href)),
    navigate: (href: Href) => navigation.navigate(routeName(href), routeParams(href)),
    replace: (href: Href) => navigation.replace(routeName(href), routeParams(href)),
    back: () => navigation.goBack(),
    canGoBack: () => navigation.canGoBack() as boolean,
    setParams: (params: Record<string, unknown>) => navigation.setParams(params),
  }
}

export function usePathname(): string {
  const route = useRoute()
  return `/${route.name}`
}
