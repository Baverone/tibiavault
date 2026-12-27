import { useEffect } from 'react';
import {
  calculateSkillTraining,
  LASTING_EXERCISE_CHARGES,
  LOYALTY_BONUS_OPTIONS,
  minSkillLevel,
  SKILL_LABELS,
  VOCATION_LABELS,
  VOCATION_SKILLS,
  type TrainableSkill,
  type Vocation,
} from '../../domain/skillTraining';
import { dropSavedTarget, savedTarget } from '../../domain/skillGoal';
import { parseNonNegativeInteger, parsePercentMissing } from '../../domain/validation';
import type { PlayerMeta } from '../../constants/players';
import { useCharacterVocation } from '../../hooks/useCharacterVocation';
import { useSkillTrainingConfig } from '../../hooks/useSkillTrainingConfig';
import type { SkillEntryInput, SkillTrainingConfig } from '../../storage/skillTrainingStorage';
import { Icon } from '../shell/icons';
import { SkillTrainingRow } from './SkillTrainingRow';
import { SaveReadingBar } from './SaveReadingBar';
import { ChargesTimeLeft } from './ChargesTimeLeft';
import type { SkillsHistoryState } from '../../hooks/useSkillsHistory';

interface SkillTrainingCalculatorProps {
  player: PlayerMeta;
  /** O histórico dos skills (20/11/2026): o botão «Gravar leitura» grava aqui. */
  history: SkillsHistoryState;
}

const VOCATIONS: Vocation[] = ['knight', 'paladin', 'sorcerer', 'druid', 'monk'];
const KNIGHT_WEAPONS: ('axe' | 'sword' | 'club')[] = ['axe', 'sword', 'club'];
const EMPTY_ENTRY: SkillEntryInput = { level: '', percent: '' };

/** Which skills should get a row, given the vocation and (for Knight) chosen weapons.
 * Knights only train weapon + Magic Level here — Shielding is intentionally left out. */
function activeSkills(vocation: Vocation, knightWeapons: ('axe' | 'sword' | 'club')[]): TrainableSkill[] {
  if (vocation !== 'knight') return VOCATION_SKILLS[vocation];
  return [...knightWeapons, 'magic'];
}

