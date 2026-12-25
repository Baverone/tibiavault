import { Suspense, lazy } from 'react';
import { PLAYERS, playerBySlug } from './constants/players';
import { useHashRoute } from './hooks/useHashRoute';
import { useAllCharacters } from './hooks/useAllCharacters';
import { levelHeadline } from './domain/homeSummary';
import { AppShell } from './components/shell/AppShell';
import { TimersPanel } from './components/timers/TimersPanel';
import { HomePage } from './pages/HomePage';
import { CharacterPage } from './pages/CharacterPage';
import { MundoPage } from './pages/MundoPage';
import { ResumoPage } from './pages/ResumoPage';
import { PartilhaPage } from './pages/PartilhaPage';
import { BossesPage } from './pages/BossesPage';
import { StaminaCalculator } from './components/stamina/StaminaCalculator';
import { ArrowsCalculator } from './components/arrows/ArrowsCalculator';
import { PAGE_AJUDA } from './pages/ajuda';

// À parte: traz o catálogo das 845 criaturas, que as outras páginas não usam.
const BestiaryPage = lazy(() => import('./pages/BestiaryPage').then((m) => ({ default: m.BestiaryPage })));

const hoje = new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });

/**
 * A app: a casca comum, e dentro dela a página que o endereço pedir.
 *
 * Era um ficheiro com dois `useState` de separador, um `localStorage` por cada
 * um e três painéis montados ao mesmo tempo com `display:none` — «para que um
 * filtro meio preenchido não se perca ao trocar de separador». Isso deixou de
 * ser preciso: o que tinha de sobreviver à troca de página já sobrevive ao
 * recarregar, porque está no `localStorage` (o filtro de spots, os campos da
 * calculadora de hunt, os do treino de skills).
 *
 * O que continua montado em permanência são os TIMERS, e de propósito: são a
 * única coisa da app com contagem a correr, e são para estar à vista enquanto
 * se caça, seja qual for a página aberta.
 */
function App() {
  const [page, navigate, section] = useHashRoute();
  const { histories, loading, error: historyError, retry: retryHistory } = useAllCharacters();

  const player = playerBySlug(page);

  let subtitle: string | undefined;
  let content = null;

  if (player) {
    // `key`: 25/10/2026, sem ele o React reaproveitava a página do Baverone
    // para a do Bluey (e vice-versa). No primeiro render da troca a calculadora
    // de hunt ainda tinha o estado do outro boneco e o seu efeito gravava-o
    // por cima dos campos guardados deste. Uma página nova por boneco.
    content = <CharacterPage key={player.id} player={player} section={section} />;
    subtitle = `${player.vocation} — a XP, a previsão, a calculadora de hunt e as varinhas de treino.`;
  } else if (page === 'inicio') {
    content = <HomePage
        histories={histories}
        loading={loading}
        error={historyError}
        onRetry={retryHistory}
        onNavigate={navigate}
      />;
    const niveis = PLAYERS.map((p) => levelHeadline(p.name, histories[p.id] ?? [], Date.now()));
    subtitle = loading
      ? `O que a XP diz hoje (${hoje.format(new Date())}).`
      : `O que a XP diz hoje (${hoje.format(new Date())}): ${niveis.join(', ')}.`;
  } else if (page === 'resumo') {
    content = <ResumoPage histories={histories} loading={loading} error={historyError} onRetry={retryHistory} />;
  } else if (page === 'partilha') {
    content = <PartilhaPage histories={histories} loading={loading} error={historyError} onRetry={retryHistory} />;
  } else if (page === 'stamina') {
    content = <StaminaCalculator />;
  } else if (page === 'flechas') {
    content = <ArrowsCalculator />;
  } else if (page === 'bestiary') {
    content = (
      <Suspense fallback={<p className="nota">A abrir o Bestiary…</p>}>
        <BestiaryPage />
      </Suspense>
    );
  } else if (page === 'bosses') {
    content = <BossesPage histories={histories} />;
  } else {
    content = <MundoPage />;
  }

  return (
    <AppShell
      page={page}
      onNavigate={navigate}
      subtitle={subtitle}
      timers={
        <div className="timers-host">
          <div className="pghin">
            <TimersPanel />
          </div>
        </div>
      }
      help={PAGE_AJUDA[page]}
    >
      {content}
    </AppShell>
  );
}

export default App;
