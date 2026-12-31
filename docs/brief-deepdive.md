# DC DeepDive : brief et plan de réalisation

Le produit est décrit dans `../PRODUCT.md`. Ce document fixe la direction de l'interface, le modèle de
données et l'ordre des travaux. État : validé le 2026-12-24.

## Direction visuelle

- **Choix (2026-12-24)** : le standard, une console sombre à panneaux. Esquisse de référence :
  `ecran-direct.html` (écran du direct, vu par l'opérateur, plongée fictive).
- **Univers** : la voix et un accent propre. L'interface reste standard ; les textes (états vides,
  journal, messages) parlent comme un outil de netrunner, sans gêner la compréhension.
- **Accent** : violet `#a98bff`, distinct du cyan de DC Simulator et de l'or de KNX, et des couleurs
  d'état. Il marque l'action principale, l'élément actif et les jauges.
- **États** : rouge pour les PV perdus et les dépassements, ambre pour un PV entamé, vert pour intact.
  Toujours doublés d'un chiffre ou d'un mot.
- **Niveau de finition attendu** : KNX, Oniria et DC Simulator.

## Écrans

| Écran                | Contenu                                                                                |
| -------------------- | -------------------------------------------------------------------------------------- |
| Plongées             | À venir, en cours, terminées ; créer une plongée                                       |
| Plongée, préparation | Date, briefing, équipe et postes, chargement de chacun avec stockage calculé en direct |
| Plongée, direct      | Timer, PV, CPU, programmes, échanges, journal                                          |
| Plongée, terminée    | Compte rendu, journal relisible, lien de partage                                       |
| Équipes              | Groupes menés par leur créateur, dont chaque membre a accepté d'être                   |
| Programmes           | Catalogue libre et catalogue perso, filtres par type, classe, portée et auteur         |
| Fiche de programme   | Tous les champs, versions, diffusion (perso, donné à, libre)                           |
| Plongeurs            | Recherche par nom ; fiche publique, sauf la persona ; édition de la sienne             |

**Le direct selon le poste.** L'opérateur et le chef voient l'équipe entière, comme dans l'esquisse. Un
plongeur voit d'abord son propre panneau en grand (programmes, CPU restant, PV), puis l'équipe en
résumé. Une bascule donne accès à l'autre vue.

**Mobile.** Le menu passe en bas, les panneaux s'empilent, le timer et l'état de l'équipe restent
visibles en haut.

**États à couvrir.** Aucun plongeur, chargement vide, dépassement de stockage, dépassement de CPU,
0 PV, connexion perdue pendant le direct, lecture seule, équipe de plus de quatre plongeurs.

## Modèle de données

| Table                               | Rôle                                                                                          |
| ----------------------------------- | --------------------------------------------------------------------------------------------- |
| `player`                            | Compte dc-auth (id de personnage, nom, rôle)                                                  |
| `diver`                             | Fiche : persona, avatar, UBA naturels                                                         |
| `diver_profile`                     | Profil : nom, poste, bonus d'équipement, favori ou non                                        |
| `diver_profile_program`             | Programme embarqué ou stocké par un profil                                                    |
| `diver_change`                      | Trace : qui a modifié une fiche, et quand                                                     |
| `program`                           | Fiche de programme, diffusion perso ou libre, CPU variable ou non                             |
| `program_version`                   | Historique des versions                                                                       |
| `program_author`                    | Auteurs : un compte, ou un simple nom pour les programmes importés                            |
| `program_grant`                     | Plongeurs à qui un programme perso est donné                                                  |
| `crew_preset`, `crew_preset_member` | Équipes : membres, postes et réponse de chacun                                                |
| `dive_invitation`                   | Joueur invité à une plongée, poste prévu, refus éventuel                                      |
| `dive_observer`                     | Joueur qui regarde une plongée sans en être                                                   |
| `trusted_player`                    | Liste de confiance de chaque joueur                                                           |
| `dive`                              | Plongée : date, briefing, statut, début, fin, issue, compte rendu, jeton de partage, révision |
| `dive_member`                       | Participant : postes, PV, stockage et CPU figés au démarrage                                  |
| `dive_program`                      | Programme embarqué ou stocké, actif ou non, CPU engagé                                        |
| `dive_event`                        | Journal horodaté                                                                              |

