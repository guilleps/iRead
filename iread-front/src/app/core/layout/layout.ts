import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Header } from './header/header';
import { HeaderConfig } from './header/nav-links';

/**
 * Layout único: header + contenido.
 * El header se configura con `data: { header: HeaderConfig }` en la ruta del layout
 * o en cualquiera de sus hijas (la ruta más profunda gana).
 */
@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, Header],
  host: { class: 'relative flex flex-1 flex-col' },
  template: `
    <!-- En pantallas del estudiante el header flota sobre el campo de color de la página -->
    <app-header
      [class]="header().kid ? 'absolute inset-x-0 top-0 z-20 block' : 'relative z-20 block'"
      [links]="header().links ?? []"
      [hint]="header().hint"
      [cta]="header().cta"
      [showAccount]="!!header().showAccount"
      [kid]="!!header().kid"
    />
    <div class="flex flex-1 flex-col"><router-outlet /></div>
  `,
})
export class Layout {
  private readonly route = inject(ActivatedRoute);

  protected readonly header = toSignal(
    inject(Router).events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.resolveHeader()),
    ),
    { initialValue: this.resolveHeader() },
  );

  private resolveHeader(): HeaderConfig {
    let snapshot = this.route.snapshot;
    let config: HeaderConfig = snapshot.data['header'] ?? {};
    while (snapshot.firstChild) {
      snapshot = snapshot.firstChild;
      config = snapshot.data['header'] ?? config;
    }
    return config;
  }
}
