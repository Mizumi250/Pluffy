const vscode = require('vscode')

const backendVariants = [
  { token: 'php', language: 'PHP' },
  { token: 'ts', language: 'TypeScript / Express' },
  { token: 'py', language: 'Python / FastAPI' },
  { token: 'java', language: 'Java / Spring Boot' },
  { token: 'cs', language: 'C# / ASP.NET Core' },
  { token: 'go', language: 'Go' },
  { token: 'rs', language: 'Rust' },
]

const shapeDBlocks = ['endpoint', 'handler', 'middleware', 'policy', 'listener']
const shapeBBlocks = ['jobs', 'console', 'notifications']

function yamlSnippet(label, tag, body) {
  return {
    label,
    detail: 'Tatemono YAML block',
    insertText: new vscode.SnippetString(`/* @arkzen:${tag}\n${body}\n*/`),
  }
}

function gameYamlSnippet(engine, label, tag, body) {
  return {
    label,
    detail: `${engine} game DSL YAML block with matching closing marker`,
    insertText: new vscode.SnippetString(
      `/* @arkzen:${tag}\n${body}\n*/\n/* @arkzen:${tag}:end */`
    ),
  }
}

function codeSnippet(label, tag, body = '${1:}') {
  return {
    label,
    detail: 'Tatemono code block (opening and closing tags included)',
    insertText: new vscode.SnippetString(
      `/* @arkzen:${tag} */\n${body}\n/* @arkzen:${tag}:end */`
    ),
  }
}

function parentLayoutSnippet(label, tag, parent, body) {
  return {
    label,
    detail: 'Tatemono layout with a parent layout',
    insertText: new vscode.SnippetString(
      `/* @arkzen:${tag}\nparent: \${1:${parent}}\n*/\n${body}\n/* @arkzen:${tag}:end */`
    ),
  }
}

// Framework blocks (v21): web tokens vue|svelte|angular, native toolkits dart|kt|swift.
const FW_SNIP = {
  vue:     { fam: 'web',    page: '<script setup lang="ts">\n</script>\n\n<template>\n  <main>\n    <h1>${2:Title}</h1>\n  </main>\n</template>', layout: '<template>\n  <div><slot /></div>\n</template>', comp: 'export const ${2:PAGE_SIZE} = 20', style: ':root {\n  --brand: ${1:#6d28d9};\n}', err404: '<template>\n  <main><h1>404</h1></main>\n</template>', err500: '<template>\n  <main><h1>Something went wrong</h1></main>\n</template>' },
  svelte:  { fam: 'web',    page: '<script lang="ts">\n</script>\n\n<main>\n  <h1>${2:Title}</h1>\n</main>', layout: '<script lang="ts">\n  let { children } = $props()\n</script>\n\n{@render children()}', comp: 'export const ${2:PAGE_SIZE} = 20', style: ':root {\n  --brand: ${1:#ff3e00};\n}', err404: '<main><h1>404</h1></main>', err500: '<main><h1>Something went wrong</h1></main>' },
  angular: { fam: 'web',    page: "import { Component } from '@angular/core'\n\n@Component({\n  standalone: true,\n  template: `<main><h1>${2:Title}</h1></main>`,\n})\nexport class ${3:IndexPage} {}", layout: "import { Component } from '@angular/core'\nimport { RouterOutlet } from '@angular/router'\n\n@Component({\n  standalone: true,\n  imports: [RouterOutlet],\n  template: `<router-outlet />`,\n})\nexport class ${2:AppLayout} {}", comp: 'export const ${2:PAGE_SIZE} = 20', style: ':root {\n  --brand: ${1:#dd0031};\n}', err404: "import { Component } from '@angular/core'\n\n@Component({ standalone: true, template: `<h1>404</h1>` })\nexport class NotFoundPage {}", err500: "import { Component } from '@angular/core'\n\n@Component({ standalone: true, template: `<h1>Something went wrong</h1>` })\nexport class ErrorPage {}" },
  dart:    { fam: 'native', page: "import 'package:flutter/material.dart';\n\nclass ${2:IndexPage} extends StatelessWidget {\n  const ${2:IndexPage}({super.key});\n\n  @override\n  Widget build(BuildContext context) => const Scaffold(body: Center(child: Text('${3:Hello}')));\n}", layout: "import 'package:flutter/material.dart';\n\nclass ${2:AppLayout} extends StatelessWidget {\n  const ${2:AppLayout}({super.key, required this.child});\n  final Widget child;\n\n  @override\n  Widget build(BuildContext context) => Scaffold(body: child);\n}", comp: "import 'package:flutter/material.dart';\n\nclass ${2:Card1} extends StatelessWidget {\n  const ${2:Card1}({super.key});\n\n  @override\n  Widget build(BuildContext context) => const Card();\n}", style: "import 'package:flutter/material.dart';\n\nfinal ThemeData appTheme = ThemeData(useMaterial3: true);", err404: "import 'package:flutter/material.dart';\n\nclass NotFoundPage extends StatelessWidget {\n  const NotFoundPage({super.key});\n\n  @override\n  Widget build(BuildContext context) => const Scaffold(body: Center(child: Text('404')));\n}", err500: "import 'package:flutter/material.dart';\n\nclass ErrorPage extends StatelessWidget {\n  const ErrorPage({super.key});\n\n  @override\n  Widget build(BuildContext context) => const Scaffold(body: Center(child: Text('Something went wrong')));\n}" },
  kt:      { fam: 'native', page: '@Composable\nfun ${2:IndexPage}() {\n    Text("${3:Hello}")\n}', layout: '@Composable\nfun ${2:AppLayout}(content: @Composable () -> Unit) {\n    content()\n}', comp: '@Composable\nfun ${2:Card1}() {\n    Card { }\n}', style: 'val AppShapes = Shapes()', err404: '@Composable\nfun NotFoundPage() {\n    Text("404")\n}', err500: '@Composable\nfun ErrorPage() {\n    Text("Something went wrong")\n}' },
  swift:   { fam: 'native', page: 'import SwiftUI\n\nstruct ${2:IndexPage}: View {\n    var body: some View {\n        Text("${3:Hello}")\n    }\n}', layout: 'import SwiftUI\n\nstruct ${2:AppLayout}<Content: View>: View {\n    @ViewBuilder var content: () -> Content\n    var body: some View { content() }\n}', comp: 'import SwiftUI\n\nstruct ${2:Card1}: View {\n    var body: some View { RoundedRectangle(cornerRadius: 12) }\n}', style: 'import SwiftUI\n\nextension Color {\n    static let brand = Color.accentColor\n}', err404: 'import SwiftUI\n\nstruct NotFoundPage: View {\n    var body: some View { Text("404") }\n}', err500: 'import SwiftUI\n\nstruct ErrorPage: View {\n    var body: some View { Text("Something went wrong") }\n}' },
}
const FW_FRAMES = [
  ['native:frame:flutter', "import 'package:flutter/material.dart';\n\nclass Frame extends StatelessWidget {\n  const Frame({super.key, required this.child});\n  final Widget child;\n\n  @override\n  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const Text('${1:App}')), body: child);\n}"],
  ['native:frame:android', '@Composable\nfun Frame(content: @Composable () -> Unit) {\n    Scaffold { content() }\n}'],
  ['native:frame:ios', 'import SwiftUI\n\nstruct Frame<Content: View>: View {\n    @ViewBuilder var content: () -> Content\n    var body: some View { NavigationStack { content() } }\n}'],
  ['desktop:frame:flutter', "const windowTitle = '${1:App}';\n\nvoid setup() {\n  ${2:// window size, menu, tray}\n}"],
  ['desktop:frame:compose', 'fun frame(): Unit {\n    ${1:// window, menu bar, tray, shortcuts}\n}'],
  ['desktop:frame:macos', 'import SwiftUI\n\nstruct AppCommands: Commands {\n    var body: some Commands {\n        ${1:// menu items}\n    }\n}'],
]
function frameworkSnippets() {
  const out = []
  for (const [tk, t] of Object.entries(FW_SNIP)) {
    const f = t.fam
    out.push(
      codeSnippet(`${f}:page:${tk}:<name>`, `${f}:page:${tk}:\${1:index}`, t.page),
      codeSnippet(`${f}:layout:${tk}:<name>`, `${f}:layout:${tk}:\${1:app}`, t.layout),
      parentLayoutSnippet(`${f}:layout:${tk}:<name> (parent)`, `${f}:layout:${tk}:\${2:panel}`, 'app', t.layout),
      codeSnippet(`${f}:components:${tk}:<name>`, `${f}:components:${tk}:\${1:shared}`, t.comp),
      codeSnippet(`${f}:style:${tk}`, `${f}:style:${tk}`, t.style),
      codeSnippet(`${f}:style:${tk}:<name>`, `${f}:style:${tk}:\${1:shared}`, t.style),
      codeSnippet(`${f}:error:404:${tk}`, `${f}:error:404:${tk}`, t.err404),
      codeSnippet(`${f}:error:500:${tk}`, `${f}:error:500:${tk}`, t.err500),
    )
  }
  for (const [tag, body] of FW_FRAMES) out.push(codeSnippet(tag, tag, body))
  return out
}

