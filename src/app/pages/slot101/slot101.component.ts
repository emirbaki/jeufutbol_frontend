import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

interface GameCard {
  art: string;
  name: string;
  text: string;
}

/** Public page of the game Slot101. The text is in Turkish and the server renders it. */
@Component({
  selector: 'app-slot101',
  imports: [RouterLink],
  templateUrl: './slot101.component.html',
  styleUrl: './slot101.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Slot101Component {
  readonly playUrl = 'https://slot101.jeufutbol.com.tr/';

  readonly cards: GameCard[] = [
    { art: 'mirror', name: 'Ayna', text: 'Kendi çalışır. Sana atılan ilk Pas, Kilit ya da Takas kartı atana döner.' },
    { art: 'insurance', name: 'Sigorta', text: 'Kendi çalışır. Yiyeceğin ilk 101 cezayı çaycı geri yollar.' },
    { art: 'limit_break', name: 'Limit Kır', text: 'Bu el açma sınırın 20 puan düşer. Çiftten açmak için bir çift az yeter.' },
    { art: 'lock', name: 'Kilit', text: 'Seçtiğin rakip bir tur slot çeviremez, kart oynayamaz, taş işleyemez.' },
    { art: 'okey_change', name: 'Yeni Okey', text: 'Yeni gösterge açılır ve okey değişir. Biri elini açtıysa çalışmaz.' },
    { art: 'fortune', name: 'Falcı', text: 'Destenin ilk 3 taşını görürsün. Hangisi önce çekilsin, sen seçersin.' },
    { art: 'paint', name: 'Boya', text: 'Seçtiğin taşın rengini değiştirirsin.' },
    { art: 'tweak', name: '±1', text: 'Seçtiğin taşın sayısını 1 artırır ya da azaltırsın.' },
    { art: 'peek', name: 'Göz At', text: 'Sonraki oyuncunun ıstakasını bu tur görürsün.' },
    { art: 'swap', name: 'Takas', text: 'Seçtiğin taşı sonraki oyuncuya verir, ondan rastgele bir taş alırsın.' },
    { art: 'plus2', name: '+2 Taş', text: 'Sonraki oyuncu ortadan 2 taş çeker.' },
    { art: 'skip', name: 'Pas', text: 'Sonraki oyuncunun sırası atlanır.' },
    { art: 'reverse', name: 'Ters Yön', text: 'Oyunun yönü tersine döner.' },
    { art: 'respin', name: 'Tekrar', text: 'Slotu bir kez daha çevirirsin.' },
    { art: 'partner_swap', name: 'Eşinle Takas', text: 'Eşine bir taş verir, onun elinden istediğin bir taşı alırsın.' },
    { art: 'partner_peek', name: 'Kaş Göz', text: 'Sen ve eşin, sıran bitene kadar birbirinizin elini görürsünüz.' },
    { art: 'partner_boost', name: 'Destek', text: 'Eşinin açma sınırı 20 puan düşer. Eşin açıksa bir kart kazanır.' },
    { art: 'partner_shield', name: 'Kalkan', text: 'Sen ya da eşin, bir sonraki kötü etkiyi bir kez engellersiniz.' },
  ];

  constructor() {
    const title = 'Slot101: 101 Okey, slot ve sürpriz kartlar';
    const description =
      'Slot101, klasik 101 okey kurallarına bir slot makinesi ve 18 sürpriz kart ekler. Online, eşli ya da botlara karşı oyna. Kurallar ve kart rehberi bu sayfada.';
    const meta = inject(Meta);
    inject(Title).setTitle(title);
    meta.updateTag({ name: 'description', content: description });
    meta.updateTag({ property: 'og:title', content: title });
    meta.updateTag({ property: 'og:description', content: description });
    meta.updateTag({ property: 'og:type', content: 'website' });
    meta.updateTag({ property: 'og:url', content: 'https://jeufutbol.com.tr/slot101' });
    meta.updateTag({ property: 'og:image', content: 'https://jeufutbol.com.tr/assets/slot101/slot.webp' });
  }
}
