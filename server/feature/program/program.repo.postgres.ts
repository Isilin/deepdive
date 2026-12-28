import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

import { withUser, type Caller, type Db, type Tx } from '../../db/client.js';
import { decodeRows, single } from '../../db/rows.js';
import {
  player,
  program,
  program_author,
  program_grant,
  program_version,
} from '../../db/schema.js';
import {
  conflict,
  forbidden,
  notFound,
  unprocessable,
} from '../../platform/http-errors.js';
import type { ProgramRepo } from './program.repo.js';
import {
  ProgramDetail,
  ProgramSummary,
  type AuthorEntry,
  type ProgramAuthor,
  type VersionPayload,
} from './program.schema.js';

const UNKNOWN_PROGRAM = 'Programme introuvable.';

const decodeSummaries = decodeRows(z.array(ProgramSummary));
const decodeDetail = decodeRows(ProgramDetail);

const VERSION_COLUMNS = {
  class: program_version.class,
  classMin: program_version.class_min,
  classMax: program_version.class_max,
  variableCpu: program_version.variable_cpu,
  scope: program_version.scope,
  description: program_version.description,
  effect: program_version.effect,
  validated: program_version.validated,
};

const toVersionRow = (version: VersionPayload) => ({
  label: version.label,
  changes: version.changes,
  class: version.class,
  class_min: version.classMin,
  class_max: version.classMax,
  variable_cpu: version.variableCpu,
  scope: version.scope,
  description: version.description,
  effect: version.effect,
  usage: version.usage,
  validated: version.validated,
});

const authorsOf = async (tx: Tx, id?: string) => {
  const rows = await tx
    .select({
      programId: program_author.program_id,
      name: sql<string>`coalesce(${player.name}, ${program_author.name})`,
      dreadcastId: program_author.player_id,
    })
    .from(program_author)
    .leftJoin(player, eq(player.dreadcast_id, program_author.player_id))
    .where(id === undefined ? undefined : eq(program_author.program_id, id))
    .orderBy(asc(program_author.position));
  const byProgram = new Map<string, ProgramAuthor[]>();
  for (const { programId, name, dreadcastId } of rows) {
    const authors = byProgram.get(programId) ?? [];
    authors.push({ name, dreadcastId });
    byProgram.set(programId, authors);
  }
  return byProgram;
};

/** Programs the caller may see, each with its current version. */
const summaries = async (tx: Tx, caller: Caller, id?: string) => {
  const rows = await tx
    .select({
      id: program.id,
      name: program.name,
      type: program.type,
      visibility: program.visibility,
      versionNumber: program_version.number,
      versionLabel: program_version.label,
      ...VERSION_COLUMNS,
    })
    .from(program)
    .innerJoin(
      program_version,
      and(
        eq(program_version.program_id, program.id),
        eq(
          program_version.number,
          sql`(SELECT max(v.number) FROM ${program_version} v WHERE v.program_id = ${program.id})`,
        ),
      ),
    )
    .where(id === undefined ? undefined : eq(program.id, id))
    .orderBy(sql`lower(${program.name})`, asc(program.id));
  const authors = await authorsOf(tx, id);
  const given = new Set(
    (
      await tx
        .select({ id: program_grant.program_id })
        .from(program_grant)
        .where(eq(program_grant.player_id, caller.dreadcastId))
    ).map((grant) => grant.id),
  );

  return decodeSummaries(
    rows.map((row) => {
      const programAuthors = authors.get(row.id) ?? [];
      const isAuthor = programAuthors.some(
        ({ dreadcastId }) => dreadcastId === caller.dreadcastId,
      );
      return {
        ...row,
        authors: programAuthors,
        relation: isAuthor
          ? 'author'
          : row.visibility === 'perso' && given.has(row.id)
            ? 'given'
            : null,
        canEdit:
          isAuthor || (caller.role === 'admin' && row.visibility === 'libre'),
      };
    }),
  );
};

const getSummary = async (tx: Tx, caller: Caller, id: string) => {
  const [summary] = await summaries(tx, caller, id);
  if (!summary) {
    throw notFound(UNKNOWN_PROGRAM);
  }
  return summary;
};

const requireEditor = async (tx: Tx, caller: Caller, id: string) => {
  const summary = await getSummary(tx, caller, id);
  if (!summary.canEdit) {
    throw forbidden('Seuls ses auteurs peuvent modifier ce programme.');
  }
  return summary;
};

const requireAuthor = async (tx: Tx, caller: Caller, id: string) => {
  const summary = await getSummary(tx, caller, id);
  if (summary.relation !== 'author') {
    throw forbidden('Seuls ses auteurs décident qui utilise ce programme.');
  }
  return summary;
};