function backendSnippetItems(marker, shape) {
  return backendVariants.map(({ token, language }) => {
    const tag = `${marker}:${token}:$1`
    const closeTag = `${marker}:${token}:$1:end`
    const isMail = marker === 'mail'
    const isShapeB = shape === 'B'
    const yaml = isMail
      ? 'subject: "${2:Welcome}"\ndata:\n  name: ${3:string}\n  app_name: ${4:string}'
      : marker === 'jobs'
        ? 'queue: ${2:default}\ntries: ${3:3}\ntimeout: ${4:60}'
        : marker === 'console'
          ? 'signature: ${2:tatemono:command}\ndescription: ${3:Describe this command}'
          : 'channels: [database]\nmessage: ${2:Notification message}'
    const open = isShapeB
      ? `/* @arkzen:${tag}\n${yaml}\n*/`
      : `/* @arkzen:${tag}\n*/`
    const body = isMail ? '${5:<h1>Mail content</h1>}' : isShapeB ? '${5:}' : '${4:}'
    return {
      label: `${marker}:${token}:…`,
      detail: `${language} body with matching opening and closing tags`,
      insertText: new vscode.SnippetString(`${open}\n${body}\n/* @arkzen:${closeTag} */`),
    }
  })
}

function packageItems() {
  const yaml = (label, tag, body) => yamlSnippet(label, tag, body)
  return [
    yaml('pkg:project', 'pkg:project', 'name: ${1:my-package}\nkind: ${2|library,cli,components,config,assets,template,plugin,sdk,types,validators,openapi|}\nlicense: ${3:MIT}\ntargets: [${4:npm}]'),
    yaml('pkg:target:npm', 'pkg:target:npm', 'name: "${1:@scope/my-package}"\naccess: public'),
    yaml('pkg:target:github', 'pkg:target:github', 'owner: ${1:owner}\nname: ${2:my-package}'),
    yaml('pkg:target:jsr', 'pkg:target:jsr', 'name: "${1:@scope/my-package}"'),
    yaml('pkg:target:pypi', 'pkg:target:pypi', 'name: ${1:my-package}\nrequires_python: ">=${2:3.9}"\ntyped: true'),
    yaml('pkg:target:crates', 'pkg:target:crates', 'name: ${1:my-crate}\nedition: "2021"'),
    yaml('pkg:target:go', 'pkg:target:go', 'module_path: ${1:github.com/owner/repo}\ngo_version: "1.21"'),
    yaml('pkg:target:maven', 'pkg:target:maven', 'group_id: ${1:com.example}\nartifact_id: ${2:my-library}\njava_version: 17'),
    yaml('pkg:target:nuget', 'pkg:target:nuget', 'name: ${1:Company.Library}\ntarget_framework: net8.0'),
    yaml('pkg:target:packagist', 'pkg:target:packagist', 'name: ${1:vendor/package}\nphp: "^8.1"'),
    yaml('pkg:exports', 'pkg:exports', 'entries:\n  ".": ${1:index}\nformats: [esm, cjs, dts]'),
    yaml('pkg:exports (bin)', 'pkg:exports', 'bin:\n  ${1:command}: ${2:main}'),
    yaml('pkg:build', 'pkg:build', 'clean: true\nsourcemap: false'),
    yaml('pkg:verify', 'pkg:verify', 'import: [${1:symbol}]'),
    yaml('pkg:sdk', 'pkg:sdk', 'languages: [${1:ts, py}]\nauth: ${2|bearer,none|}\nstyle: ${3|class,functions|}'),
    yaml('pkg:types', 'pkg:types', 'languages: [${1:ts, py}]\nfrom: ${2|api,database,both|}'),
    yaml('pkg:validators', 'pkg:validators', 'languages: [${1:ts, py}]\nemit_vectors: true'),
    yaml('pkg:openapi', 'pkg:openapi', 'server_url: ${1:https://api.example.com}\ninclude_docs_html: false'),
    yaml('pkg:assets', 'pkg:assets', 'include: ["${1:*.svg}"]\ndest: assets\nindex: true'),
    yaml('pkg:template', 'pkg:template', 'bin: ${1:create-my-app}\nvariables:\n  - name: ${2:description}\n    prompt: ${3:Short description}\n    default: ${4:A new project}\nignore:\n  - "*.log"\npost_install:\n  - npm install'),
    yaml('pkg:plugin', 'pkg:plugin', 'host: ${1|vite,eslint,tailwind,rollup,webpack,esbuild,postcss,babel,prettier|}\npeer_range: "${2:^5.0.0}"\nentry: default'),
    {
      label: 'pkg:source:<lang>:<name> (with header)',
      detail: 'Package source file (header, opening and closing tags included)',
      insertText: new vscode.SnippetString('/* @arkzen:pkg:source:${1|ts,py|}:${2:index}\nentry: true\n*/\n${3:}\n/* @arkzen:pkg:source:${1}:${2}:end */'),
    },
    codeSnippet('pkg:source:ts:<name>', 'pkg:source:ts:${1:index}', 'export function ${2:hello}(name: string): string {\n  return "Hello, " + name\n}'),
    codeSnippet('pkg:source:py:<name>', 'pkg:source:py:${1:index}', 'def ${2:hello}(name: str) -> str:\n    return f"Hello, {name}"'),
    codeSnippet('pkg:test:ts:<name>', 'pkg:test:ts:${1:index}', 'import test from "node:test"\nimport assert from "node:assert/strict"\n\ntest("${2:works}", () => assert.ok(true))'),
    codeSnippet('pkg:test:py:<name>', 'pkg:test:py:${1:index}', 'import unittest\n\n\nclass ${2:Tests}(unittest.TestCase):\n    def test_${3:works}(self):\n        self.assertTrue(True)'),
    codeSnippet('pkg:readme', 'pkg:readme', '# ${1:my-package}\n\n${2:What it does.}'),
  ]
}

