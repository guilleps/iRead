import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { TeacherAccount } from '../../auth/teacher-account';
import { URLS } from '../../routing/app-paths';
import { AccountMenu } from './account-menu/account-menu';
import { NavLink } from './nav-links';

/**
 * Header único de la app. Sin links ni CTA se muestra solo el logo
 * (pantallas de sesión); con links muestra la navegación y el menú móvil.
 */
@Component({
  selector: 'app-header',
  imports: [RouterLink, AccountMenu],
  templateUrl: './header.html',
})
export class Header {
  protected readonly urls = URLS;

  readonly links = input<NavLink[]>([]);
  readonly hint = input<string>();
  readonly cta = input<NavLink>();
  readonly showAccount = input(false);
  /** Sin fondo propio: flota sobre el campo de color de las pantallas del estudiante. */
  readonly kid = input(false);

  private readonly account = inject(TeacherAccount);
  protected readonly accountVisible = computed(
    () => this.showAccount() && this.account.isSignedIn(),
  );

  private readonly router = inject(Router);
  /** URL actual sin query ni fragmento. */
  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.cleanUrl()),
    ),
    { initialValue: this.cleanUrl() },
  );

  protected readonly menuOpen = signal(false);
  protected readonly hasMenu = computed(() => this.links().length > 0 || !!this.cta());

  protected isActive(item: NavLink): boolean {
    const url = this.currentUrl();
    return item.isActive
      ? item.isActive(url)
      : url === item.link || url.startsWith(`${item.link}/`);
  }

  private cleanUrl(): string {
    return this.router.url.split(/[?#]/)[0];
  }
}
