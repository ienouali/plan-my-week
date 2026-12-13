import { onBeforeUnmount, ref, watchEffect } from 'vue';
import { useStorage } from '@storage-persist/vue';

export type ThemeChoice = 'auto' | 'light' | 'dark';

/** The theme choice, saved on this device, applied to <html data-theme>. Call once in App. */
export function useTheme() {
  const choice = useStorage<ThemeChoice>('theme', 'auto');

  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const systemDark = ref(media.matches);
  const onChange = (e: MediaQueryListEvent) => (systemDark.value = e.matches);
  media.addEventListener('change', onChange);
  onBeforeUnmount(() => media.removeEventListener('change', onChange));

  watchEffect(() => {
    const dark = choice.value === 'dark' || (choice.value === 'auto' && systemDark.value);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#202024' : '#f3eee4');
  });

  return choice;
}