function frontendItems() {
  const items = [
    yamlSnippet('meta', 'meta', 'name: ${1:my-tatemono}\nversion: 1.0.0\ndescription: ${2:Description}\nauth: ${3|false,true|}\ndependencies: []'),
    yamlSnippet('meta (with auth_seed)', 'meta', 'name: ${1:my-tatemono}\nversion: 1.0.0\ndescription: ${2:Description}\nauth: true\ndependencies: []\nauth_seed:\n  users:\n    - name: ${3:Admin User}\n      email: ${4:admin@example.com}\n      password: ${5:password123}\n      role: ${6:admin}'),
    yamlSnippet('meta:web', 'meta:web', 'title: ${1:App title}\nlabel: ${2:App}\ndescription: ${3:Description}\nfavicon: /tatemonos/${4:my-tatemono}/assets/images/favicon.svg'),
    yamlSnippet('meta:web (og + twitter + pwa)', 'meta:web', 'title: ${1:App title}\nlabel: ${2:App}\ndescription: ${3:Description}\nfavicon: /tatemonos/${4:my-tatemono}/assets/images/favicon.svg\nog:\n  title: ${1}\n  description: ${3}\n  image: /tatemonos/${4}/assets/images/og.png\n  type: website\ntwitter:\n  card: summary_large_image\n  title: ${1}\n  description: ${3}\n  image: /tatemonos/${4}/assets/images/og.png\npwa:\n  name: ${2}\n  short_name: ${2}\n  theme_color: "${5:#111111}"\n  background_color: "${6:#f5f5f5}"\n  display: standalone\n  orientation: any\n  offline: true'),
    yamlSnippet('meta:native', 'meta:native', 'label: ${1:App title}\ndescription: ${2:Description}\nexpo:\n  bundle_id: ${3:com.example.app}\n  scheme: ${4:myapp}\n  version: 1.0.0\n  orientation: portrait'),
    yamlSnippet('meta:native (full expo)', 'meta:native', 'label: ${1:App title}\ndescription: ${2:Description}\nexpo:\n  bundle_id: ${3:com.example.app}\n  scheme: ${4:myapp}\n  version: 1.0.0\n  icon: ./assets/icon.png\n  orientation: ${5|portrait,landscape,default|}\n  status_bar_style: ${6|dark,light,default,light-content,dark-content|}\n  permissions: [${7:CAMERA}]\n  splash:\n    image: ./assets/splash.png\n    background_color: "#ffffff"\n    resize_mode: contain'),
    yamlSnippet('web:config', 'web:config', 'toast:\n  position: top-right\n  duration: 3000\nmodal:\n  borderRadius: 16px\n  backdrop: "rgba(0,0,0,.5)"\n  animation: fade\ntable:\n  striped: true\n  hoverable: true\nlayout:\n  guest:\n    className: "${1:min-h-screen}"'),
    yamlSnippet('native:config', 'native:config', 'theme:\n  primary: "${1:#111111}"\n  background: "${2:#f5f5f5}"\n  surface: "#ffffff"\n  text: "#111111"\n  muted: "#6b6b6b"\nfonts:\n  heading: ${3:Inter_700Bold}'),
    yamlSnippet('desktop:config', 'desktop:config', 'window:\n  width: ${1:1280}\n  height: ${2:800}\n  min_width: ${3:800}\n  min_height: ${4:600}\n  resizable: true\n  fullscreenable: true\n  title: ${5:My app}'),
    yamlSnippet('oauth', 'oauth', 'providers: [${1:google, github}]\nredirect: ${2:/dashboard}\nerror_redirect: ${3:/login}\nlink_verified_email: true'),
    yamlSnippet('database:<table>', 'database:${1:items}', 'table: ${1:items}\ntimestamps: true\ncolumns:\n  name:\n    type: string\n    length: 255\n    nullable: false'),
    yamlSnippet('api:<name>', 'api:${1:items}', 'model: ${2:Item}\ncontroller: ${3:ItemController}\nprefix: /api/${4:tatemono}\nmiddleware: []\nresource: true\nendpoints:\n  index:\n    method: GET\n    route: /\n    description: ${5:List items}\n    response:\n      type: collection'),
    yamlSnippet('routes', 'routes', 'controller: ${1:CustomController}\nmiddleware: []\nroutes:\n  - method: GET\n    route: /${2:health}\n    handler: ${3:health}'),
    {
      label: 'realtime:<channel>',
      detail: 'Realtime channel configuration',
      insertText: new vscode.SnippetString('/* @arkzen:realtime:${1:channel}\nauth: ${2:authenticated}\n*/\n/* @arkzen:realtime:${1:channel}:end */'),
    },
    {
      label: 'realtime:<event> (broadcast event)',
      detail: 'Realtime broadcast event: has a channel: key (use realtime:<channel> for channel registration)',
      insertText: new vscode.SnippetString('/* @arkzen:realtime:${1:queue-updated}\nchannel: ${2:my-app}.{id}\ntype: ${3|public,private,presence|}\n*/\n/* @arkzen:realtime:${1:queue-updated}:end */'),
    },
    {
      label: 'events:<name>',
      detail: 'Events and listeners configuration',
      insertText: new vscode.SnippetString('/* @arkzen:events:${1:events}\nlisteners: [${2:LogEvent}]\n*/\n/* @arkzen:events:${1:events}:end */'),
    },
    codeSnippet('web:components:<name>', 'web:components:${1:shared}', "'use client'\n\nimport React from 'react'\n\nexport const ${2:MyComponent} = () => <div>${3:Content}</div>"),
    codeSnippet('web:layout:<name>', 'web:layout:${1:app}', "'use client'\n\nimport React from 'react'\n\nexport const ${2:AppLayout} = ({ children }: { children: React.ReactNode }) => <>{children}</>"),
    parentLayoutSnippet('web:layout:<name> (parent)', 'web:layout:${2:panel}', 'shell', 'import React from \'react\'\n\nexport const ${3:PanelLayout} = ({ children }: { children: React.ReactNode }) => <>{children}</>'),
    codeSnippet('web:page:<name>', 'web:page:${1:index}', '/* @arkzen:web:page:layout:${2|+guest,+auth|} */\n\nconst ${3:IndexPage} = () => <main>${4:Content}</main>'),
    {
      label: 'web:page:layout:<guard>',
      detail: 'Inline page guard/layout line (no :end): put it directly after a web page opener',
      insertText: new vscode.SnippetString('/* @arkzen:web:page:layout:${1|+auth,+guest,+auth:panel,+guest:shell|} */'),
    },
    {
      label: 'native:page:layout:<name>',
      detail: 'Inline native page layout line (no :end): directly after a native page opener',
      insertText: new vscode.SnippetString('/* @arkzen:native:page:layout:${1:app} */'),
    },
    {
      label: 'native:page:lynx:layout:<name>',
      detail: 'Inline Lynx page layout line (no :end): directly after a Lynx page opener',
      insertText: new vscode.SnippetString('/* @arkzen:native:page:lynx:layout:${1:app} */'),
    },
    codeSnippet('web:error:404', 'web:error:404', 'export default function NotFoundPage() { return <main>Not found</main> }'),
    codeSnippet('web:error:500', 'web:error:500', 'export default function ServerErrorPage({ reset }: { reset: () => void }) { return <button onClick={reset}>Try again</button> }'),
    codeSnippet('web:animation', 'web:animation', 'export const pageVariants = { initial: { opacity: 0 }, animate: { opacity: 1 } }'),
    codeSnippet('web:script', 'web:script', 'export const ${1:helper} = () => ${2:null}'),
    codeSnippet('web:script:<name>', 'web:script:${1:helpers}', 'export const ${2:helper} = () => ${3:null}'),
    codeSnippet('web:style', 'web:style', ':root {\n  --color-primary: ${1:#6366f1};\n}'),
    codeSnippet('web:style:<Component>', 'web:style:${1:Component}', '.${2:component} {\n  color: ${3:#111827};\n}'),
    codeSnippet('native:components:<name>', 'native:components:${1:shared}', "import React from 'react'\nimport { View, Text } from 'react-native'\n\nexport const ${2:Card} = () => <View><Text>${3:Content}</Text></View>"),
    codeSnippet('native:layout:<name>', 'native:layout:${1:app}', "import React from 'react'\nimport { View } from 'react-native'\n\nexport const ${2:AppLayout} = ({ children }: { children: React.ReactNode }) => <View style={{ flex: 1 }}>{children}</View>"),
    parentLayoutSnippet('native:layout:<name> (parent)', 'native:layout:${2:panel}', 'app', 'import React from \'react\'\nimport { View } from \'react-native\'\n\nexport const ${3:PanelLayout} = ({ children }: { children: React.ReactNode }) => <View style={{ flex: 1 }}>{children}</View>'),
    codeSnippet('native:page:<name>', 'native:page:${1:index}', "import React from 'react'\nimport { View, Text } from 'react-native'\n\nconst ${2:IndexScreen} = () => <View><Text>${3:Content}</Text></View>"),
    codeSnippet('native:error:404', 'native:error:404', "import React from 'react'\nimport { View, Text } from 'react-native'\n\nconst NotFoundScreen = () => <View><Text>Not found</Text></View>"),
    codeSnippet('native:error:500', 'native:error:500', "import React from 'react'\nimport { View, Text } from 'react-native'\n\nconst ErrorScreen = () => <View><Text>Something went wrong</Text></View>"),
    codeSnippet('native:animation:expo', 'native:animation:expo', "import { useSharedValue, withTiming } from 'react-native-reanimated'\n\nexport function useFadeIn() {\n  const opacity = useSharedValue(0)\n  return { opacity, start: () => { opacity.value = withTiming(1) } }\n}"),
    codeSnippet('native:animation:rn', 'native:animation:rn', "import { useSharedValue, withTiming } from 'react-native-reanimated'\n\nexport function useFadeIn() {\n  const opacity = useSharedValue(0)\n  return { opacity, start: () => { opacity.value = withTiming(1) } }\n}"),
    codeSnippet('native:animation:lynx', 'native:animation:lynx', "import { useState, useEffect } from '@lynx-js/react'\n\nexport const ${1:useFadeSlideIn} = (delay = 0) => {\n  const [visible, setVisible] = useState(false)\n  useEffect(() => {\n    const timeout = setTimeout(() => setVisible(true), delay)\n    return () => clearTimeout(timeout)\n  }, [])\n  return {\n    style: {\n      opacity: visible ? 1 : 0,\n      transform: [{ translateY: visible ? 0 : 16 }],\n      transition: 'opacity 350ms ease-out, transform 350ms ease-out',\n    },\n  }\n}"),
    codeSnippet('native:script:expo', 'native:script:expo', 'export const ${1:API_TIMEOUT} = ${2:8000}'),
    codeSnippet('native:script:rn', 'native:script:rn', 'export const ${1:API_TIMEOUT} = ${2:8000}'),
    codeSnippet('native:script:lynx', 'native:script:lynx', 'export const ${1:API_TIMEOUT} = ${2:8000}'),
    codeSnippet('native:script:expo:<name>', 'native:script:expo:${1:helpers}', 'export const ${2:helper} = () => ${3:null}'),
    codeSnippet('native:script:rn:<name>', 'native:script:rn:${1:helpers}', 'export const ${2:helper} = () => ${3:null}'),
    codeSnippet('native:script:lynx:<name>', 'native:script:lynx:${1:helpers}', 'export const ${2:helper} = () => ${3:null}'),
    codeSnippet('native:style', 'native:style', '.card {\n  background-color: ${1:#ffffff};\n}'),
    codeSnippet('native:style:<name>', 'native:style:${1:shared}', '.card {\n  background-color: ${2:#ffffff};\n}'),
    codeSnippet('native:components:lynx:<name>', 'native:components:lynx:${1:shared}', "import { type ReactNode } from '@lynx-js/react'\n\nexport const ${2:Card} = ({ children }: { children: ReactNode }) => <view>{children}</view>"),
    codeSnippet('native:layout:lynx:<name>', 'native:layout:lynx:${1:app}', "import { type ReactNode } from '@lynx-js/react'\n\nexport const ${2:AppLayout} = ({ children }: { children: ReactNode }) => <view>{children}</view>"),
    parentLayoutSnippet('native:layout:lynx:<name> (parent)', 'native:layout:lynx:${2:panel}', 'app', "import { type ReactNode } from '@lynx-js/react'\n\nexport const ${3:PanelLayout} = ({ children }: { children: ReactNode }) => <view>{children}</view>"),
    codeSnippet('native:page:lynx:<name>', 'native:page:lynx:${1:index}', "import { useState } from '@lynx-js/react'\n\nconst ${2:IndexLynxPage} = () => <view><text>${3:Content}</text></view>"),
    codeSnippet('native:error:404:lynx', 'native:error:404:lynx', 'const NotFoundLynx = () => <view><text>Not found</text></view>'),
    codeSnippet('native:error:500:lynx', 'native:error:500:lynx', 'const ErrorLynx = () => <view><text>Something went wrong</text></view>'),
    codeSnippet('native:style:lynx', 'native:style:lynx', '.card {\n  background-color: ${1:#ffffff};\n}'),
    codeSnippet('native:style:lynx:<name>', 'native:style:lynx:${1:shared}', '.card {\n  background-color: ${2:#ffffff};\n}'),

    ...frameworkSnippets(),

    codeSnippet('native:frame:expo', 'native:frame:expo', "import React from 'react'\nimport { Tabs } from 'expo-router'\nimport { StatusBar } from 'expo-status-bar'\n\nexport default function ${1:MyLayout}() {\n  return (\n    <>\n      <StatusBar style=\"light\" />\n      <Tabs screenOptions={{ headerShown: true }}>\n        <Tabs.Screen name=\"index\" options={{ title: '${2:Home}' }} />\n      </Tabs>\n    </>\n  )\n}"),
    codeSnippet('native:frame:rn', 'native:frame:rn', "import React from 'react'\nimport { View, StatusBar } from 'react-native'\n\nexport const screenOptions = { headerShown: true }\n\nexport const Frame = ({ children }: { children: React.ReactNode }) => (\n  <View style={{ flex: 1 }}>\n    <StatusBar barStyle=\"light-content\" />\n    {children}\n  </View>\n)"),
    codeSnippet('native:frame:lynx', 'native:frame:lynx', "import { type ReactNode } from '@lynx-js/react'\n\nexport const Frame = ({ children }: { module: string; page: string; children: ReactNode }) => (\n  <view style={{ flex: 1 }}>{children}</view>\n)"),
    codeSnippet('desktop:frame:electron', 'desktop:frame:electron', "export const windowOptions = { width: ${1:1200}, height: ${2:800} }\n\nexport function setup(ctx) {\n  ${3:// menus, tray, shortcuts, ctx.onEvent(channel, handler)}\n}"),
    codeSnippet('desktop:frame:tauri', 'desktop:frame:tauri', "pub fn frame(app: &mut tauri::App) -> Result<(), Box<dyn Error>> {\n    ${1:// menus, tray, events}\n    Ok(())\n}"),
    {
      label: 'file:<id>',
      detail: 'Free file block: writes any text file to a path you choose',
      insertText: new vscode.SnippetString('/* @arkzen:file:${1:landing}\npath: ${2:index.html}\n*/\n${3:}\n/* @arkzen:file:${1:landing}:end */'),
    },
  ]

  items.push(
    {
      label: 'import:expo / import:rn pair',
      detail: 'Paired import blocks for Expo and bare React Native',
      insertText: new vscode.SnippetString(
        `/* @arkzen:import:expo */\nimport { \${1:View, Text} } from 'react-native'\n/* @arkzen:import:expo:end */\n\n/* @arkzen:import:rn */\nimport { \${2:View, Text} } from 'react-native'\n/* @arkzen:import:rn:end */`
      ),
    },
    {
      label: 'module:rs',
      detail: 'Rust module body with matching opening and closing tags',
      insertText: new vscode.SnippetString(
        '/* @arkzen:module:rs\n*/\npub fn ${1:helper}() -> ${2:bool} { ${3:true} }\n/* @arkzen:module:rs:end */'
      ),
    }
  )
  return items
}

