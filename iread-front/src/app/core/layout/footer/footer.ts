import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { URLS } from '../../routing/app-paths';

@Component({
  selector: 'app-footer',
  imports: [RouterLink],
  templateUrl: './footer.html',
})
export class Footer {
  protected readonly urls = URLS;
  protected readonly socials = [
    { name: 'Facebook', href: 'https://www.facebook.com', icon: 'assets/icons/icon-facebook.webp' },
    {
      name: 'Instagram',
      href: 'https://www.instagram.com',
      icon: 'assets/icons/icon-instagram.svg',
    },
  ];
}
