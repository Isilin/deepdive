import { Menu } from '@base-ui/react/menu';
import { useEffect, useId, useRef } from 'react';

import { formatRoles, shownName } from '../model/live.format';
import { KEYED } from '../model/live.keys';
import { isDown } from '../model/live.view';
import { useLiveAction } from '../services/live.api';
import styles from './DiverPanel.module.css';
import { LoadoutDialog } from './LoadoutDialog';
import { MemberAvatar } from './MemberAvatar';
import { PvBadge, PvControl } from './Pv';
import { useLiveKeys } from './useLiveKeys';
import { useSlots } from './useSlots';

import { formatClass } from '@/feature/program';
import {
  ErrorText,
  Gauge,
  InfoIcon,
  menuItemClass,
  MenuPopup,
  SheetLink,
  Switch,
  Tag,
  textLinkClass,
  Unseen,
} from '@/ui';
import { withDe } from '@/utils/text';
import {
  cpuChoices,
  cpuUsed,
  PV_MAX,
  storageUsed,
} from '@server/feature/dive/dive.rules';
import type { LiveMember, LiveProgram } from '@server/feature/live/live.schema';

interface DiverPanelProps {
  diveId: string;
  member: LiveMember;
  isOwn: boolean;
  /** The caller acts for this diver: themself, or the operator. */
  canAct: boolean;
  canSwap: boolean;
  /** The connection is lost: nothing would arrive. */
  isLost: boolean;
  /** One's own panel, read at a glance beside the game. */
  large?: boolean;
  /** The commands of the wounds are at the bottom of the screen instead. */
  hasPvBelow?: boolean;
  /** The keys act on this panel. */
  hasKeys?: boolean;
}