export function SkillTrainingCalculator({ player, history }: SkillTrainingCalculatorProps) {
  const accentColor = player.accentColor;
  const { vocation, loading, detect, setManualVocation } = useCharacterVocation(player.id, player.name);
  const { config, updateConfig } = useSkillTrainingConfig(player.id);

  function toggleKnightWeapon(weapon: 'axe' | 'sword' | 'club') {
    updateConfig((current) => {
      const has = current.knightWeapons.includes(weapon);
      return {
        ...current,
        knightWeapons: has ? current.knightWeapons.filter((w) => w !== weapon) : [...current.knightWeapons, weapon],
      };
    });
  }

  function toggleSpecialDummy() {
    updateConfig((current) => ({ ...current, specialDummy: !current.specialDummy }));
  }

  function setLoyaltyBonus(loyaltyBonusPercent: number) {
    updateConfig((current) => ({ ...current, loyaltyBonusPercent }));
  }

  function setTargetMode(targetMode: 'level' | 'wands') {
    updateConfig((current) => ({ ...current, targetMode }));
  }

  function setSkillEntry(skill: TrainableSkill, entry: SkillEntryInput) {
    updateConfig((current) => ({ ...current, skills: { ...current.skills, [skill]: entry } }));
  }

  const skills = vocation ? activeSkills(vocation, config.knightWeapons) : [];

  // O objetivo grava-se com a leitura (27/12/2026): num aparelho onde ainda não
  // foi escrito, aparece o da última. Um campo apagado de propósito ('') fica vazio.
  const entries: SkillTrainingConfig['skills'] = { ...config.skills };
  for (const skill of skills) {
    const entry = config.skills[skill] ?? EMPTY_ENTRY;
    const saved = savedTarget(history.readings, skill);
    entries[skill] = entry.target !== undefined || saved == null ? entry : { ...entry, target: String(saved) };
  }

  // Depois de gravado, o objetivo deixa de estar no rascunho deste aparelho:
  // passa a seguir o da última leitura, venha ela de onde vier.
  const { readings, loading: loadingReadings } = history;
  useEffect(() => {
    if (loadingReadings) return;
    updateConfig((current) => {
      let changed = false;
      const next = { ...current.skills };
      for (const [skill, entry] of Object.entries(current.skills) as [TrainableSkill, SkillEntryInput][]) {
        const clean = dropSavedTarget(entry, savedTarget(readings, skill));
        if (clean !== entry) {
          next[skill] = clean;
          changed = true;
        }
      }
      return changed ? { ...current, skills: next } : current;
    });
  }, [readings, loadingReadings, updateConfig]);

  // Cheapest skill to gain its next REAL (base) level — the quick win the user
  // should train first. Only skills with valid input count; needs ≥2 to compare.
  const cheapestBase = vocation
    ? skills
        .map((skill) => {
          const entry = config.skills[skill] ?? EMPTY_ENTRY;
          const level = parseNonNegativeInteger(entry.level, 'o nível');
          const percent = parsePercentMissing(entry.percent);
          if (!level.ok || !percent.ok || level.value < minSkillLevel(skill)) return null;
          const result = calculateSkillTraining(
            skill,
            vocation,
            level.value,
            100 - percent.value,
            config.specialDummy,
            config.loyaltyBonusPercent
          );
          return { skill, wands: Math.ceil(result.chargesNormalBase / LASTING_EXERCISE_CHARGES) };
        })
        .filter((row): row is { skill: TrainableSkill; wands: number } => row !== null)
        .sort((a, b) => a.wands - b.wands)
    : [];

  return (
    <div>
      <div className="hunt-form__field" style={{ marginBottom: 14 }}>
        <label>Vocação</label>
        {loading && <p className="vazio">A detetar a vocação do {player.name}…</p>}

        {!loading && vocation && (
          <p className="skill-training-vocation">
            <span style={{ color: accentColor, fontWeight: 'bold' }}>{VOCATION_LABELS[vocation]}</span>
            <button
              type="button"
              className="btn sm skill-training-vocation__refresh"
              onClick={() => detect()}
              title="Voltar a detetar"
            >
              <Icon name="atualizar" size={14} />
              <span>Detetar</span>
            </button>
          </p>
        )}

        {!loading && !vocation && (
          <>
            <p className="field-error">
              Não foi possível detetar a vocação do {player.name} automaticamente. Escolhe manualmente:
            </p>
            <div className="seg">
              {VOCATIONS.map((v) => (
                <button key={v} type="button" onClick={() => setManualVocation(v)}>
                  {VOCATION_LABELS[v]}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {vocation === 'knight' && (
        <div className="hunt-form__field" style={{ marginBottom: 14 }}>
          <label>Arma(s) a treinar</label>
          <div className="seg">
            {KNIGHT_WEAPONS.map((weapon) => (
              <button
                key={weapon}
                type="button"
                aria-pressed={config.knightWeapons.includes(weapon)}
                className={config.knightWeapons.includes(weapon) ? 'on' : undefined}
                onClick={() => toggleKnightWeapon(weapon)}
              >
                {weapon === 'axe' ? 'Axe' : weapon === 'sword' ? 'Sword' : 'Club'}
              </button>
            ))}
          </div>
        </div>
      )}

      {vocation && (
        <>
          <label className="skill-training-dummy-toggle">
            <input type="checkbox" checked={config.specialDummy} onChange={toggleSpecialDummy} />
            Dummy especial (Monk/Demon/Ferumbras Exercise Dummy, +10% eficiência)
          </label>

          {/* Onze botões numa fila que dava três linhas. Um seletor curto diz a
              mesma coisa numa linha — é o que a identidade comum pede em vez
              de filas de botões. */}
          <div className="hunt-form__field" style={{ marginBottom: 14, maxWidth: 260 }}>
            <label htmlFor={`loyalty-${player.id}`}>Loyalty da conta</label>
            <select
              id={`loyalty-${player.id}`}
              className="selc"
              value={config.loyaltyBonusPercent}
              onChange={(event) => setLoyaltyBonus(Number(event.target.value))}
            >
              {LOYALTY_BONUS_OPTIONS.map((bonus) => (
                <option key={bonus} value={bonus}>
                  {bonus}%
                </option>
              ))}
            </select>
          </div>
        </>
      )}

      {vocation && (
        <div className="hunt-form__field" style={{ marginBottom: 14 }}>
          <label>Objetivo</label>
          <div className="seg">
            <button
              type="button"
              aria-pressed={config.targetMode === 'level'}
              className={config.targetMode === 'level' ? 'on' : undefined}
              onClick={() => setTargetMode('level')}
            >
              Nível que quero
            </button>
            <button
              type="button"
              aria-pressed={config.targetMode === 'wands'}
              className={config.targetMode === 'wands' ? 'on' : undefined}
              onClick={() => setTargetMode('wands')}
            >
              Varinhas que gasto
            </button>
          </div>
        </div>
      )}

      {vocation === 'knight' && skills.length === 0 && (
        <p className="vazio">Seleciona pelo menos uma arma para o Knight treinar.</p>
      )}

      {vocation && skills.length > 0 && (
        <div className="saved-hunts-list">
          {skills.map((skill) => (
            <SkillTrainingRow
              key={skill}
              skill={skill}
              vocation={vocation}
              entry={entries[skill] ?? EMPTY_ENTRY}
              specialDummy={config.specialDummy}
              loyaltyBonusPercent={config.loyaltyBonusPercent}
              targetMode={config.targetMode}
              readings={history.readings}
              events={history.events}
              onChange={(entry) => setSkillEntry(skill, dropSavedTarget(entry, savedTarget(history.readings, skill)))}
              accentColor={accentColor}
            />
          ))}
        </div>
      )}

      <ChargesTimeLeft accentColor={accentColor} />

      {vocation && skills.length > 0 && <SaveReadingBar config={{ ...config, skills: entries }} skills={skills} history={history} />}

      {cheapestBase.length >= 2 && (
        <p className="skill-training-cheapest">
          <Icon name="dica" size={16} />
          Mais barato de subir primeiro (o nível base, sem Loyalty):{' '}
          <strong style={{ color: accentColor }}>{SKILL_LABELS[cheapestBase[0].skill]}</strong> —{' '}
          {cheapestBase[0].wands} Lasting Exercise ({cheapestBase
            .slice(1)
            .map((row) => `${SKILL_LABELS[row.skill]}: ${row.wands}`)
            .join(', ')}
          ).
        </p>
      )}
    </div>
  );
}
