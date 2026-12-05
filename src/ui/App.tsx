import '@fontsource/barlow/400.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import './theme.css';
import { useLiveQuery } from 'dexie-react-hooks';
import { FolderOpen, Plus, Settings as SettingsIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getSettings, listRoutes, requestPersistentStorage } from '../data/repos';
import { Toast } from './common/Toast';
import { todayIso } from './dates';
import { CreateRoute } from './screens/CreateRoute/CreateRoute';
import { CopyStops } from './screens/CopyStops/CopyStops';
import { Drawer } from './screens/Drawer/Drawer';
import { RouteScreen } from './screens/RouteScreen/RouteScreen';
import { StopDetail } from './screens/StopDetail/StopDetail';
import { RouteDetails } from './screens/RouteDetails/RouteDetails';
import { Settings } from './screens/Settings/Settings';
import { Stats } from './screens/Stats/Stats';
import { LoadVehicle } from './screens/LoadVehicle/LoadVehicle';
import { ScanScreen } from './screens/Scan/ScanScreen';
import { VerifyScreen } from './screens/Verify/VerifyScreen';
import { AddressSearch } from './screens/AddStop/AddressSearch';
import { PasteAddresses } from './screens/AddStop/PasteAddresses';
import { ListPhoto } from './screens/AddStop/ListPhoto';
import { PickOnMap } from './screens/AddStop/PickOnMap';
import { VoiceInput } from './screens/AddStop/VoiceInput';
import { cleanupExpiredRoutes } from '../data/retentionStore';
import { geocoder } from './appServices';
import { StopTypes } from './screens/StopTypes/StopTypes';
import type { Snap } from './sheet/BottomSheet';
import { AppStateContext, type AppState, type OpenScreen, type ScreenName } from './useAppState';

function useTheme(): 'dark' | 'light' {
  const settings = useLiveQuery(getSettings, []);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq?.addEventListener?.('change', onChange);
    return () => mq?.removeEventListener?.('change', onChange);
  }, []);
  const pref = settings?.theme ?? 'dark';
  const theme = pref === 'auto' ? (systemDark ? 'dark' : 'light') : pref;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return theme;
}