function sharedBackendItems() {
  // YAML-only forms: no backend suffix, they work on every backend. Add a :php/:ts/... body only when you need one.
  const yaml = {
    jobs: 'queue: ${2:default}\ntries: ${3:3}\ntimeout: ${4:60}',
    console: 'signature: ${2:tatemono:command}\ndescription: ${3:Describe this command}',
    notifications: 'channels: [${2:database}]\nmessage: "${3:Notification message}"',
    mail: 'subject: "${2:Welcome}"\ndata:\n  username: string\n  app_name: string',
  }
  return Object.entries(yaml).map(([marker, body]) => ({
    label: `${marker}:<id> (shared)`,
    detail: `Shared YAML-only ${marker} block: no backend suffix, :end required`,
    insertText: new vscode.SnippetString(`/* @arkzen:${marker}:\${1:identifier}\n${body}\n*/\n/* @arkzen:${marker}:\${1:identifier}:end */`),
  }))
}

function backendItems() {
  const items = [...sharedBackendItems()]
  for (const marker of shapeDBlocks) items.push(...backendSnippetItems(marker, 'D'))
  for (const marker of shapeBBlocks) items.push(...backendSnippetItems(marker, 'B'))
  items.push(...backendSnippetItems('mail', 'B'))
  return items
}

