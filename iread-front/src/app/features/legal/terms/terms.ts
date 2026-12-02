import { DatePipe } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TERMS_LAST_UPDATED, TERMS_SECTIONS } from './terms-content';

/** Términos y Condiciones de iRead. */
@Component({
  selector: 'app-terms',
  imports: [DatePipe, RouterLink],
  host: { class: 'flex flex-1 flex-col' },
  templateUrl: './terms.html',
})
export class Terms {
  protected readonly sections = TERMS_SECTIONS;
  protected readonly lastUpdated = TERMS_LAST_UPDATED;

  protected isList(block: string | string[]): block is string[] {
    return Array.isArray(block);
  }
}
