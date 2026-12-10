// ============================================================
// ARKZEN EXPO ROUTE — oauth-test/index (root redirect)
// Visiting /oauth-test redirects to /oauth-test/login
// DO NOT EDIT — managed by Arkzen engine
// ============================================================

import { Redirect } from 'expo-router'

export default function ArkzenRootRedirect() {
  return <Redirect href="/oauth-test/login" />
}