// Browser extension blocks use YAML-only markers or code blocks with optional YAML headers.
const EXT_YAML = {
  project: 'name: ${1:My Extension}\npermissions: [${2:storage}]\ntargets: [chrome, firefox]',
  commands: '- id: ${1:_execute_action}\n  key: ${2:Ctrl+Shift+Y}\n  description: ${3:Open the extension}',
  menus: '- id: ${1:my-item}\n  title: ${2:My item}\n  contexts: [${3:page}]',
  rules: 'rulesets:\n  - id: ${1:main}\n    enabled: true\n    rules: []',
  export: 'browsers: [chrome, firefox]\nzip: true',
  locale: 'messages:\n  ${1:appName}:\n    message: ${2:My extension}',
}

const EXT_HEADERS = {
  popup: 'width: ${1:360}\nheight: ${2:480}',
  sidepanel: 'title: ${1:Side panel}',
  page: 'role: ${1|standalone,options,newtab,history,bookmarks,devtools,devtools-panel,sandbox,offscreen|}',
  content: 'matches: ["${1:https://*/*}"]\nmode: ${2|ui,script|}',
  background: 'type: module',
}

function extYamlSnippet(label, tag, body) {
  return {
    label,
    detail: 'Browser extension YAML block (closed by a bare */ line, no :end)',
    insertText: new vscode.SnippetString(`/* @arkzen:${tag}\n${body}\n*/`),
  }
}

function extCodeSnippet(label, tag, header, body = '${9:}') {
  return {
    label,
    detail: 'Browser extension code block with its YAML header and closing tag',
    insertText: new vscode.SnippetString(`/* @arkzen:${tag}\n${header}\n*/\n${body}\n/* @arkzen:${tag}:end */`),
  }
}

function extensionItems() {
  return [
    extYamlSnippet('ext:project', 'ext:project', EXT_YAML.project),
    extYamlSnippet('ext:commands', 'ext:commands', EXT_YAML.commands),
    extYamlSnippet('ext:menus', 'ext:menus', EXT_YAML.menus),
    extYamlSnippet('ext:rules', 'ext:rules', EXT_YAML.rules),
    extYamlSnippet('ext:locale:<code>', 'ext:locale:${4:en}', EXT_YAML.locale),
    extYamlSnippet('ext:export', 'ext:export', EXT_YAML.export),
    extCodeSnippet('ext:popup', 'ext:popup', EXT_HEADERS.popup),
    extCodeSnippet('ext:sidepanel', 'ext:sidepanel', EXT_HEADERS.sidepanel),
    extCodeSnippet('ext:page:<n>', 'ext:page:${3:settings}', EXT_HEADERS.page),
    extCodeSnippet('ext:content:<n>', 'ext:content:${3:overlay}', EXT_HEADERS.content),
    extCodeSnippet('ext:background', 'ext:background', EXT_HEADERS.background),
    codeSnippet('ext:script:<n>', 'ext:script:${1:helpers}', 'export const ${2:example} = 1'),
  ]
}

