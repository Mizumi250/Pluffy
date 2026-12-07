// ============================================================
// ARKZEN Angular — App shell
// Renders the current route (src/app/routes.ts, with exit/enter page
// transitions) and mounts the app-wide ToastProvider so useToast()
// works on every page.
// ============================================================
import { ChangeDetectionStrategy, Component } from '@angular/core'
import { RouterOutlet } from '@angular/router'
import { ToastProvider } from '@/arkzen/core/components/Toast'

@Component({
  selector: 'ark-root',
  imports: [RouterOutlet, ToastProvider],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ark-toast-provider><router-outlet /></ark-toast-provider>`,
})
export class App {}