const getDetail = async (tx: Tx, caller: Caller, id: string) => {
  const summary = await getSummary(tx, caller, id);
  const identity = single(
    await tx
      .select({
        imageUrl: program.image_url,
        sourceUrl: program.source_url,
        importKey: program.import_key,
      })
      .from(program)
      .where(eq(program.id, id)),
  );
  const versions = await tx
    .select({
      number: program_version.number,
      label: program_version.label,
      changes: program_version.changes,
      ...VERSION_COLUMNS,
      effect: program_version.effect,
      usage: program_version.usage,
      createdAt: program_version.created_at,
    })
    .from(program_version)
    .where(eq(program_version.program_id, id))
    .orderBy(desc(program_version.number));
  const grants =
    summary.relation === 'author'
      ? await tx
          .select({ dreadcastId: player.dreadcast_id, name: player.name })
          .from(program_grant)
          .innerJoin(player, eq(player.dreadcast_id, program_grant.player_id))
          .where(eq(program_grant.program_id, id))
          .orderBy(sql`lower(${player.name})`)
      : null;
  return decodeDetail({
    ...summary,
    imageUrl: identity.imageUrl,
    sourceUrl: identity.sourceUrl,
    imported: identity.importKey !== null,
    versions,
    grants,
  });
};

/** Names of these players; 422 when one does not exist. */
const playerNames = async (tx: Tx, ids: ReadonlyArray<string>) => {
  const rows =
    ids.length === 0
      ? []
      : await tx
          .select({ dreadcastId: player.dreadcast_id, name: player.name })
          .from(player)
          .where(inArray(player.dreadcast_id, [...ids]));
  if (rows.length !== ids.length) {
    throw unprocessable('Ce joueur n’existe pas dans DC DeepDive.');
  }
  return new Map(rows.map(({ dreadcastId, name }) => [dreadcastId, name]));
};

const touch = (tx: Tx, id: string) =>
  tx
    .update(program)
    .set({ updated_at: sql`now()` })
    .where(eq(program.id, id));

