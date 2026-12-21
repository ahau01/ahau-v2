/**
 * The profile client. With dev-connection.ts, which gets it connected
 * outside a launcher, this module is the only code that talks to Holochain
 * about profiles. Screens use it, never a zome call directly.
 *
 * Identity is the conductor's agent key. There is no login here: `appToken`
 * lets this process reach one installed hApp on the local conductor; it is
 * not a person's credential and not a session.
 */

import type { AppConnection } from '../holochain/app-connection.js'

/**
 * A person's own account of themselves, as they see it. Not the canonical
 * record of them. `personal` is stored privately on their own source chain;
 * everything else is public to the network.
 */
export interface Profile {
  /** First name / known as. */
  name: string
  /** 1 for the eldest. */
  birthOrder: number | null
  gender: Gender | null
  fullName: string | null
  /** Also known as. */
  altNames: string[]
  /** `YYYY`, `YYYY-MM` or `YYYY-MM-DD`. */
  dateOfBirth: string | null
  placeOfBirth: string | null
  /** About. */
  description: string | null
  profession: string | null
  skills: string[]
  /** Places of education. */
  education: string[]
  personal: PersonalInformation
}

/**
 * The genders the app offers. A conductor test checks the profiles
 * integrity zome (its `Gender` enum) keeps each one, but not that the zome
 * has no others. `unknown` is an answer the person chose, unlike `null` (no
 * answer).
 */
export const GENDERS = ['male', 'female', 'other', 'unknown'] as const
export type Gender = typeof GENDERS[number]

/** Contact details kept on the person's own chain, never published. */
export interface PersonalInformation {
  email: string | null
  phone: string | null
  address: string | null
  postcode: string | null
  city: string | null
  country: string | null
}

/** What to save: a name, plus whichever other fields the person filled in. */
export type NewProfile = Partial<Omit<Profile, 'personal'>> & {
  name: string
  personal?: Partial<PersonalInformation>
}

/**
 * The zome's refusal of an order of birth below 1 (BIRTH_ORDER_INVALID in
 * the profiles integrity zome). The form checks the same rule before saving
 * and shows this same text; a conductor test keeps the two equal.
 */
export const BIRTH_ORDER_INVALID = 'Order of birth must be a whole number, from 1'

/**
 * The zome's refusal of a second profile for one agent key
 * (ALREADY_HAS_PROFILE in the profiles integrity zome). The pretend client
 * gives the same reason; a conductor test keeps the two equal.
 */
export const ALREADY_HAS_PROFILE = 'This agent already has a profile'

/** The coordinator refuses to change a profile that has not been created. */
export const NO_PROFILE_TO_UPDATE = 'This agent has nothing of that kind to change yet'

/**
 * The profile a NewProfile saves as: unfilled fields empty, as the zome
 * stores them. Conductor tests compare what the zome reads back with this,
 * so these defaults can't drift from the zome's `#[serde(default)]`.
 */
export function completeProfile (input: NewProfile): Profile {
  return {
    birthOrder: null,
    gender: null,
    fullName: null,
    altNames: [],
    dateOfBirth: null,
    placeOfBirth: null,
    description: null,
    profession: null,
    skills: [],
    education: [],
    ...input,
    personal: {
      email: null,
      phone: null,
      address: null,
      postcode: null,
      city: null,
      country: null,
      ...input.personal
    }
  }
}

export type ProfileFailure = { status: 'failed', reason: string }

export type CreateProfileResult =
  | { status: 'created', profile: Profile }
  | ProfileFailure

export type UpdateProfileResult =
  | { status: 'updated', profile: Profile }
  | ProfileFailure

export type Readiness =
  | { status: 'ready' }
  | ProfileFailure

export interface ProfileClient {
  /** Wait until Holochain is reachable, or report that it failed to start. */
  waitUntilReady (): Promise<Readiness>
  /** This agent's profile, or null if they haven't created one yet. */
  getMyProfile (): Promise<Profile | null>
  /** Save this agent's profile. Each agent key has one profile. */
  createMyProfile (profile: NewProfile): Promise<CreateProfileResult>
  /** Add a version of this agent's existing profile. */
  updateMyProfile (profile: NewProfile): Promise<UpdateProfileResult>
}

/** The installed hApp, and the role and zome within it that hold profiles. */
export const APP_ID = 'ahau'
export const ROLE = 'ahau'
export const ZOME = 'profiles'
/** Every profiles zome function this client calls; grants list exactly these. */
export const PROFILE_FUNCTIONS = ['get_my_profile', 'create_my_profile', 'update_my_profile'] as const
type ProfileFunction = typeof PROFILE_FUNCTIONS[number]

export function createProfileClient (connection: AppConnection): ProfileClient {
  async function callProfiles<T> (fnName: ProfileFunction, payload: unknown): Promise<T> {
    return await connection.callZome<T>({ role_name: ROLE, zome_name: ZOME, fn_name: fnName, payload })
  }

  return {
    async waitUntilReady () { return await connection.waitUntilReady() },

    async getMyProfile () {
      return await callProfiles<Profile | null>('get_my_profile', null)
    },
    async createMyProfile (profile) {
      try {
        const saved = await callProfiles<Profile>('create_my_profile', profile)
        return { status: 'created', profile: saved }
      } catch (err) {
        return { status: 'failed', reason: plainReason(err) }
      }
    },
    async updateMyProfile (profile) {
      try {
        const saved = await callProfiles<Profile>('update_my_profile', profile)
        return { status: 'updated', profile: saved }
      } catch (err) {
        return { status: 'failed', reason: plainReason(err) }
      }
    },

  }
}

/** A validation rejection's own message, without Holochain's wrapping. */
function plainReason (err: unknown): string {
  const message = errorMessage(err)
  return /Validation failed while committing: (.*)$/s.exec(message)?.[1] ?? message
}

function errorMessage (err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}
