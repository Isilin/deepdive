import styles from './GlossarySheet.module.css';

import { Sheet } from '@/ui';

/** The words of the app, as the game and the rules of the team mean them. */
const GROUPS: ReadonlyArray<{
  title: string;
  words: ReadonlyArray<{ word: string; meaning: string }>;
}> = [
  {
    title: 'Votre fiche',
    words: [
      {
        word: 'UBA',
        meaning:
          'Unités de Base Académique. Une mesure des capacités naturelles de votre clone dans différents domaines.',
      },
      {
        word: 'Stockage',
        meaning:
          'La place disponible pour embarquer des programmes en plongée. Il dépend des UBA informatiques, en incluant les modifications d’équipement. On compte par «\u00A0classes\u00A0» de programme\u00A0: 3 dès 150 UBA, 4 à 201, puis une de plus tous les 50 UBA, jusqu’à 10 à 501.',
      },
      {
        word: 'CPU',
        meaning:
          'La puissance de calcul brut de votre clone en plongée. Elle dépend directement de vos UBA naturels\u00A0: 1 dès 150 UBA, 2 à 180, 3 à 225, 4 à 259.',
      },
      {
        word: 'Profil',
        meaning:
          'Une configuration complète pour la plongée\u00A0: un poste dans l’équipe, une sélection de programmes et les bonus d’un set d’équipements.',
      },
      {
        word: 'Persona',
        meaning:
          'Votre identité dans la Matrice. Elle protège votre identité réelle. Gardez secret le lien entre les deux.',
      },
    ],
  },
  {
    title: 'Les programmes',
    words: [
      {
        word: 'Implant',
        meaning:
          'Il contient les programmes embarqués. Sa place est votre stockage.',
      },
      {
        word: 'Compilateur',
        meaning:
          'Il valide les programmes. Un programme qui n’y est pas passé reste expérimental.',
      },
      {
        word: 'Classe',
        meaning:
          'Une catégorie de puissance. Un même programme aura des performances différentes d’une classe à une autre.',
      },
      {
        word: 'CPU variable',
        meaning:
          'Le CPU se choisit à l’activation. Le stockage, lui, ne change pas.',
      },
      {
        word: 'Embarqué',
        meaning:
          'Chargé dans l’implant : il compte dans le stockage et peut être activé.',
      },
      {
        word: 'Stocké',
        meaning:
          'Hors de l’implant : il ne compte pas. En plongée, seul l’opérateur l’échange avec un embarqué.',
      },
      {
        word: 'Non validé',
        meaning:
          'Programme expérimental qui n’a pas passé le Compilateur. Son utilisation peut donner des résultats inattendus.',
      },
    ],
  },
  {
    title: 'La plongée',
    words: [
      {
        word: 'PV',
        meaning:
          'État de santé du plongeur, de 3 à 0. À 0 PV, l’app le signale à toute l’équipe, mais ne coupe rien.',
      },
      {
        word: 'Opérateur',
        meaning:
          'Il reste hors de la Matrice pour veiller sur les plongeurs, les monitorer et les assister.',
      },
      {
        word: 'Chef de plongée',
        meaning:
          'Un plongeur qui prend les décisions et donne les consignes durant la plongée.',
      },
      {
        word: 'Observateur',
        meaning: 'Il ne participe pas activement à la plongée.',
      },
    ],
  },
];

/** What the words mean, in the side panel. */
export const GlossarySheet = () => (
  <Sheet title="Lexique" subtitle="Les mots de la plongée, en bref.">
    <div className={styles.groups}>
      {GROUPS.map(({ title, words }) => (
        <section key={title}>
          <h3>{title}</h3>
          <dl>
            {words.map(({ word, meaning }) => (
              <div key={word}>
                <dt>{word}</dt>
                <dd>{meaning}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  </Sheet>
);
