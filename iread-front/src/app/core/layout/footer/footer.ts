import { Component } from '@angular/core';

@Component({
  selector: 'app-footer',
  templateUrl: './footer.html',
})
export class Footer {
  protected readonly socials = [
    { name: 'Facebook', href: 'https://www.facebook.com', icon: 'assets/icons/icon-facebook.webp' },
    {
      name: 'Instagram',
      href: 'https://www.instagram.com',
      icon: 'assets/icons/icon-instagram.svg',
    },
  ];
}
