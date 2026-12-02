import { Component, input, output, signal } from '@angular/core';

/** Zona para arrastrar un archivo o hacer clic y elegirlo. */
@Component({
  selector: 'app-file-drop',
  host: { class: 'block' },
  template: `
    <label
      class="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition"
      [class]="
        dragging()
          ? 'border-brand-orange bg-brand-orange/5'
          : 'border-gray-300 bg-gray-50 hover:border-gray-400 hover:bg-gray-100'
      "
      (dragover)="$event.preventDefault(); dragging.set(true)"
      (dragleave)="dragging.set(false)"
      (drop)="onDrop($event)"
    >
      <svg
        class="size-10 text-gray-400"
        fill="none"
        viewBox="0 0 24 24"
        stroke-width="1.5"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5"
        />
      </svg>
      <span class="font-semibold text-gray-800">{{ title() }}</span>
      <span class="text-sm text-gray-500">{{ hint() }}</span>
      <input type="file" class="sr-only" [accept]="accept()" (change)="onSelect($event)" />
    </label>
  `,
})
export class FileDrop {
  readonly accept = input('');
  readonly title = input('Arrastra un archivo o haz clic para elegirlo');
  readonly hint = input('');
  readonly picked = output<File>();

  protected readonly dragging = signal(false);

  protected onSelect(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = ''; // permite volver a elegir el mismo archivo
    if (file) this.picked.emit(file);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.picked.emit(file);
  }
}