/** A diver in the Matrix: wounds, storage and CPU, programs. */
export const DiverPanel = ({
  diveId,
  member,
  isOwn,
  canAct,
  canSwap,
  isLost,
  large = false,
  hasPvBelow = false,
  hasKeys = false,
}: DiverPanelProps) => {
  const { act, error } = useLiveAction(diveId);
  const { dreadcastId, programs } = member;
  const name = shownName(member);
  const slots = useSlots(
    `${diveId}.${dreadcastId}`,
    programs.filter(({ location }) => location === 'embarque'),
  );
  const loaded = slots.filter((program) => program !== null);
  const stored = programs.filter(({ location }) => location === 'stocke');
  const activate = (program: LiveProgram, cpu: number | null) =>
    act({ action: 'activation', dreadcastId, programId: program.id, cpu });

  // The button of a swap leaves with its line: the keyboard goes on from the
  // program that came in.
  const programsList = useRef<HTMLUListElement>(null);
  const entered = useRef<string | null>(null);
  useEffect(() => {
    if (!entered.current) {
      return;
    }
    const line = programsList.current?.querySelector(
      `[data-program="${entered.current}"]`,
    );
    if (!line) {
      return;
    }
    entered.current = null;
    // Once the menu has closed, and given up on its own button.
    const timer = window.setTimeout(() => {
      if (document.activeElement === document.body) {
        line.querySelector('input')?.focus({ preventScroll: true });
      }
    }, 50);
    return () => window.clearTimeout(timer);
  });

  useLiveKeys(hasKeys && canAct && !isLost, (key) => {
    if ('panel' in key) {
      return false;
    }
    if ('pv' in key) {
      const pv = member.pv + key.pv;
      if (pv >= 0 && pv <= PV_MAX) {
        act({ action: 'pv', dreadcastId, pv });
      }
      return true;
    }
    const program = slots[key.program];
    if (program) {
      activate(program, program.activeCpu === null ? firstCpu(program) : null);
    }
    return true;
  });

  return (
    <section
      id={panelId(dreadcastId)}
      // The bar of a phone leads here.
      tabIndex={-1}
      data-diver={canAct ? dreadcastId : undefined}
      className={styles.panel}
      data-size={large ? 'large' : undefined}
      data-down={isDown(member) || undefined}
      aria-label={name}
    >
      <div className={styles.header}>
        <div className={styles.diver}>
          <MemberAvatar member={member} size="md" />
          <div className={styles.identity}>
            <h2>
              {name}
              {member.persona ? (
                <span className={styles.player}> {member.name}</span>
              ) : null}
              {isOwn ? <span className={styles.player}> (vous)</span> : null}
            </h2>
            <p>{formatRoles(member)}</p>
          </div>
        </div>
        {canAct && !hasPvBelow ? (
          <PvControl
            member={member}
            disabled={isLost}
            hasKeys={hasKeys}
            onAct={act}
          />
        ) : (
          <PvBadge pv={member.pv} />
        )}
      </div>
      <div className={styles.gauges}>
        <Gauge
          label="CPU"
          used={cpuUsed(programs)}
          max={member.cpu}
          showLeft={large}
        />
        <Gauge
          label="Stockage"
          used={storageUsed(programs)}
          max={member.storage}
        />
      </div>
      <ErrorText className={styles.error}>{error}</ErrorText>
      {loaded.length > 0 ? (
        <ul
          className={styles.programs}
          aria-label="Embarqués"
          ref={programsList}
        >
          {loaded.map((program) => (
            <li
              key={program.id}
              data-program={program.id}
              data-active={program.activeCpu !== null}
            >
              {canAct ? (
                <ProgramSwitch
                  program={program}
                  disabled={isLost}
                  shortcut={
                    hasKeys && slots.indexOf(program) < KEYED
                      ? String(slots.indexOf(program) + 1)
                      : undefined
                  }
                  onChange={(cpu) => activate(program, cpu)}
                />
              ) : (
                <>
                  <ProgramState program={program} />
                  <ProgramSheetLink program={program} />
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>Implant vide.</p>
      )}
      {stored.length > 0 || canAct ? (
        <div className={styles.stored}>
          <div className={styles.storedHead}>
            <h3>{stored.length > 0 ? 'Stockés' : 'Aucun stocké'}</h3>
            {canAct ? (
              <LoadoutDialog
                diveId={diveId}
                member={member}
                isOwn={isOwn}
                isOperator={canSwap}
                isLost={isLost}
              />
            ) : null}
          </div>
          {stored.length > 0 ? (
            <ul>
              {stored.map((program) => (
                <li key={program.id}>
                  <ProgramName program={program} />
                  <ProgramSheetLink program={program} />
                  {canSwap ? (
                    <SwapMenu
                      entering={program}
                      loaded={loaded}
                      memberName={name}
                      disabled={isLost}
                      onSwap={(leaving) => {
                        entered.current = program.id;
                        act({
                          action: 'swap',
                          dreadcastId,
                          entering: program.id,
                          leaving,
                        });
                      }}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
};

const panelId = (dreadcastId: string) => `plongeur-${dreadcastId}`;

/** Just under the bar that stays above it; false: it is not on the page. */
export const goToPanel = (dreadcastId: string): boolean => {
  const panel = document.getElementById(panelId(dreadcastId));
  panel?.scrollIntoView();
  panel?.focus({ preventScroll: true });
  return panel !== null;
};

/** The CPU it takes, when its class does not say it. */
const cpuNote = ({
  activeCpu,
  variableCpu,
  classMin,
  class: cost,
}: LiveProgram) => {
  if (variableCpu) {
    return activeCpu === null ? null : `${activeCpu} CPU`;
  }
  return classMin === null ? null : `${cost} CPU`;
};

const ProgramName = ({
  program,
  note = cpuNote(program),
}: {
  program: LiveProgram;
  note?: string | null;
}) => (
  <span className={styles.program}>
    <span className={styles.title}>
      <span className={styles.name}>{program.name}</span>
      {program.validated ? null : <Tag tone="warning">Non validé</Tag>}
    </span>
    <span className={styles.kind}>
      <span className={styles.type}>{program.type}, classe </span>
      {formatClass(program)}
      {note === null ? '' : `, ${note}`}
    </span>
  </span>
);

/** Beside the name, which is already what turns the program on. */
const ProgramSheetLink = ({ program }: { program: LiveProgram }) =>
  program.readable ? (
    <SheetLink
      program={program.id}
      className={styles.sheet}
      aria-label={`Fiche ${withDe(program.name)}`}
    >
      <InfoIcon width={18} height={18} />
    </SheetLink>
  ) : null;

/** What the others see: a state, not something to press. */
const ProgramState = ({ program }: { program: LiveProgram }) => (
  <span className={styles.row}>
    <span className={styles.mark} aria-hidden="true" />
    <Unseen>{program.activeCpu === null ? 'Éteint :' : 'Actif :'}</Unseen>
    <ProgramName program={program} />
  </span>
);

/** What turning it on takes, unless another CPU is chosen. */
const firstCpu = (program: LiveProgram): number =>
  cpuChoices(program)[0] ?? program.class;

interface ProgramSwitchProps {
  program: LiveProgram;
  disabled: boolean;
  /** The key that does the same. */
  shortcut?: string;
  onChange: (cpu: number | null) => void;
}

const ProgramSwitch = ({
  program,
  disabled,
  shortcut,
  onChange,
}: ProgramSwitchProps) => {
  const choices = cpuChoices(program);
  const id = useId();
  return (
    <>
      {shortcut ? (
        <kbd className={styles.key} aria-hidden="true">
          {shortcut}
        </kbd>
      ) : null}
      <label className={styles.row} htmlFor={id}>
        <Switch
          id={id}
          aria-keyshortcuts={shortcut}
          checked={program.activeCpu !== null}
          disabled={disabled}
          onChange={({ target }) =>
            onChange(target.checked ? firstCpu(program) : null)
          }
        />
        {/* The buttons beside it already say a chosen CPU. */}
        <ProgramName
          program={program}
          note={program.variableCpu ? null : undefined}
        />
      </label>
      <ProgramSheetLink program={program} />
      {program.variableCpu ? (
        <fieldset
          className={styles.choices}
          aria-label={`CPU de ${program.name}`}
        >
          {choices.map((cpu) => (
            <button
              key={cpu}
              type="button"
              aria-label={`Activer ${program.name} avec ${cpu} CPU`}
              aria-pressed={program.activeCpu === cpu}
              disabled={disabled}
              onClick={() => onChange(cpu)}
            >
              {cpu}
            </button>
          ))}
        </fieldset>
      ) : null}
    </>
  );
};

interface SwapMenuProps {
  entering: LiveProgram;
  loaded: ReadonlyArray<LiveProgram>;
  memberName: string;
  disabled: boolean;
  onSwap: (leaving: string | null) => void;
}

/** The operator puts a stored program in the implant. */
const SwapMenu = ({
  entering,
  loaded,
  memberName,
  disabled,
  onSwap,
}: SwapMenuProps) => (
  <Menu.Root>
    <Menu.Trigger
      className={textLinkClass}
      disabled={disabled}
      aria-label={`Échanger ${entering.name} pour ${memberName}`}
    >
      Échanger
    </Menu.Trigger>
    <MenuPopup>
      <Menu.Group>
        <Menu.GroupLabel className={styles.menuLabel}>
          Embarquer {entering.name}
        </Menu.GroupLabel>
        {loaded.map((program) => (
          <Menu.Item
            key={program.id}
            className={menuItemClass}
            onClick={() => onSwap(program.id)}
          >
            À la place {withDe(program.name)}
            {program.activeCpu === null ? '' : ' (actif, sera coupé)'}
          </Menu.Item>
        ))}
        <Menu.Item className={menuItemClass} onClick={() => onSwap(null)}>
          Sans rien retirer
        </Menu.Item>
      </Menu.Group>
    </MenuPopup>
  </Menu.Root>
);