Un administrateur corrige les programmes du catalogue libre et rattache leurs auteurs ; seul un auteur
retire un programme du catalogue. L'import garde les textes
du tableur tels quels ; NEON EDGE (V2, classe III) et Neon Edge (classe II), comme SQRL et SQRL 2.0, y sont des
lignes distinctes et le restent.

Au démarrage, le nom, la classe et la version des programmes sont figés dans la plongée : modifier une
fiche ensuite ne change ni la plongée en cours, ni les anciennes.

## Temps réel

Proposition : l'écran demande les changements au serveur toutes les secondes, avec le numéro de la
dernière révision reçue ; sans changement, la réponse est vide. Une action s'affiche aussitôt chez son
auteur, et chez les autres en une à deux secondes.

- Même code sur Vercel et dans le conteneur, sans service supplémentaire.
- Un flux poussé par le serveur (SSE) serait plus immédiat, mais une fonction Vercel coupe les
  connexions longues. L'ajouter plus tard ne changerait pas les écrans.
- Les actions sont des ordres précis (« activer ce programme », « retirer 1 PV »), jamais l'envoi de
  tout l'état : deux personnes peuvent agir en même temps sans s'écraser.

## Plan

Chaque étape se termine par une version utilisable en preview, avec ses tests.

1. **Socle** (fait et en preview depuis le 2026-12-24). Projet sur la stack de DC Simulator, base et migrations, connexion dc-auth, comptes de
   test, coque de l'interface (menu, mobile, états d'erreur), CI et preview Vercel.
2. **Plongeurs et programmes** (fait le 2026-12-24). Fiche de plongeur avec stockage et CPU calculés, catalogue, fiche de
   programme, versions, diffusion, import des 59 programmes, rattachement par un administrateur.
3. **Préparation** (fait le 2026-12-24). Plongées, équipe et postes, chargement embarqué et stocké, équipes types.
4. **Direct** (fait le 2026-12-24). Timer, activations, PV, échanges, journal, vues par poste, perte de connexion.
5. **Après la plongée** (fait le 2026-12-24). Clôture, compte rendu, journal relisible, partage par lien.
6. **Production** (en ligne depuis le 2026-12-25). Base sur `forge-pg`, Coolify, `deepdive.isilinbn.fr`, client dc-auth de prod.

### Ce qui demandera l'accord ou l'intervention d'Isilin

- **Étape 1** : dépôt GitHub `Isilin/deepdive`, projet Vercel et base Neon, client `deepdive-dev`
  créé avec la CLI de dc-auth sur forge. L'app tourne en local sans eux.
- **Étape 2** : rien. Les 59 programmes importés sont dans le catalogue libre de production
  depuis le 2026-12-25.
- **Étape 6** : base, secrets et application Coolify, DNS, client `deepdive`, PR sur dc-auth pour le
  thème.

## Règles fixées à l'étape 3

- Seul le créateur supprime une plongée. S'il quitte l'équipe, il continue de l'organiser.
- L'opérateur ne voit et ne charge que les programmes ouverts à la fois au plongeur et à lui-même : sinon, ajouter un joueur suffirait à lister ses programmes personnels. Le plongeur charge donc lui-même ses programmes personnels.
- Toute l'équipe voit le nom, le type et la classe des programmes chargés, même personnels.
- Un programme repris par son auteur reste au chargement, signalé.
- Le chargement d'un joueur qui devient opérateur est gardé de côté et revient avec un autre poste.
- Charger une équipe ajoute ses plongeurs et leur donne ses postes, sans retirer personne. Une plongée créée avec elle prend exactement cette équipe.
- Un joueur sans fiche peut plonger : son stockage est dit inconnu.
- La date et le briefing refusent d'écraser une correction faite entre-temps ; postes et chargements s'enregistrent un geste à la fois.