export const makeProgramRepo = (db: Db, caller: Caller): ProgramRepo => ({
  list: () => withUser(db, caller, (tx) => summaries(tx, caller)),

  get: (id) => withUser(db, caller, (tx) => getDetail(tx, caller, id)),

  create: (payload) =>
    withUser(db, caller, async (tx) => {
      const id = randomUUID();
      const names = await playerNames(tx, [caller.dreadcastId]);
      await tx.insert(program).values({
        id,
        name: payload.name,
        type: payload.type,
        visibility: payload.visibility,
        image_url: payload.imageUrl,
        source_url: payload.sourceUrl,
        created_by: caller.dreadcastId,
      });
      await tx.insert(program_author).values({
        id: randomUUID(),
        program_id: id,
        position: 0,
        name: names.get(caller.dreadcastId)!,
        player_id: caller.dreadcastId,
      });
      await tx.insert(program_version).values({
        program_id: id,
        number: 1,
        ...toVersionRow(payload.version),
      });
      return getDetail(tx, caller, id);
    }),

  update: (id, payload) =>
    withUser(db, caller, async (tx) => {
      const { versionNumber } = await requireEditor(tx, caller, id);
      if (versionNumber !== payload.versionNumber) {
        throw conflict(
          'Une nouvelle version est sortie entre-temps : rechargez la fiche avant de la corriger.',
          'STALE_VERSION',
        );
      }
      await tx
        .update(program)
        .set({
          name: payload.name,
          type: payload.type,
          image_url: payload.imageUrl,
          source_url: payload.sourceUrl,
          updated_at: sql`now()`,
        })
        .where(eq(program.id, id));
      await tx
        .update(program_version)
        .set(toVersionRow(payload.version))
        .where(
          and(
            eq(program_version.program_id, id),
            eq(program_version.number, versionNumber),
          ),
        );
      return getDetail(tx, caller, id);
    }),

  publish: (id, version) =>
    withUser(db, caller, async (tx) => {
      const { versionNumber } = await requireEditor(tx, caller, id);
      await tx.insert(program_version).values({
        program_id: id,
        number: versionNumber + 1,
        ...toVersionRow(version),
      });
      await touch(tx, id);
      return getDetail(tx, caller, id);
    }),

  setVisibility: (id, visibility) =>
    withUser(db, caller, async (tx) => {
      await requireAuthor(tx, caller, id);
      await tx
        .update(program)
        .set({ visibility, updated_at: sql`now()` })
        .where(eq(program.id, id));
    }),

  setAuthors: (id, authors) =>
    withUser(db, caller, async (tx) => {
      const { visibility } = await requireEditor(tx, caller, id);
      const isLinked = (
        author: AuthorEntry,
      ): author is { dreadcastId: string } => 'dreadcastId' in author;
      const linked = authors.filter(isLinked);
      if (
        linked.length === 0 &&
        !(caller.role === 'admin' && visibility === 'libre')
      ) {
        throw unprocessable(
          'Gardez au moins un auteur inscrit : sans lui, plus personne ne pourrait modifier ce programme.',
          'LAST_AUTHOR',
        );
      }
      const names = await playerNames(
        tx,
        linked.map(({ dreadcastId }) => dreadcastId),
      );
      const current = await tx
        .select()
        .from(program_author)
        .where(eq(program_author.program_id, id));

      // Additions come before removals: the caller may remove themselves,
      // and could not write any more after that.
      const kept = new Set<string>();
      for (const [position, author] of authors.entries()) {
        const existing = current.find((row) =>
          isLinked(author)
            ? row.player_id === author.dreadcastId
            : row.player_id === null && row.name === author.name,
        );
        if (existing) {
          kept.add(existing.id);
          await tx
            .update(program_author)
            .set({ position })
            .where(eq(program_author.id, existing.id));
        } else {
          await tx.insert(program_author).values({
            id: randomUUID(),
            program_id: id,
            position,
            name: isLinked(author)
              ? names.get(author.dreadcastId)!
              : author.name,
            player_id: isLinked(author) ? author.dreadcastId : null,
          });
        }
      }
      await touch(tx, id);
      const removed = current.filter((row) => !kept.has(row.id));
      if (removed.length > 0) {
        await tx.delete(program_author).where(
          inArray(
            program_author.id,
            removed.map((row) => row.id),
          ),
        );
      }
    }),

  give: (id, dreadcastId) =>
    withUser(db, caller, async (tx) => {
      const { authors } = await requireAuthor(tx, caller, id);
      await playerNames(tx, [dreadcastId]);
      if (authors.some((author) => author.dreadcastId === dreadcastId)) {
        throw unprocessable('Ce joueur est déjà auteur du programme.');
      }
      await tx
        .insert(program_grant)
        .values({ program_id: id, player_id: dreadcastId })
        .onConflictDoNothing();
    }),

  takeBack: (id, dreadcastId) =>
    withUser(db, caller, async (tx) => {
      await requireAuthor(tx, caller, id);
      await tx
        .delete(program_grant)
        .where(
          and(
            eq(program_grant.program_id, id),
            eq(program_grant.player_id, dreadcastId),
          ),
        );
    }),

  remove: (id) =>
    withUser(db, caller, async (tx) => {
      await requireEditor(tx, caller, id);
      await tx.delete(program).where(eq(program.id, id));
    }),

  unlinkedAuthors: () =>
    withUser(db, caller, async (tx) => {
      const rows = await tx
        .select({ name: program_author.name, program: program.name })
        .from(program_author)
        .innerJoin(program, eq(program.id, program_author.program_id))
        .where(
          and(
            isNull(program_author.player_id),
            eq(program.visibility, 'libre'),
          ),
        )
        .orderBy(
          sql`lower(${program_author.name})`,
          sql`lower(${program.name})`,
        );
      const programs = new Map<string, string[]>();
      for (const row of rows) {
        programs.set(row.name, [
          ...(programs.get(row.name) ?? []),
          row.program,
        ]);
      }
      return [...programs].map(([name, list]) => ({ name, programs: list }));
    }),

  linkAuthor: (name, dreadcastId) =>
    withUser(db, caller, async (tx) => {
      await playerNames(tx, [dreadcastId]);
      const rows = await tx
        .select({
          id: program_author.id,
          programId: program_author.program_id,
        })
        .from(program_author)
        .innerJoin(program, eq(program.id, program_author.program_id))
        .where(
          and(
            isNull(program_author.player_id),
            eq(program_author.name, name),
            eq(program.visibility, 'libre'),
          ),
        );
      for (const row of rows) {
        const [already] = await tx
          .select({ id: program_author.id })
          .from(program_author)
          .where(
            and(
              eq(program_author.program_id, row.programId),
              eq(program_author.player_id, dreadcastId),
            ),
          );
        // The player already signs this program: the bare name is a double.
        await (already
          ? tx.delete(program_author).where(eq(program_author.id, row.id))
          : tx
              .update(program_author)
              .set({ player_id: dreadcastId })
              .where(eq(program_author.id, row.id)));
      }
      return rows.length;
    }),
});
