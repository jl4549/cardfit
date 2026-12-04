import type { Profile } from '../engine/types';

/**
 * One-sentence persona beside the v2 phone: who this person is, no money figures.
 * The numbers live in the phone, so the side panel can never disagree with it.
 */
const BIOS: Record<string, string> = {
  jimmy: 'is a grad student on an RA stipend. He splits bigger buys into BNPL plans and loses track of what is due when.',
  sofia: 'just started her first full-time job. She pays her card off every month and wants to stop guessing what is left before payday.',
};

export function PersonaPanel({ profile }: { profile: Profile }) {
  return (
    <aside className="persona one" aria-label={`About ${profile.name}`}>
      <small className="persona-tag">{profile.tag}</small>
      <p>
        <b>{profile.name}</b> {BIOS[profile.key] ?? 'is trying CardFit with their own bank statement.'}
      </p>
    </aside>
  );
}