function extClosingSuffix(tag, hasInlineClose) {
  const kind = tag.split(':')[1]
  if (EXT_YAML[kind]) return `\n${EXT_YAML[kind]}\n*/`
  if (kind === 'script') return `${hasInlineClose ? '' : ' */'}\n\${1:}\n/* @arkzen:${tag}:end */`
  if (hasInlineClose) return `\n\${1:}\n/* @arkzen:${tag}:end */`
  return `\n${EXT_HEADERS[kind] || ''}\n*/\n\${9:}\n/* @arkzen:${tag}:end */`
}

const TERM_YAML = {
  project: 'name: ${1:my-tool}\nbinary: ${2:my-tool}\nmode: ${3|cli,tui,hybrid|}\nruntimes: [ts]\nlicense: MIT',
  config: 'file: ${1:my-tool}.json\nformat: json\nlocation: xdg\nenv_prefix: ${2:MY_TOOL_}\nflags_override: true',
  theme: 'palette:\n  ink: "#e6e1d8"\n  accent: "#7a9a6d"\nroles:\n  primary: accent\n  muted: ink\nborder: rounded\nfallback:\n  accent: green\n  ink: white',
  keymap: 'actions:\n  quit: [q, ctrl+c]',
  command: 'description: ${1:What this command does}',
  prompt: 'steps:\n  - id: ${1:name}\n    type: text\n    message: ${2:Name}\n    required: true',
  screen: 'title: ${1:Main}\nlayout: rows\npanes:\n  - widget: list\n    data: ${2:items}',
  data: 'storage: json\nfile: ${1:items}.json\nlocation: xdg\nsort: title\nfields:\n  - name: title\n    type: string\n    required: true',
  loop: 'tick_rate: 10\nrender: diff\nsize:\n  width: 40\n  height: 20\ninput: events\nseed: random',
  assets: 'include:\n  - ${1:data/*.json}',
  export: 'platforms: [linux-x64]\nformats: [source, archive, npm_bin]\ncompletions: [bash, zsh]\nman_page: true\nembed_version: true',
  runtime: 'framework: ${1|commander,ink|}',
}

function terminalItems() {
  const yaml = (label, tag, body) => yamlSnippet(label, tag, body)
  return [
    yaml('term:project', 'term:project', TERM_YAML.project),
    yaml('term:runtime:ts', 'term:runtime:ts', TERM_YAML.runtime),
    yaml('term:config', 'term:config', TERM_YAML.config),
    yaml('term:theme', 'term:theme', TERM_YAML.theme),
    yaml('term:keymap', 'term:keymap', TERM_YAML.keymap),
    yaml('term:keymap:<screen>', 'term:keymap:${1:main}', TERM_YAML.keymap),
    yaml('term:command:<name>', 'term:command:${1:run}', 'description: ${2:What this command does}'),
    yaml('term:prompt:<name>', 'term:prompt:${1:setup}', TERM_YAML.prompt.replace('${1:name}', '${2:name}').replace('${2:Name}', '${3:Name}')),
    yaml('term:screen:<name>', 'term:screen:${1:main}', TERM_YAML.screen.replace('${1:Main}', '${2:Main}').replace('${2:items}', '${3:items}')),
    yaml('term:data:<name>', 'term:data:${1:items}', TERM_YAML.data),
    yaml('term:loop:<name>', 'term:loop:${1:game}', TERM_YAML.loop),
    yaml('term:assets', 'term:assets', TERM_YAML.assets),
    yaml('term:export', 'term:export', TERM_YAML.export),
    {
      label: 'term:view:ts:<name> (loop)',
      detail: 'Terminal game loop with its closing tag',
      insertText: new vscode.SnippetString('/* @arkzen:term:view:ts:${1:game}\nkind: loop\n*/\nexport function init({ width, height }) {\n  return { x: Math.floor(width / 2), y: Math.floor(height / 2) }\n}\n\nexport function update(state, input, dt, api) {\n  return state\n}\n\nexport function draw(state, frame) {\n  frame.put(state.x, state.y, \'@\')\n}\n/* @arkzen:term:view:ts:${1:game}:end */'),
    },
    codeSnippet('term:handler:ts:<command>', 'term:handler:ts:${1:run}', 'export default async function handler(ctx) {\n  ${2:// write the command here}\n}'),
    codeSnippet('term:script:ts:<name>', 'term:script:ts:${1:helpers}', 'export const ${2:example} = 1'),
    codeSnippet('term:test:ts:<name>', 'term:test:ts:${1:smoke}', '${2:}'),
    codeSnippet('term:readme', 'term:readme', '# ${1:my-tool}\n\n${2:Describe what this tool does.}'),
  ]
}

function terminalClosingSuffix(tag, hasInlineClose) {
  const kind = tag.split(':')[1]
  if (TERM_YAML[kind]) return `\n${TERM_YAML[kind]}\n*/`
  if (kind === 'view') {
    return hasInlineClose ? `\n\${1:}\n/* @arkzen:${tag}:end */` : `\nkind: \${1|screen,loop,widget|}\n*/\n\${2:}\n/* @arkzen:${tag}:end */`
  }
  return `${hasInlineClose ? '' : ' */'}\n\${1:}\n/* @arkzen:${tag}:end */`
}

// Operating system tatemonos (engine/os): block snippets use the same fields the engine reads.
function osItems() {
  const yaml = (label, tag, body) => yamlSnippet(label, tag, body)
  const source = (label, lang, part, body) => ({
    label,
    detail: 'Operating system source block (your code is written verbatim)',
    insertText: new vscode.SnippetString(`/* @arkzen:os:source:${lang}:\${1:main}\npart: ${part}\n*/\n${body}\n/* @arkzen:os:source:${lang}:\${1:main}:end */`),
  })
  return [
    yaml('os:project (kernel)', 'os:project', 'name: ${1:my-kernel}\nkind: ${2|kernel,os,bootloader,bootapp,unikernel|}\narch: [${3|x86_64,aarch64,riscv64|}]\nlanguage: rs\nlicense: MIT'),
    yaml('os:project (firmware)', 'os:project', 'name: ${1:my-firmware}\nkind: firmware\narch: [arm-cortex-m]\nlanguage: rs\nlicense: MIT'),
    yaml('os:project (driver, linux)', 'os:project', 'name: ${1:my-driver}\nkind: driver\nhost: linux\nlanguage: c\nlicense: GPL-2.0-only'),
    yaml('os:project (distro)', 'os:project', 'name: ${1:my-distro}\nkind: distro\nlicense: MIT'),
    yaml('os:target:<arch>', 'os:target:${1|x86_64,aarch64,riscv64,arm-cortex-m|}', 'triple: ${2:x86_64-unknown-none}\nmachine: ${3:q35}'),
    yaml('os:board', 'os:board', 'name: ${1|qemu-lm3s6965evb,qemu-mps2-an385,qemu-microbit,stm32f103c8,nrf52840|}\nchip: ${2:lm3s6965}\nruntime: bare'),
    yaml('os:distro', 'os:distro', 'builder: ${1|buildroot,debootstrap,nixos|}\npackages: [${2:}]\nhostname: ${3:box}\nusers:\n  - name: ${4:operator}\nservices: [${5:}]'),
    yaml('os:driver:<name>', 'os:driver:${1:serial}', 'class: ${2:serial}\nbus: platform\nmodule: ${3:hello_serial}'),
    yaml('os:image', 'os:image', 'formats: [${1|elf,bin,iso,raw,initramfs|}]\nchecksums: sha256'),
    yaml('os:run', 'os:run', 'emulator: qemu\ndisplay: none\nserial: stdio'),
    yaml('os:test:<name>', 'os:test:${1:boots}', 'kind: boot\ntimeout: 40\nexpect: ["${2:boot ok}"]\nforbid: ["panic"]\nexit: poweroff'),
    source('os:source:rs (kernel entry)', 'rs', 'kernel\nentry: true', '#[no_mangle]\npub extern "C" fn kernel_main() -> ! {\n    kprintln!("${2:boot ok}");\n    ${3:halt()}\n}'),
    source('os:source:rs (firmware entry)', 'rs', 'kernel\nentry: true', '#[no_mangle]\npub extern "C" fn main() -> ! {\n    kprintln!("${2:firmware up}");\n    crate::platform::exit(true)\n}'),
    source('os:source:c (Linux module)', 'c', 'driver', '#include <linux/init.h>\n#include <linux/module.h>\n\nstatic int __init ${2:hello}_init(void) { return 0; }\nstatic void __exit ${2:hello}_exit(void) {}\nmodule_init(${2:hello}_init);\nmodule_exit(${2:hello}_exit);\nMODULE_LICENSE("GPL");'),
  ]
}

