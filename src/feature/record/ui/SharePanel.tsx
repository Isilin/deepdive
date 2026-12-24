import { useRouter } from '@tanstack/react-router';
import { useRef, useState } from 'react';

import styles from './SharePanel.module.css';

import { useDiveStep, type DiveDetail } from '@/feature/dive';
import { Button, ConfirmDialog, Field, Panel, TextInput } from '@/ui';
import Routes from '@/utils/routes';

/** The read-only link of a closed dive, for those who run it. */
export const SharePanel = ({ dive }: { dive: DiveDetail }) => {
  const step = useDiveStep(dive.id);
  return (
    <Panel title="Partage">
      <div className={styles.share}>
        <p>
          {dive.shareToken
            ? 'Quiconque a ce lien lit la plongée, même sans compte.'
            : 'Seule l’équipe lit cette plongée. Un lien l’ouvre en lecture seule, même sans compte.'}
        </p>
        <p>
          On y voit le bilan, le compte rendu et le journal, avec les noms des
          plongeurs et de leurs programmes. Le briefing reste à l’équipe.
        </p>
        {dive.shareToken ? (
          <ShareLink dive={dive} token={dive.shareToken} />
        ) : (
          <>
            <Button
              disabled={step.isPending}
              onClick={() => step.mutate({ step: 'share' })}
            >
              {step.isPending ? 'Création…' : 'Créer un lien'}
            </Button>
            {step.error ? (
              <p className={styles.error} role="alert">
                {step.error.message}
              </p>
            ) : null}
          </>
        )}
      </div>
    </Panel>
  );
};

const ShareLink = ({ dive, token }: { dive: DiveDetail; token: string }) => {
  const router = useRouter();
  const step = useDiveStep(dive.id);
  const field = useRef<HTMLInputElement>(null);
  const [said, setSaid] = useState('');
  const [isCutting, setIsCutting] = useState(false);
  const { href } = router.buildLocation({
    to: Routes.shared,
    params: { token },
  });
  const url = new URL(href, window.location.origin).href;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setSaid('Lien copié.');
    } catch {
      // The browser refuses: the link is ready to be copied by hand.
      field.current?.select();
      setSaid('Copie refusée par le navigateur : le lien est sélectionné.');
    }
  };

  return (
    <>
      <Field label="Lien de lecture">
        {(control) => (
          <TextInput
            {...control}
            ref={field}
            readOnly
            value={url}
            onFocus={(event) => event.target.select()}
          />
        )}
      </Field>
      <div className={styles.actions}>
        <Button onClick={() => void copy()}>Copier le lien</Button>
        <Button
          onClick={() => {
            step.reset();
            setIsCutting(true);
          }}
        >
          Couper le lien
        </Button>
      </div>
      <output className={styles.said}>{said}</output>
      <ConfirmDialog
        open={isCutting}
        onOpenChange={setIsCutting}
        title="Couper le lien ?"
        confirmLabel="Couper le lien"
        pendingLabel="Coupure…"
        isPending={step.isPending}
        error={step.error?.message}
        onConfirm={() => step.mutate({ step: 'unshare' })}
      >
        <p>
          Il ne s’ouvrira plus pour ceux qui l’ont reçu. Un nouveau lien aura
          une autre adresse.
        </p>
      </ConfirmDialog>
    </>
  );
};
