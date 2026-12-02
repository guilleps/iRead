import { Component, computed, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { URLS } from '../../routing/app-paths';
import { NavLink } from './nav-links';

/**
 * Header único de la app. Sin links ni CTA se muestra solo el logo
 * (pantallas de sesión); con links muestra la navegación y el menú móvil.
 */
@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
})
export class Header {
  protected readonly urls = URLS;

  readonly links = input<NavLink[]>([]);
  readonly hint = input<string>();
  readonly cta = input<NavLink>();

  protected readonly menuOpen = signal(false);
  protected readonly hasMenu = computed(() => this.links().length > 0 || !!this.cta());
}
