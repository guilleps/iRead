import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Footer } from './core/layout/footer/footer';
import { ConfirmDialog } from './shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Footer, ConfirmDialog],
  templateUrl: './app.html',
  host: { class: 'flex min-h-dvh flex-col' },
})
export class App {}