function gameItems() {
  return [
    gameYamlSnippet('Godot', 'godot:project', 'godot:project', 'godot_version: "4.x"\nname: \${1:My Godot Game}\nmain_scene: res://scenes/main.tscn\nrenderer: forward_plus'),
    gameYamlSnippet('Godot', 'godot:world', 'godot:world', 'tile_size: 1\ngrid_width: 40\ngrid_depth: 40\nblock_height: 0.6\nworld_margin: 2\nseed: 42\nprops: {}\nnpcs: {}'),
    gameYamlSnippet('Godot', 'godot:input', 'godot:input', 'actions:\n  move_left:\n    deadzone: 0.2\n    keys: [A, LEFT]'),
    gameYamlSnippet('Godot', 'godot:assets', 'godot:assets', 'textures:\n  player:\n    source: assets/player.png\n    filter: nearest'),
    gameYamlSnippet('Godot', 'godot:scene:<name>', 'godot:scene:\${1:main}', 'path: res://scenes/main.tscn\nroot:\n  name: Main\n  type: Node3D\nnodes: []'),
    gameYamlSnippet('Godot', 'godot:behavior:player', 'godot:behavior:player', 'script: res://scripts/player.gd\nscene: res://scenes/player.tscn\nlanguage: gdscript\nextends: CharacterBody3D\nmovement:\n  input: [move_left, move_right, move_up, move_down]\n  speed: 4.0'),
    gameYamlSnippet('Godot', 'godot:behavior:camera', 'godot:behavior:camera', 'script: res://scripts/camera_follow.gd\nnode: Camera3D\ntarget: Player\nprojection: perspective\nfollow:\n  offset: [0, 4, -7]\n  smoothing: 8'),
    gameYamlSnippet('Godot', 'godot:multiplayer', 'godot:multiplayer', 'enabled: true\nport: 24567\nmax_clients: 8\nsync_rate: 20\ndefault_address: 127.0.0.1'),
    gameYamlSnippet('Godot', 'godot:export', 'godot:export', 'presets:\n  windows:\n    runnable: true'),
    gameYamlSnippet('Unity', 'unity:project (scene mode)', 'unity:project', 'mode: scene\nunity_version: 6000.0.38f1\nname: \${1:My Unity Game}\nmain_scene: Assets/Scenes/Main.unity\nwidth: 1280\nheight: 720'),
    gameYamlSnippet('Unity', 'unity:project (dino runner)', 'unity:project', 'unity_version: 6000.0.38f1\nname: \${1:My Dino Runner}\nwidth: 1280\nheight: 720\npixels_per_unit: 100'),
    gameYamlSnippet('Unity', 'unity:game', 'unity:game', 'type: dino_runner\ndinosaur: dino\nobstacle: cactus\njump_key: Space\ngravity: -30\njump_velocity: 12.5\nground_y: -2\nscroll_speed: 7.5\nspawn_interval_min: 1.1\nspawn_interval_max: 2'),
    gameYamlSnippet('Unity', 'unity:visuals', 'unity:visuals', 'background_color: "#b3e0f5"\nground_color: "#338a4f"\ncamera_size: 5\nground_width: 24'),
    gameYamlSnippet('Unity', 'unity:controls', 'unity:controls', 'restart_key: R\npointer_enabled: true'),
    gameYamlSnippet('Unity', 'unity:scene:<name>', 'unity:scene:\${1:main}', 'path: Assets/Scenes/Main.unity\nnodes:\n  - name: MainCamera\n    type: camera\n    main: true\n    position: [0, 0, -10]'),
    gameYamlSnippet('Unity', 'unity:environment', 'unity:environment', 'ambient_color: "#a9c7d7"\nambient_intensity: 0.8\nfog_enabled: true\nfog_color: "#c5e0dc"\nfog_density: 0.008'),
    gameYamlSnippet('Unity', 'unity:assets', 'unity:assets', 'dino:\n  source: assets/dino.svg\ncactus:\n  source: assets/cactus.svg'),
    gameYamlSnippet('Unity', 'unity:export', 'unity:export', 'targets: [windows, linux, webgl]'),
    gameYamlSnippet('Unreal', 'unreal:project', 'unreal:project', 'mode: scene\nunreal_version: "5.6"\nname: \${1:My Unreal Game}\nmain_scene: main\nwidth: 1280\nheight: 720'),
    gameYamlSnippet('Unreal', 'unreal:scene:<name>', 'unreal:scene:\${1:main}', 'nodes:\n  - name: Ground\n    type: cube\n    position: [0, -0.5, 0]\n    scale: [20, 1, 20]\n  - name: Sun\n    type: light\n    light_type: directional\n    rotation: [45, -30, 0]\n  - name: MainCamera\n    type: camera\n    main: true\n    position: [0, 4, -7]\n    rotation: [20, 0, 0]'),
    gameYamlSnippet('Unreal', 'unreal:environment', 'unreal:environment', 'ambient_color: "#a9c7d7"\nambient_intensity: 0.8\nfog_enabled: true\nfog_color: "#c5e0dc"\nfog_density: 0.008'),
    gameYamlSnippet('Unreal', 'unreal:export', 'unreal:export', 'targets: [windows, linux]'),
  ]
}

const OAUTH_PROVIDERS = ['google', 'github', 'twitter', 'x', 'apple', 'microsoft', 'facebook', 'instagram', 'discord']

function oauthProviderItems(position, typed) {
  return OAUTH_PROVIDERS.map(name => {
    const item = new vscode.CompletionItem(name, vscode.CompletionItemKind.EnumMember)
    item.detail = name === 'x' ? '@arkzen:oauth provider (alias of twitter)' : '@arkzen:oauth provider'
    item.range = new vscode.Range(position.line, position.character - typed.length, position.line, position.character)
    return item
  })
}

