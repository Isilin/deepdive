import { useRouter } from '@tanstack/react-router';
import { useRef, useState } from 'react';

import { useDiveStep, type DiveDetail } from '../services/dive.api';
import styles from './ShareLink.module.css';

import { Button, ConfirmDialog, ErrorText, Field, Note, TextInput } from '@/ui';
import Routes from '@/utils/routes';

/** The read-only link of a dive, for those who run it. Off at first. */
export const ShareLink = ({ dive }: { dive: DiveDetail }) => {
  const step = useDiveStep(dive.id);
  return (
    <div className={styles.share}>
      <h3>Lien de partage</h3>
      <Note>
        {dive.shareToken
          ? 'Quiconque a ce lien regarde la plongée, même sans compte : le direct, puis le compte rendu.'
          : 'Aucun lien pour l’instant. Il montrerait le direct, puis le compte rendu, même sans compte.'}
      </Note>
      <Note>
        On y voit les vrais noms, les programmes et le journal. Ni les personas
        ni le briefing.
      </Note>
      {dive.shareToken ? (
        <Link dive={dive} token={dive.shareToken} />
      ) : (
        <>
          <Button
            isPending={step.isPending}
            onClick={() => step.mutate({ step: 'share' })}
          >
            {step.isPending ? 'Création…' : 'Créer un lien'}
          </Button>
          <ErrorText>{step.error?.message}</ErrorText>
        </>
      )}
    </div>
  );
};

const COPIED = 'Lien copié.';

const Link = ({ dive, token }: { dive: DiveDetail; token: string }) => {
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
    setSaid('');
    try {
      await navigator.clipboard.writeText(url);
      setSaid(COPIED);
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
        <Button isDone={said === COPIED} onClick={() => void copy()}>
          Copier le lien
        </Button>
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
        isDestructive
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
