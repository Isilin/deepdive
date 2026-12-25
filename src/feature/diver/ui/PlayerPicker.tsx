import { Combobox } from '@base-ui/react/combobox';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { playersQuery, type Player } from '../services/diver.api';
import styles from './PlayerPicker.module.css';

import { Field, TextInput } from '@/ui';
import { matchesSearch } from '@/utils/text';

interface PlayerPickerProps {
  label: string;
  hint?: string;
  /** Players who cannot be picked: already there. */
  excluded?: ReadonlyArray<string>;
  onPick: (player: Player) => void;
  disabled?: boolean;
}

const describe = ({ name, persona }: Player) =>
  persona ? `${name} (${persona})` : name;

/** Finds a player by name or persona; picking one acts at once. */
export const PlayerPicker = ({
  label,
  hint,
  excluded = [],
  onPick,
  disabled,
}: PlayerPickerProps) => {
  const query = useQuery(playersQuery);
  const [search, setSearch] = useState('');
  const players = (query.data ?? []).filter(
    ({ dreadcastId }) => !excluded.includes(dreadcastId),
  );

  return (
    <Combobox.Root<Player>
      items={players}
      value={null}
      onValueChange={(player) => {
        if (player) {
          onPick(player);
          setSearch('');
        }
      }}
      inputValue={search}
      onInputValueChange={setSearch}
      itemToStringLabel={describe}
      isItemEqualToValue={(a, b) => a.dreadcastId === b.dreadcastId}
      filter={(player, typed) =>
        matchesSearch(typed, [player.name, player.persona ?? ''])
      }
      disabled={disabled}
    >
      <Field
        label={label}
        hint={hint}
        error={query.isError ? query.error.message : undefined}
      >
        {(control) => (
          <Combobox.Input
            {...control}
            render={<TextInput />}
            placeholder={query.isPending ? 'Lecture…' : 'Nom ou persona'}
          />
        )}
      </Field>
      <Combobox.Portal>
        <Combobox.Positioner
          className={styles.positioner}
          sideOffset={4}
          collisionPadding={8}
        >
          <Combobox.Popup className={styles.popup}>
            <Combobox.Empty className={styles.empty}>
              Aucun joueur à ce nom. Il doit s’être connecté une première fois.
            </Combobox.Empty>
            <Combobox.List className={styles.list}>
              {(player: Player) => (
                <Combobox.Item
                  key={player.dreadcastId}
                  value={player}
                  className={styles.item}
                >
                  <span>{player.name}</span>
                  <span className={styles.persona}>{player.persona}</span>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
};
