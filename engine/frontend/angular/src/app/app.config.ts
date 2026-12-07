import { ApplicationConfig, ErrorHandler, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core'
import { Router, provideRouter, withInMemoryScrolling } from '@angular/router'
import { ArkzenErrorHandler } from '@/arkzen/core/lib/error'
import { initArkzenRouter } from '@/arkzen/core/adapters/router'
import { APP_ROUTES } from './routes'

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: ErrorHandler, useClass: ArkzenErrorHandler },
    provideRouter(APP_ROUTES, withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' })),
    provideAppInitializer(() => initArkzenRouter(inject(Router))),
  ],
}
