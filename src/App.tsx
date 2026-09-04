import React, { useState } from 'react';
import { NavigationBar, ScreenType } from '@/components/NavigationBar';
import { Home } from '@/pages/Home';
import { ClassicScreen } from '@/pages/ClassicScreen';
import { GameOfSkate } from '@/pages/GameOfSkate';
import { TrickList } from '@/pages/TrickList';
import { Journey } from '@/pages/Journey';
import { Donate } from '@/pages/Donate';
import { InstallPrompt } from '@/components/InstallPrompt';

export const App: React.FC = () => {
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('home');

  return (
    <div className="w-full min-h-screen bg-background text-foreground flex flex-col items-center relative">
      <InstallPrompt />

      {/* Screen Router */}
      <main className="w-full flex-1">
        {currentScreen === 'home' && (
          <Home
            onNavigate={setCurrentScreen}
            onOpenTrickList={() => setCurrentScreen('tricks')}
          />
        )}
        {currentScreen === 'classic' && (
          <ClassicScreen
            onBack={() => setCurrentScreen('home')}
            onOpenTrickList={() => setCurrentScreen('tricks')}
            onOpenDonate={() => setCurrentScreen('donate')}
          />
        )}
        {currentScreen === 'gos' && (
          <GameOfSkate
            onBack={() => setCurrentScreen('home')}
            onOpenTrickList={() => setCurrentScreen('tricks')}
            onOpenDonate={() => setCurrentScreen('donate')}
          />
        )}
        {currentScreen === 'tricks' && (
          <TrickList
            onBack={() => setCurrentScreen('home')}
            onOpenDonate={() => setCurrentScreen('donate')}
          />
        )}
        {currentScreen === 'journey' && (
          <Journey
            onBack={() => setCurrentScreen('home')}
            onOpenDonate={() => setCurrentScreen('donate')}
          />
        )}
        {currentScreen === 'donate' && (
          <Donate
            onBack={() => setCurrentScreen('home')}
          />
        )}
      </main>

      {/* Global Bottom Navigation Bar */}
      <NavigationBar
        currentScreen={currentScreen}
        onSelectScreen={setCurrentScreen}
      />
    </div>
  );
};

export default App;
