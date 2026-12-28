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
          'Les points qui décident de votre stockage et de votre CPU. Les UBA naturels viennent de la race et des implants ; l’équipement en ajoute.',
      },
      {
        word: 'Stockage',
        meaning:
          'Les classes de programmes que votre implant peut porter. Il compte tous vos UBA : rien sous 150, 10 classes à partir de 501.',
      },
      {
        word: 'CPU',
        meaning:
          'Les classes de programmes actifs en même temps. Il ne compte que les UBA naturels : rien sous 150, 4 classes à partir de 259.',
      },
      {
        word: 'Profil',
        meaning:
          'Un poste, un bonus d’équipement et des programmes, gardés ensemble. Le favori se charge quand vous entrez dans une plongée.',
      },
      {
        word: 'Persona',
        meaning:
          'Votre nom dans la Matrice. C’est un secret : dans l’équipe, seul l’opérateur le voit, du lancement à la clôture.',
      },
    ],
  },
  {
    title: 'Les programmes',
    words: [
      {
        word: 'Classe',
        meaning:
          'Ce qu’un programme prend de stockage, et de CPU quand il est actif. Une plage comme I-III n’est qu’indicative : son coût est écrit à côté.',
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
          'Son auteur n’a pas déclaré qu’il est validé par le compilateur. L’app le signale, elle ne l’interdit pas.',
      },
    ],
  },
  {
    title: 'La plongée',
    words: [
      {
        word: 'PV',
        meaning:
          'Trois au départ. À 0, l’app le montre à toute l’équipe, mais ne coupe rien.',
      },
      {
        word: 'Opérateur',
        meaning:
          'Il reste hors de la Matrice et peut agir pour tous. Il n’a ni PV ni programmes.',
      },
      {
        word: 'Chef de plongée',
        meaning:
          'Un plongeur qui, en plus de son poste, organise la plongée avec son créateur et l’opérateur.',
      },
      {
        word: 'Observateur',
        meaning: 'Il suit la plongée sans rien y changer.',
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
