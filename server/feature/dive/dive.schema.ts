import { z } from '@hono/zod-openapi';

import { DreadcastId } from '../../platform/fields.js';
import { DiveRoleSchema } from '../diver/diver.schema.js';
import { PROGRAM_SCOPES, PROGRAM_TYPES } from '../program/program.rules.js';
import {
  areMemberRoles,
  BRIEFING_MAX,
  DIVE_NAME_MAX,
  DIVE_OUTCOMES,
  MEMBER_ROLES_MAX,
  OBJECTIVE_MAX,
  PROGRAM_LOCATIONS,
  REPORT_MAX,
} from './dive.rules.js';

export const Location = z.enum(PROGRAM_LOCATIONS);
export const DiveOutcomeSchema = z.enum(DIVE_OUTCOMES);

/** The lead if they have it, then the place of a member. */
export const MemberRoles = z
  .array(DiveRoleSchema)
  .max(MEMBER_ROLES_MAX)
  .refine(areMemberRoles);

/** What the caller may do. */
export const DiveAccess = z.object({
  /** Team, places, briefing, clock. */
  manage: z.boolean(),
  /** The operator: every diver's programs, not only their own. */
  loadAll: z.boolean(),
  /** The creator. */
  remove: z.boolean(),
  /** Watches it, and is not in the team. */
  observe: z.boolean(),
});

/** A program a diver takes along, in its current version. */
export const DiveProgram = z
  .object({
    id: z.string(),
    location: Location,
    name: z.string(),
    type: z.enum(PROGRAM_TYPES),
    versionLabel: z.string(),
    class: z.number(),
    classMin: z.number().nullable(),
    classMax: z.number().nullable(),
    variableCpu: z.boolean(),
    scope: z.enum(PROGRAM_SCOPES).nullable(),
    validated: z.boolean(),
    /** false: its author took it back from this diver. */
    usable: z.boolean(),
    /** The caller may open its sheet. */
    readable: z.boolean(),
  })
  .openapi('DiveProgram');
export type DiveProgram = z.infer<typeof DiveProgram>;

export const DiveMember = z
  .object({
    dreadcastId: z.string(),
    name: z.string(),
    roles: z.array(DiveRoleSchema),
    /** null: the player has no sheet, their storage is unknown. */
    diver: z
      .object({
        naturalUba: z.number(),
        /** Of that profile, their favorite otherwise. */
        equipmentUba: z.number(),
      })
      .nullable(),
    /**
     * What their loadout started from: told to the diver, the operator and
     * the admins. null: none, or not the caller's to know.
     */
    profile: z
      .object({ id: z.string(), name: z.string(), isFavorite: z.boolean() })
      .nullable(),
    /** Empty for an operator. */
    programs: z.array(DiveProgram),
  })
  .openapi('DiveMember');
export type DiveMember = z.infer<typeof DiveMember>;

/** expired: sent before the launch, and the dive takes no latecomer. */
export const INVITATION_STATUSES = ['pending', 'expired', 'declined'] as const;

/** Someone asked to come, who is not in the team. */
export const DiveGuest = z
  .object({
    dreadcastId: z.string(),
    name: z.string(),
    /** Places they get when they accept. */
    roles: z.array(DiveRoleSchema),
    /** Asked to watch, not to dive. */
    isObserver: z.boolean(),
    status: z.enum(INVITATION_STATUSES),
  })
  .openapi('DiveGuest');
export type DiveGuest = z.infer<typeof DiveGuest>;

/** Someone who watches the dive. */
export const DiveObserver = z.object({
  dreadcastId: z.string(),
  name: z.string(),
});

