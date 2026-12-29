export type AppScreen =
  | 'home'
  | 'classic'
  | 'gos-menu'
  | 'gos-solo'
  | 'gos-local'
  | 'gos-online'
  | 'gos-saved'
  | 'deck'
  | 'deck-import'
  | 'deck-battle'
  | 'deck-ranking'
  | 'deck-history'
  | 'feed'
  | 'donate'
  | 'friends'
  | 'settings'
  | 'admin-validation'
  | 'invite';

export type DeckHubTab = 'my-deck' | 'battle' | 'ranking' | 'history';

export function isDeckHubScreen(screen: AppScreen): boolean {
  return (
    screen === 'deck' ||
    screen === 'deck-battle' ||
    screen === 'deck-ranking' ||
    screen === 'deck-history'
  );
}

export function deckHubTabFromScreen(screen: AppScreen): DeckHubTab {
  if (screen === 'deck-battle') return 'battle';
  if (screen === 'deck-ranking') return 'ranking';
  if (screen === 'deck-history') return 'history';
  return 'my-deck';
}

export function screenFromDeckHubTab(tab: DeckHubTab): AppScreen {
  if (tab === 'battle') return 'deck-battle';
  if (tab === 'ranking') return 'deck-ranking';
  if (tab === 'history') return 'deck-history';
  return 'deck';
}

export interface ParsedRoute {
  screen: AppScreen;
  showTrickList: boolean;
  trickId: number | null;
  inviteToken: string | null;
}

const SCREEN_TO_PATH: Record<AppScreen, string> = {
  home: '/',
  classic: '/classic',
  'gos-menu': '/game',
  'gos-solo': '/game/solo',
  'gos-local': '/game/local',
  'gos-online': '/game/online',
  'gos-saved': '/game/salvos',
  'deck-battle': '/deck/batalha',
  'deck-ranking': '/deck/ranking',
  'deck-history': '/deck/historico',
  feed: '/feed',
  deck: '/deck',
  'deck-import': '/deck/importar',
  friends: '/amigos',
  donate: '/apoie',
  settings: '/configuracoes',
  'admin-validation': '/validacao',
  invite: '/convite',
};

const PATH_TO_SCREEN: Record<string, AppScreen> = {
  '/': 'home',
  '/classic': 'classic',
  '/game': 'gos-menu',
  '/game/solo': 'gos-solo',
  '/game/local': 'gos-local',
  '/game/online': 'gos-online',
  '/game/salvos': 'gos-saved',
  '/batalha': 'deck-battle',
  '/deck/batalha': 'deck-battle',
  '/deck/battle': 'deck-battle',
  '/deck/ranking': 'deck-ranking',
  '/deck/historico': 'deck-history',
  '/deck/history': 'deck-history',
  '/feed': 'feed',
  '/deck': 'deck',
  '/deck/importar': 'deck-import',
  '/amigos': 'friends',
  '/apoie': 'donate',
  '/configuracoes': 'settings',
  '/validacao': 'admin-validation',
};

export function normalizePathname(pathname: string): string {
  const clean = pathname.replace(/\/+$/, '');
  return clean === '' ? '/' : clean;
}

export function parseRoute(pathname: string): ParsedRoute {
  const path = normalizePathname(pathname);

  if (path === '/lista') {
    return { screen: 'home', showTrickList: true, trickId: null, inviteToken: null };
  }

  const trickMatch = path.match(/^\/manobra\/(\d+)$/);
  if (trickMatch) {
    return {
      screen: 'home',
      showTrickList: false,
      trickId: Number(trickMatch[1]),
      inviteToken: null,
    };
  }

  const inviteMatch = path.match(/^\/(?:convite|invite)\/([A-Za-z0-9-]+)$/);
  if (inviteMatch) {
    return {
      screen: 'invite',
      showTrickList: false,
      trickId: null,
      inviteToken: inviteMatch[1],
    };
  }

  const screen = PATH_TO_SCREEN[path] ?? 'home';
  return { screen, showTrickList: false, trickId: null, inviteToken: null };
}

export function screenToPath(screen: AppScreen): string {
  return SCREEN_TO_PATH[screen] ?? '/';
}

export function navigateToPath(path: string, replace = false): void {
  if (typeof window === 'undefined') return;
  const normalized = normalizePathname(path);
  const current = normalizePathname(window.location.pathname);
  if (normalized === current) return;
  if (replace) {
    window.history.replaceState(null, '', normalized);
  } else {
    window.history.pushState(null, '', normalized);
  }
}
