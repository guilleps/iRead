import { Component, ElementRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { TeacherAccount } from '../../../auth/teacher-account';
import { URLS } from '../../../routing/app-paths';

/** Avatar + nombre del docente con menú desplegable (Mi perfil / Cerrar sesión). */
@Component({
  selector: 'app-account-menu',
  imports: [RouterLink, Avatar],
  host: {
    class: 'relative',
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
  template: `
    <button
      type="button"
      class="flex cursor-pointer items-center gap-2.5 rounded-full py-1 pr-3 pl-1 transition-colors hover:bg-desk"
      aria-haspopup="menu"
      [attr.aria-expanded]="open()"
      (click)="open.update((v) => !v)"
    >
      <app-avatar [name]="account.fullName()" [photo]="account.profile()?.photoUrl ?? null" />
      <span class="hidden max-w-48 truncate pt-0.5 text-base font-semibold sm:block">
        {{ account.fullName() }}
      </span>
      <svg
        class="size-4 text-ink-soft transition-transform"
        [class.rotate-180]="open()"
        fill="none"
        viewBox="0 0 24 24"
        stroke-width="2.5"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
      </svg>
    </button>

    @if (open()) {
      <div
        role="menu"
        class="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-rule bg-paper py-1.5 shadow-[0_14px_32px_rgb(20_40_80/0.14)]"
      >
        <div class="border-b border-rule px-4 pt-2 pb-3">
          <p class="truncate font-display font-semibold">{{ account.fullName() }}</p>
          <p class="truncate text-[0.9375rem] text-ink-soft">{{ account.profile()?.email }}</p>
        </div>
        <a
          role="menuitem"
          [routerLink]="urls.teacher.profile"
          class="block px-4 py-2.5 font-display font-medium transition-colors hover:bg-desk"
          (click)="open.set(false)"
        >
          Mi perfil
        </a>
        <button
          type="button"
          role="menuitem"
          class="block w-full cursor-pointer px-4 py-2.5 text-left font-medium text-bad transition-colors hover:bg-bad-soft"
          (click)="signOut()"
        >
          Cerrar sesión
        </button>
      </div>
    }
  `,
})
export class AccountMenu {
  protected readonly account = inject(TeacherAccount);
  protected readonly urls = URLS;
  protected readonly open = signal(false);

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly router = inject(Router);

  protected onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  protected async signOut(): Promise<void> {
    this.open.set(false);
    // Primero se sale (puede pedir confirmación si hay avance sin guardar);
    // la sesión solo se cierra si la navegación se concretó.
    if (await this.router.navigateByUrl(URLS.home)) {
      this.account.signOut();
    }
  }
}