export const DiveDetail = z
  .object({
    id: z.string(),
    name: z.string(),
    /** null: the date is still to be set. */
    scheduledAt: z.string().nullable(),
    objective: z.string(),
    briefing: z.string(),
    creator: z.object({ dreadcastId: z.string(), name: z.string() }).nullable(),
    updatedAt: z.string(),
    /** null: still being prepared. */
    startedAt: z.string().nullable(),
    /** null: not closed. */
    endedAt: z.string().nullable(),
    /** How it turned out. null: not closed, or nobody said. */
    outcome: DiveOutcomeSchema.nullable(),
    report: z.string(),
    /** Whoever holds the link reads it: the whole team is told. */
    isShared: z.boolean(),
    /** Secret of the link, for those who run the dive. */
    shareToken: z.string().nullable(),
    access: DiveAccess,
    /** Invitations sent before the launch still hold after it. */
    lateJoin: z.boolean(),
    members: z.array(DiveMember),
    /** Told to those who run the dive. */
    guests: z.array(DiveGuest),
    /** In the order they came. */
    observers: z.array(DiveObserver),
  })
  .openapi('DiveDetail');
export type DiveDetail = z.infer<typeof DiveDetail>;

export const DiveSummary = z
  .object({
    id: z.string(),
    name: z.string(),
    scheduledAt: z.string().nullable(),
    objective: z.string(),
    startedAt: z.string().nullable(),
    endedAt: z.string().nullable(),
    outcome: DiveOutcomeSchema.nullable(),
    /** The caller created it, is in the team or watches it. */
    isOwn: z.boolean(),
    /** They only watch it. */
    isObserved: z.boolean(),
    /** They run it, whatever their place in the team. */
    isCreator: z.boolean(),
    members: z.array(
      z.object({
        dreadcastId: z.string(),
        name: z.string(),
        roles: z.array(DiveRoleSchema),
      }),
    ),
  })
  .openapi('DiveSummary');
export type DiveSummary = z.infer<typeof DiveSummary>;

export const DivesResponse = z.object({ dives: z.array(DiveSummary) });
export const DiveResponse = z.object({ dive: DiveDetail });

const DivePayload = z.object({
  name: z.string().trim().min(1).max(DIVE_NAME_MAX),
  scheduledAt: z.iso.datetime({ offset: true }).nullable(),
  objective: z.string().trim().max(OBJECTIVE_MAX),
  briefing: z.string().trim().max(BRIEFING_MAX),
});

export const CreateDivePayload = DivePayload.extend({
  /** Team to start from; null: the creator alone. */
  crewId: z.uuid().nullable(),
  /** Dive to start from instead: its team, and what each took along. */
  sourceId: z.uuid().optional(),
}).refine(({ crewId, sourceId }) => crewId === null || !sourceId, {
  message: 'A team or a dive to start from, not both',
});
export type CreateDivePayload = z.infer<typeof CreateDivePayload>;

export const UpdateDivePayload = DivePayload.extend({
  /** What the form was filled from: refused if it changed since. */
  updatedAt: z.iso.datetime({ offset: true }),
});
export type UpdateDivePayload = z.infer<typeof UpdateDivePayload>;

export const ReportPayload = z.object({
  report: z.string().trim().max(REPORT_MAX),
  /** Same guard as UpdateDivePayload. */
  updatedAt: z.iso.datetime({ offset: true }),
});
export type ReportPayload = z.infer<typeof ReportPayload>;

export const OutcomePayload = z.object({
  /** null: back to nobody having said. */
  outcome: DiveOutcomeSchema.nullable(),
});
/** Said on closing, or later. */
export const EndQuery = z.object({ outcome: DiveOutcomeSchema.optional() });

export const AddMemberPayload = z.object({ dreadcastId: DreadcastId });
export const RolesPayload = z.object({
  roles: MemberRoles,
  /** Who takes the lead when this member gives it up. */
  successor: DreadcastId.optional(),
});
export const LeaveQuery = RolesPayload.pick({ successor: true });
export const ApplyCrewPayload = z.object({ crewId: z.uuid() });
export const LateJoinPayload = z.object({ lateJoin: z.boolean() });
export const ApplyProfilePayload = z.object({ profileId: z.uuid() });
export const LoadPayload = z.object({ location: Location });

/** Programs both the diver can take and the caller can see. */
export const UsableProgramsResponse = z.object({
  programIds: z.array(z.string()),
});