function declaredLayouts(document) {
  const text = document.getText()
  const grab = re => [...text.matchAll(re)].map(m => m[1])
  return {
    web: grab(/@arkzen:web:layout:([A-Za-z0-9_-]+)/g),
    native: grab(/@arkzen:native:layout:(?!lynx:)([A-Za-z0-9_-]+)/g),
    lynx: grab(/@arkzen:native:layout:lynx:([A-Za-z0-9_-]+)/g),
  }
}

function layoutDeclarationItems(document, position, typed, before) {
  const isWeb = /@arkzen:web:page:layout:/.test(before)
  const isLynx = /@arkzen:native:page:lynx:layout:/.test(before)
  const known = declaredLayouts(document)
  const names = [...new Set(isWeb ? known.web : isLynx ? known.lynx : known.native)]
  const entries = []
  if (isWeb) {
    entries.push(['+auth', 'auth guard, no custom layout'], ['+guest', 'guest guard, no custom layout'])
    for (const n of names) entries.push([`+auth:${n}`, `auth guard + layout chain "${n}"`], [`+guest:${n}`, `guest guard + layout chain "${n}"`])
  }
  for (const n of names) entries.push([n, `custom layout "${n}" (plus its parent chain)`])
  if (!entries.length) entries.push(['app', `no layout declared in this file yet: define @arkzen:${isWeb ? 'web' : 'native'}:layout:<name> first`])
  return entries.map(([label, detail]) => {
    const item = new vscode.CompletionItem(label, vscode.CompletionItemKind.EnumMember)
    item.detail = detail
    item.filterText = label
    item.range = new vscode.Range(position.line, position.character - typed.length, position.line, position.character)
    return item
  })
}

function completionProvider() {
  const items = [...frontendItems(), ...backendItems(), ...gameItems(), ...extensionItems(), ...packageItems(), ...terminalItems(), ...osItems()]
  return {
    provideCompletionItems(document, position) {
      const line = document.lineAt(position.line).text
      const before = line.slice(0, position.character)
      const layoutLine = before.match(/\/\*\s*@arkzen:(?:web:page|native:page(?::lynx)?):layout:([^\s*]*)$/)
      if (layoutLine) return layoutDeclarationItems(document, position, layoutLine[1], before)

      const providerLine = before.match(/^\s*providers:\s*\[([^\]]*)$/)
      if (providerLine) return oauthProviderItems(position, /([A-Za-z]*)$/.exec(before)[1])

      const openTag = before.match(/\/\*\s*@arkzen:([A-Za-z0-9:_{}.+-]+)(\s*\*\/)?$/)

      if (openTag && isClosableTag(openTag[1])) {
        const close = new vscode.CompletionItem(
          `Close @arkzen:${openTag[1]}`,
          vscode.CompletionItemKind.Snippet
        )
        close.detail = 'Insert matching Tatemono closing marker'
        close.insertText = new vscode.SnippetString(closingSuffix(openTag[1], Boolean(openTag[2])))
        close.range = new vscode.Range(position.line, position.character, position.line, position.character)
        return [close]
      }

      function closingSuffix(tag, hasInlineClose) {
        const marker = tag.split(':')[0]
        if (marker === 'ext') return extClosingSuffix(tag, hasInlineClose)
        if (marker === 'term') return terminalClosingSuffix(tag, hasInlineClose)
        if (marker === 'godot' || marker === 'unity') {
          return `\n\${1:}\n*/\n/* @arkzen:${tag}:end */`
        }

        if (['jobs', 'console', 'notifications', 'mail'].includes(marker)) {
          const yaml = marker === 'jobs'
            ? 'queue: ${1:default}\ntries: ${2:3}\ntimeout: ${3:60}'
            : marker === 'console'
              ? 'signature: ${1:tatemono:command}\ndescription: ${2:Describe this command}'
              : marker === 'mail'
                ? 'subject: "${1:Welcome}"\ndata:\n  name: ${2:string}\n  app_name: ${3:string}'
                : 'channels: [database]\nmessage: ${1:Notification message}'
          const body = marker === 'mail' ? '${4:<h1>Mail content</h1>}' : '${4:}'
          return `\n${yaml}\n*/\n${body}\n/* @arkzen:${tag}:end */`
        }

        if (marker === 'file') {
          return `\npath: \${1:index.html}\n*/\n\${2:}\n/* @arkzen:${tag}:end */`
        }

        if (/^(?:web|native):layout:/.test(tag) && !hasInlineClose) {
          return `\nparent: \${1:parent-layout}\n*/\n\${2:}\n/* @arkzen:${tag}:end */`
        }

        const separator = ['endpoint', 'handler', 'middleware', 'policy', 'listener', 'module'].includes(marker)
          ? '\n*/'
          : ''
        return `${separator}\n\${1:}\n/* @arkzen:${tag}:end */`
      }

      function isClosableTag(tag) {
        return /^(?:(?:endpoint|handler|middleware|policy|listener|jobs|console|notifications|mail):(?:(?:php|ts|py|java|cs|go|rs):)?[A-Za-z0-9_-]+|module:rs|(?:web:(?:components|layout|page):[A-Za-z0-9_-]+|web:error:(?:404|500)|web:(?:animation|script|style)(?::[A-Za-z0-9_-]+)?)|(?:native:(?:components|layout|page):(?:(?:expo|rn|lynx):)?[A-Za-z0-9_-]+|native:error:(?:404|500)(?::(?:expo|rn|lynx))?|native:(?:animation|script):(?:expo|rn|lynx)(?::[A-Za-z0-9_-]+)?|native:style(?::(?:lynx:)?[A-Za-z0-9_-]+)?)|(?:godot:(?:project|world|input|assets|scene:[A-Za-z0-9_-]+|behavior:(?:player|camera)|multiplayer|export)|unity:(?:project|game|visuals|controls|scene:[A-Za-z0-9_-]+|environment|assets|export))|import:(?:expo|rn)|native:frame:(?:expo|rn|lynx)|desktop:frame:(?:electron|tauri)|file:[A-Za-z0-9_-]+|pkg:(?:source|test):[A-Za-z0-9_-]+:[A-Za-z0-9_-]+|pkg:readme(?::[A-Za-z0-9_-]+)?|term:(?:project|runtime:[a-z]+|config|theme|keymap(?::[A-Za-z0-9_.-]+)?|command:[A-Za-z0-9_.-]+|prompt:[A-Za-z0-9_.-]+|screen:[A-Za-z0-9_.-]+|data:[A-Za-z0-9_.-]+|loop:[A-Za-z0-9_.-]+|assets|export|readme|(?:view|handler|script|test):[a-z]+:[A-Za-z0-9_.-]+)|ext:(?:project|commands|menus|rules|export|locale:[A-Za-z0-9_]+|popup|sidepanel|background|(?:page|content|script):[A-Za-z0-9_-]+))$/.test(tag)
      }

      const markerStart = before.lastIndexOf('/* @arkzen:')
      if (markerStart < 0) return undefined

      const range = new vscode.Range(position.line, markerStart, position.line, position.character)
      return items.map(({ label, detail, insertText }) => {
        const item = new vscode.CompletionItem(label, vscode.CompletionItemKind.Snippet)
        item.detail = detail
        item.insertText = insertText
        item.range = range
        return item
      })
    },
  }
}

module.exports = { completionProvider }