## Règles fixées à l'étape 4

- Le créateur, le chef et l'opérateur lancent la plongée. Le timer compte le temps écoulé, sur l'horloge du serveur.
- Au lancement, la version des programmes est figée : un programme corrigé ou supprimé ensuite ne change rien à la plongée en cours. Une fiche corrigée compte tout de suite (règles plus bas) ; après la clôture, plus rien ne bouge. Les postes et le briefing restent modifiables ; l'équipe et les chargements se corrigent depuis l'écran de plongée (règles plus bas).
- « Revenir à la préparation » (le [CLEAR] du tableur, d'abord nommé « Remettre à zéro ») ramène la plongée en préparation, avec les chargements d'avant les échanges ; timer, PV et journal sont perdus, les corrections de l'équipe et des chargements restent.
- Un chef qui n'est pas opérateur n'agit que sur son propre panneau. L'opérateur n'a ni PV ni programmes.
- Qui devient opérateur en pleine plongée voit ses programmes coupés.
- Un ordre dit l'état voulu (« 2 PV »), pas un écart : donné deux fois, par le plongeur et par l'opérateur, il ne compte qu'une fois.
- Un échange peut se faire sans rien retirer de l'implant ; le stockage dépassé est alors signalé.
- Un programme à CPU variable propose chaque CPU de la plage de son auteur ; l'interrupteur prend le plus petit.
- À 0 PV, l'app ne coupe rien : elle le montre.
- Connexion perdue : le dernier état et le timer restent affichés, les commandes sont grisées, l'écran réessaie seul.

## Corrections en plongée (ajoutées le 2026-12-25)

- Seul l'opérateur touche à l'implant : lui seul embarque un programme oublié ou en retire un embarqué. Un plongeur ajoute et retire parmi ses propres stockés.
- Un programme ajouté entre dans sa version du moment. Déjà présent à l'autre emplacement, il s'échange, il ne s'ajoute pas deux fois.
- Le créateur, le chef et l'opérateur invitent un plongeur, qui entre dès qu'il accepte avec 3 PV, sans programme et sa fiche du moment, ou en retirent un. Le journal garde ce que le plongeur retiré a fait. Charger une équipe reste réservé à la préparation.
- L'heure de début se corrige sur les dernières 24 heures, jamais dans le futur. Le journal garde les heures qu'il a notées et dit de combien de minutes le début a bougé.

## Règles fixées à l'étape 5

- Le créateur, le chef et l'opérateur clôturent la plongée. Le timer s'arrête ; équipe, postes, PV, programmes et journal sont figés. Le nom, la date, l'objectif et le briefing restent corrigeables.
- Une plongée clôturée ne se remet pas à zéro. Clôturée trop tôt, elle se rouvre : le direct reprend, le timer compte depuis le lancement comme s'il ne s'était pas arrêté, le compte rendu et le lien de partage sont gardés, l'issue est effacée (règles plus bas). Le journal garde la clôture et la réouverture.
- Le compte rendu s'écrit après la clôture, par les mêmes trois rôles ; toute l'équipe le lit. Un enregistrement est refusé si la plongée a changé entre-temps.
- Le journal se relit en entier, dans l'ordre, au temps de la plongée (« 06:00 »), pour toute l'équipe ou pour un seul plongeur.
- Le lien de partage montre d'abord le direct (règles plus bas). Une fois la plongée clôturée, il montre le nom, l'objectif, l'issue, le bilan, le compte rendu et le journal, donc les noms des plongeurs et de leurs programmes, même personnels ; jamais le briefing ni les identifiants des joueurs.
- Le lien tient lieu de clé : il est impossible à deviner, ne s'affiche qu'à ceux qui organisent, et toute l'équipe sait qu'il existe. Coupé, il ne revient pas : le suivant a une autre adresse. Les moteurs de recherche sont priés de l'ignorer.
- Dans la liste, « Terminées » réunit les plongées clôturées et « Jamais lancées » celles dont la date est passée sans lancement.

## Identités et postes (décidés le 2026-12-27)

- Un poste par plongeur. Le chef est une case à cocher en plus du poste, pour une seule personne : la cocher pour quelqu'un la retire au chef précédent. L'opérateur ne cumule rien.
- Le chef qui décoche la case, part ou devient opérateur désigne son successeur parmi les autres plongeurs. S'il n'y a personne d'autre, la plongée reste sans chef, ce que la fiche signale.
- Charger une équipe donne aussi son chef ; si elle n'en a pas, la plongée garde le sien.
- La persona et son avatar ne partent du serveur que pour ceux qui y ont droit : le plongeur, et l'opérateur du lancement à la clôture. Pendant la préparation, personne d'autre ne les voit.
- Le journal, le compte rendu et le lien de partage disent les vrais noms ; les anciennes plongées aussi.
- Le portrait d'un joueur est celui du jeu, trouvé par son nom ; à défaut, son initiale.
- Reprise des données : deux postes ordinaires, le premier reste ; opérateur et autre chose, l'opérateur reste ; plusieurs chefs, le premier arrivé.
- La migration laisse les colonnes de la persona lisibles par le rôle de l'app, pour que la version précédente puisse encore tourner. Une migration suivante pourra retirer ce droit.

## Listes et panneaux (décidés le 2026-12-27)

- Le catalogue, les plongeurs et les plongées se trient par colonne ; l'adresse garde le tri. À valeur égale, l'ordre des noms ; les lignes sans valeur restent en bas dans les deux sens. Les plongées restent groupées par état et se trient dans chaque groupe.
- Une fiche ouverte est dans l'adresse (`?programme=`, `?plongeur=`), sur n'importe quelle page. Revenir en arrière la ferme, et la fermer revient en arrière : on ne la retrouve pas au retour suivant. Pendant le direct, elle s'ouvre sous le chronomètre et les alertes, qui restent en vue. Les anciens liens `/programmes/<id>` et `/plongeurs/<id>` ouvrent la liste avec la fiche.
- Choisir une équipe pour une plongée montre ses membres et leurs postes, et qui est déjà là.

## Équipes et invitations (décidés le 2026-12-27)

- Une équipe type devient une équipe : un groupe mené par son créateur, seul à le modifier et à préparer des plongées avec. Ses membres la lisent et peuvent la quitter ; ils restent alors dans les plongées où ils sont déjà.
- Chaque membre accepte l'équipe une fois, même s'il fait confiance à son créateur. Reprise des données : les membres des équipes types existantes reçoivent une invitation, sauf leur propriétaire.
- Charger une équipe fait entrer ceux qui l'ont acceptée. Ceux qui n'ont pas encore répondu à l'équipe reçoivent une invitation à la plongée, avec leur poste ; ceux qui ont refusé l'équipe sont laissés tranquilles.
- Une invitation à une plongée montre le nom, la date, l'objectif et les participants, jamais le briefing ni les chargements. L'invité trouve son poste en acceptant ; si quelqu'un d'autre est devenu chef entre-temps, il garde son poste sans le rôle de chef.
- Qui est dans la liste de confiance de l'invité l'ajoute sans attendre. L'app ne dit à personne qu'il est dans une liste, mais un ajout immédiat le laisse deviner.
- « Rejoindre en cours » est un réglage de la plongée, éteint au départ, que le créateur, le chef et l'opérateur changent quand ils veulent. Éteint, une invitation envoyée avant le lancement ne vaut plus après ; la rallumer la rend valable. Une fois la plongée lancée, le réglage le dit ainsi, et ne parle plus d'un lancement à venir. Une invitation envoyée pendant la plongée vaut jusqu'à la clôture.
- Un refus se voit de ceux qui organisent, qui peuvent inviter de nouveau ou retirer l'invitation. Les autres membres ne voient pas les invitations.
- Un administrateur lit toutes les équipes, sans les modifier.

## Profils et fiches (décidés le 2026-12-27)

- Les profils remplacent les spécialités et le bonus d'équipement. Reprise des données : le bonus et la première spécialité hors chef deviennent un « Profil principal », favori et sans programme.
- Il y a toujours un favori dès qu'il y a un profil : le premier créé, puis celui qu'on désigne. S'il est supprimé, le plus ancien des autres le remplace.
- En entrant dans une plongée, un plongeur prend son profil pour le poste prévu, le favori d'abord s'il en a plusieurs, sinon son favori. Un poste changé avant le lancement change le profil de même.
- Un chargement retouché à la main n'est jamais remplacé sans demander : ni par un changement de poste, ni par une correction du profil. Resté tel quel, il suit son profil dans les plongées à venir. Le bonus d'équipement, lui, suit toujours.
- Un programme repris par son auteur reste dans le profil, signalé, mais n'entre plus dans les plongées.
- Dans une plongée, l'équipe voit toujours ce que chacun emporte ; elle ne voit ni le nom des profils, ni les autres chargements.
- L'opérateur modifie la fiche et les profils des plongeurs de sa plongée, de leur arrivée à la clôture, même pour créer la fiche. Avant le lancement, il ne voit pas la persona et ne peut pas l'écrire : elle est donc facultative.
- Une fiche corrigée pendant une plongée y compte aussitôt : persona, stockage et CPU. Avant, elle était figée au lancement.
- Les modifications d'un administrateur ne se lisent que par les administrateurs.

## Observation (décidée le 2026-12-27)

- Un observateur est invité par le créateur, le chef ou l'opérateur, et accepte comme un plongeur ; qui est dans sa liste de confiance l'ajoute sans attendre. Son invitation vaut jusqu'à la clôture, même si « Rejoindre en cours » est éteint.
- Il lit ce que lit l'équipe, sous les vrais noms, avant, pendant et après la plongée. Il ne fait rien d'autre que cesser d'observer.
- Personne n'est à la fois plongeur et observateur : un observateur qui accepte de plonger cesse d'observer.
- Il y a un lien par plongée, éteint au départ. Il peut être créé dès la préparation : avant le lancement, il dit seulement que la plongée n'a pas commencé, sans même son nom.
- Pendant la plongée, le lien montre l'équipe, les PV, les programmes, le timer et le journal. L'objectif n'y apparaît qu'avec le compte rendu, comme avant ; le briefing jamais.
- Rouvrir une plongée ne coupe plus le lien : il montre de nouveau le direct. Avant, il ne valait qu'après la clôture.
- Une page ouverte par le lien se met à jour toutes les deux secondes, et passe d'elle-même au compte rendu.

## Issue d'une plongée (décidée le 2026-12-28)

- Une plongée clôturée porte une issue : réussite (l'objectif est atteint), réussite partielle (une partie seulement), échec (tenté, mais manqué), repli (l'équipe est sortie d'elle-même avant d'aboutir), interrompue (cause extérieure : panne, absence) ou sans objectif (exploration, entraînement).
- Elle se choisit dans la fenêtre de clôture, sans y être obligé. Sinon, le bilan affiche « Issue à préciser ».
- Le créateur, le chef et l'opérateur la donnent ou la corrigent ensuite dans le bilan, quand ils veulent. Toute l'équipe et les lecteurs du lien la voient ; la liste des plongées aussi, quand elle est connue.
- Rouvrir la plongée efface l'issue : elle est à redonner à la clôture suivante.

## Alertes et premiers pas (décidés le 2026-12-28)

- Un plongeur à 0 PV marque tout son panneau, pas seulement la pastille. À côté du timer, l'écran nomme qui est à 0 PV et qui dépasse son CPU, jusqu'à deux noms, puis « +1 » ; un nom mène au panneau. Pour l'opérateur, le vrai nom suit la persona, puisque le journal ne connaît que lui. La barre du téléphone montre « CPU +1 » sous le nom. Une alerte qui apparaît ne déplace rien.
- Les mêmes alertes passent devant le nom de la plongée dans le titre de l'onglet : elles se lisent quand DeepDive est derrière le jeu. Aucun son.
- Le direct signale les programmes non validés et donne accès aux fiches que le lecteur a le droit d'ouvrir, par un bouton à côté du nom : le nom reste l'interrupteur. Un lien de partage n'ouvre aucune fiche, seulement le lexique.
- Retirer un programme actif se dit « Couper et retirer ». Le dernier retrait s'annule tant que la fenêtre est ouverte : le programme revient à sa place, et reprend s'il était actif. Un programme personnel que l'opérateur ne peut pas lire est signalé avant : il ne pourrait pas le remettre.
- Avant de lancer, l'app nomme les plongeurs invités qui n'ont pas répondu et propose « Rejoindre en cours » sur place. Elle nomme aussi qui n'a pas de poste, pas de fiche, rien d'embarqué ou pas assez de CPU pour un programme embarqué. Rien de cela n'empêche de lancer.
- En préparation et dans un profil, le dernier retrait d'un programme s'annule aussi, sauf s'il est personnel à quelqu'un d'autre.
- Ce qui se perd pour de bon se confirme par un bouton rouge ; « Revenir à la préparation » et « Supprimer la plongée » viennent en dernier dans leur menu, après un trait.
- Le choix des programmes montre une ligne de leur effet, ou de leur description si l'auteur n'a pas écrit d'effet. La recherche lit les deux.
- Un invité qui ouvre l'adresse de la plongée y trouve l'invitation et y répond. Tant qu'il n'a ni fiche ni programme embarqué, « Pour être prêt » lui montre ses trois étapes (fiche, programmes, poste), la première à faire en bouton.
- Un lexique explique les mots de l'app (UBA, stockage, CPU, classe, persona…). Il s'ouvre à côté de la page, depuis ces étapes, la fiche et le menu du compte.

## Plongée semblable et clavier (décidés le 2026-12-29)

- Depuis une plongée terminée, qui l'organise peut « Préparer une plongée semblable » : nom, objectif et briefing repris, date vide. L'équipe revient à ses postes, chacun avec les programmes de cette plongée, corrections comprises mais échanges exclus. Un programme que le plongeur n'a plus le droit d'utiliser n'est pas repris. Les observateurs non plus.
- Les invitations restent la règle : qui n'a pas l'organisateur dans sa liste de confiance est invité, et retrouve son chargement en acceptant.
- Pendant le direct, sur ordinateur, les touches 1 à 9 allument ou coupent un programme, B (blessure) ou − retire un PV, S (soin) ou + en rend un. Sur un clavier français, le − du haut est la touche 6 : c'est pour cela que B et S existent. Les touches agissent sur le dernier panneau utilisé, sinon sur le sien. Un rappel reste sous les panneaux, avec « Désactiver », retenu par le navigateur.
- Le choix des programmes se filtre aussi par classe et par « Tient dans ce qui reste ». Ce second filtre n'interdit rien : on peut toujours dépasser.
- Une équipe et un profil s'enregistrent d'un bloc, contrairement à une plongée : « Modifications non enregistrées » le rappelle au-dessus du bouton.

## Direct derrière le jeu et choix au clavier (décidés le 2026-12-30)

- Onglet caché, le direct continue de se lire toutes les 2 secondes : le titre de l'onglet dit vrai derrière le jeu.
- Un programme garde sa touche pendant toute la plongée. Celui qui entre prend la place de celui qui sort ; une place vide le reste. L'ordre est retenu par l'onglet, pas par la base.
- Dans un menu déroulant qui enregistre de lui-même (poste, profil, issue), les flèches visent, Entrée ou la sortie du champ valide, Échap annule. À la souris, le choix s'enregistre tout de suite.
- La préparation s'ouvre sur « Prêts : 3 sur 4 » : une ligne par personne, avec ce qui lui manque, qui mène à sa carte. Elle remplace « À vérifier ». Un opérateur ou un chef à désigner est un « Reste à faire », pas une alerte. Le lancement garde ses alertes.
- Pendant le direct, l'objectif et le briefing se corrigent dans une fenêtre, sans quitter l'écran.
- « Refuser » une invitation et « Ne plus observer » s'annulent pendant 6 secondes. Changer de page les envoie ; fermer l'onglet ne les envoie pas.

## Sur téléphone (décidé le 2026-12-28)

- Pendant le direct, la bascule « Mon panneau / Équipe » et « Organiser » restent en bas, sous le pouce. « Clôturer la plongée » est la première entrée d'« Organiser », la plus loin du pouce, et se confirme : il ne se touche pas par mégarde. Sur ordinateur, le bouton reste dans l'en-tête.
- Dans « Mon panneau », les PV se notent aussi en bas, sous le pouce ; le panneau n'en montre que le chiffre.
- La barre du haut nomme toute l'équipe jusqu'à quatre plongeurs. Au-delà, elle nomme les trois plus en difficulté et compte les autres, avec ceux qui sont en alerte ; « 5 autres » déplie la liste.
- Toucher un plongeur dans la barre du haut mène à son panneau, juste sous la barre, quelle que soit la taille de l'équipe.
- Couché, le téléphone garde la place pour la plongée : le menu devient une colonne étroite, l'en-tête du direct tient sur une ligne. Une fenêtre basse sur ordinateur prend la même forme.
- Dans « Corriger le chargement », toucher le nom d'un programme déplie son effet en entier.
- Un téléphone reste allumé tant que le direct est affiché, aussi par le lien de partage. Si le navigateur refuse (batterie faible), il se met en veille comme d'habitude, sans message.
- Les dialogues s'ancrent en bas de l'écran et remontent au-dessus du clavier.
- Pour qui organise, seule l'invitation d'un plongeur vient avant les cartes de l'équipe ; les équipes enregistrées et les observateurs viennent après.
- La recherche reste visible en parcourant les programmes à emporter ; le stockage la rejoint quand le chargement a défilé. Sur ordinateur, le chargement entier reste à côté de la liste. Un profil se compose de la même façon. Dans le catalogue, les filtres se replient sous « Filtres », qui dit combien sont réglés.

## Seconde critique (décidé le 2026-12-31)

- Une connexion perdue se dit sur toutes les pages, en bas, avec l'heure de ce qui est affiché. Le direct garde son propre bandeau, posé par-dessus la page : rien ne bouge quand il vient ou s'en va.
- Dans le journal, qui a le droit de lire les personas lit « Persona (joueur) », sauf sur ses propres lignes. Sa propre alerte dit « vous ».
- Au clavier, ← et → passent d'un plongeur à l'autre dans la vue de l'équipe. Une fiche ouverte à côté du direct ne prend plus les touches.
- Un nom dans les alertes mène à son panneau, même depuis « Mon panneau » : la vue passe à l'équipe.
- Un membre déjà prêt tient sur une ligne, avec « Voir le chargement ». Sur téléphone, « Pour être prêt » passe avant le reste.
- Un plongeur dont la fiche n'a ni équipement ni profil l'apprend sur la plongée, avec le lien pour l'ajouter, qui ramène à la plongée.
- Une date passée est signalée, pas refusée.
- Dans la liste, une plongée clôturée sans issue porte « Issue à préciser », pour ceux qui l'organisent seulement.
- Retirer une invitation ou un observateur s'annule pendant six secondes. Ajouter un auteur à un programme se confirme : il a tous les droits.