export default function App() {
  const theme = useTheme();
  const today = todayIso();
  const [currentRouteId, setCurrentRouteId] = useState<string>();
  const [screen, setScreen] = useState<OpenScreen | null>(null);
  const [sheet, setSheet] = useState<Snap>('half');
  const [toast, setToast] = useState<{ message: string; action?: { label: string; onPress: () => void } } | null>(null);
  const routes = useLiveQuery(listRoutes, []);

  useEffect(() => {
    void requestPersistentStorage();
    void cleanupExpiredRoutes(todayIso());
  }, []);

  // All'avvio apre il percorso di oggi più recente.
  useEffect(() => {
    if (currentRouteId || !routes) return;
    const todays = routes.find((r) => r.date === today);
    if (todays) setCurrentRouteId(todays.id);
  }, [routes, currentRouteId, today]);

  // Se il percorso aperto viene eliminato, torna allo stato iniziale.
  useEffect(() => {
    if (currentRouteId && routes && !routes.some((r) => r.id === currentRouteId)) setCurrentRouteId(undefined);
  }, [routes, currentRouteId]);

  const openScreen = useCallback((name: ScreenName, params?: Record<string, string>) => setScreen({ name, params }), []);
  const closeScreen = useCallback(() => setScreen(null), []);
  const showToast = useCallback<AppState['showToast']>((message, action) => setToast({ message, action }), []);

  const state = useMemo<AppState>(
    () => ({ currentRouteId, setCurrentRouteId, sheet, setSheet, openScreen, closeScreen, showToast }),
    [currentRouteId, sheet, openScreen, closeScreen, showToast],
  );

  const openRoute = (id: string) => {
    setCurrentRouteId(id);
    setScreen(null);
  };

  return (
    <AppStateContext.Provider value={state}>
      {currentRouteId ? (
        <RouteScreen routeId={currentRouteId} theme={theme} />
      ) : (
        routes && (
          <main className="welcome">
            <div className="welcome-mark" aria-hidden="true">
              <span className="plate lg">1</span>
              <span className="plate lg">2</span>
              <span className="plate lg">3</span>
            </div>
            <h1 className="welcome-brand">Civicor</h1>
            <p className="welcome-text">Nessun percorso per oggi</p>
            <button className="btn-primary" onClick={() => openScreen('createRoute')}>
              <Plus size={20} aria-hidden="true" />
              Crea percorso
            </button>
            {routes.length > 0 && (
              <button className="btn-secondary" onClick={() => openScreen('drawer')}>
                <FolderOpen size={20} aria-hidden="true" />
                Apri un percorso esistente
              </button>
            )}
            <button className="btn-ghost welcome-settings" onClick={() => openScreen('settings')}>
              <SettingsIcon size={18} aria-hidden="true" />
              Impostazioni
            </button>
          </main>
        )
      )}

      {screen?.name === 'drawer' && (
        <Drawer
          today={today}
          currentRouteId={currentRouteId}
          onOpenRoute={openRoute}
          onCreateRoute={() => openScreen('createRoute')}
          onOpenSettings={() => openScreen('settings')}
          onOpenStats={() => openScreen('stats')}
          onClose={closeScreen}
        />
      )}
      {screen?.name === 'loadVehicle' && screen.params?.routeId && (
        <LoadVehicle routeId={screen.params.routeId} onClose={closeScreen} />
      )}
      {screen?.name === 'stats' && (
        <Stats month={today.slice(0, 7)} currentMonth={today.slice(0, 7)} today={today} onOpenRoute={openRoute} onClose={closeScreen} />
      )}
      {screen?.name === 'createRoute' && (
        <CreateRoute
          today={today}
          onCreated={(id, { copyStops }) => {
            setCurrentRouteId(id);
            setScreen(copyStops ? { name: 'copyStops', params: { routeId: id, fromCreate: '1' } } : null);
          }}
          onClose={closeScreen}
        />
      )}
      {screen?.name === 'copyStops' && screen.params?.routeId && (
        <CopyStops
          targetRouteId={screen.params.routeId}
          fromCreate={!!screen.params.fromCreate}
          onDone={() => openRoute(screen.params!.routeId)}
        />
      )}

      {screen?.name === 'stopDetail' && screen.params?.stopId && (
        <StopDetail
          stopId={screen.params.stopId}
          onClose={closeScreen}
          onManageTypes={() => openScreen('stopTypes', { backTo: screen.params!.stopId })}
          onChangeAddress={(stopId) => openScreen('search', { routeId: currentRouteId ?? '', stopId })}
          onAddNext={screen.params.fromSearch ? () => openScreen('search', { routeId: screen.params!.fromSearch }) : undefined}
          onAddNextVoice={screen.params.fromSearch ? () => openScreen('voice', { routeId: screen.params!.fromSearch! }) : undefined}
        />
      )}
      {screen?.name === 'stopTypes' && (
        <StopTypes
          onClose={() => (screen.params?.backTo ? openScreen('stopDetail', { stopId: screen.params.backTo }) : closeScreen())}
        />
      )}

      {screen?.name === 'scan' && screen.params?.routeId && (
        <ScanScreen
          routeId={screen.params.routeId}
          onDone={(routeId) => openScreen('verify', { routeId })}
          onManualAdd={() => openScreen('search', { routeId: screen.params!.routeId })}
          onClose={closeScreen}
          onOpenSettings={() => openScreen('settings')}
        />
      )}
      {screen?.name === 'verify' && screen.params?.routeId && (
        <VerifyScreen routeId={screen.params.routeId} theme={theme} onFinish={closeScreen} onClose={closeScreen} />
      )}
      {screen?.name === 'search' && screen.params?.routeId && (
        <AddressSearch
          routeId={screen.params.routeId}
          stopId={screen.params.stopId}
          geocoder={geocoder}
          onClose={closeScreen}
          onPickOnMap={() => openScreen('pickOnMap', { routeId: screen.params!.routeId })}
          onPaste={() => openScreen('paste', { routeId: screen.params!.routeId })}
          onPhotoList={() => openScreen('listPhoto', { routeId: screen.params!.routeId })}
          onOpenStop={(stopId) => openScreen('stopDetail', { stopId })}
          onAdded={
            screen.params.stopId ? undefined : (stopId) => openScreen('stopDetail', { stopId, fromSearch: screen.params!.routeId })
          }
        />
      )}
      {screen?.name === 'listPhoto' && screen.params?.routeId && (
        <ListPhoto routeId={screen.params.routeId} geocoder={geocoder} onDone={() => openScreen('verify', { routeId: screen.params!.routeId })} onClose={closeScreen} />
      )}
      {screen?.name === 'paste' && screen.params?.routeId && (
        <PasteAddresses routeId={screen.params.routeId} geocoder={geocoder} onDone={() => openScreen('verify', { routeId: screen.params!.routeId })} onClose={closeScreen} />
      )}
      {screen?.name === 'pickOnMap' && screen.params?.routeId && (
        <PickOnMap routeId={screen.params.routeId} start={{ lat: 36.9258, lng: 14.7306 }} theme={theme} onDone={closeScreen} onClose={closeScreen} />
      )}
      {screen?.name === 'voice' && screen.params?.routeId && (
        <VoiceInput routeId={screen.params.routeId} geocoder={geocoder} onClose={closeScreen} />
      )}
      {screen?.name === 'settings' && <Settings onClose={closeScreen} />}
      {screen?.name === 'routeDetails' && currentRouteId && (
        <RouteDetails routeId={currentRouteId} geocoder={geocoder} onClose={closeScreen} />
      )}

      {toast && <Toast message={toast.message} action={toast.action} onDismiss={() => setToast(null)} />}
    </AppStateContext.Provider>
  );
}
