import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { avatarUrl } from '../../../utils/avatar-url';

export type AvatarTone = 'peach' | 'mint' | 'sky' | 'rose' | 'lavender' | 'ink';

const TONES: Record<AvatarTone, string> = {
  peach: 'bg-tile-peach text-ink',
  mint: 'bg-tile-mint text-ink',
  sky: 'bg-tile-sky text-ink',
  rose: 'bg-tile-rose text-ink',
  lavender: 'bg-lavender text-ink',
  ink: 'bg-ink text-surface-raised'
};

/** Foto HTTPS o iniciales si no hay foto/no carga. Decorativo: el nombre se muestra aparte. */
@Component({
  selector: 'app-avatar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span
    [class]="toneClass()"
    [class.h-full]="fill()"
    [class.w-full]="fill()"
    [style.width.px]="fill() ? null : size()"
    [style.height.px]="fill() ? null : size()"
    [style.font-size.px]="fill() ? null : size() * 0.36"
    aria-hidden="true"
    >@if (photo(); as source) {
      <img [src]="source" alt="" [width]="size()" [height]="size()" class="h-full w-full rounded-full object-cover"
        referrerpolicy="no-referrer" (error)="failedUrl.set(source)" />
    } @else { {{ initials() }} }</span
  >`,
  host: { class: 'inline-flex' }
})
export class AvatarComponent {
  readonly name = input('');
  readonly tone = input<AvatarTone | string>('peach');
  readonly size = input(36);
  /** Take dimensions and font size from a responsive host (for room tiles). */
  readonly fill = input(false);
  protected readonly failedUrl = signal<string | null>(null);
  protected readonly photo = computed(() => {
    const source = avatarUrl(this.tone());
    return source !== this.failedUrl() ? source : null;
  });

  protected readonly initials = computed(() =>
    this.name()
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('')
  );

  protected readonly toneClass = computed(
    () => `grid place-items-center rounded-full font-semibold ring-2 ring-surface-raised shadow-inset ${TONES[this.tone() as AvatarTone] ?? TONES.peach}`
  );
}
