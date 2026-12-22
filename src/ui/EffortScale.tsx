import { EFFORT_BANDS, effortBand, RESERVE_TO_EFFORT } from '../engine/effort';

/** Repères de l'échelle d'effort. La ligne de la note choisie (ou de l'effort visé) est mise en évidence. */
export function EffortScale({ value }: { value?: number }) {
  const current = value == null ? undefined : effortBand(value);
  return (
    <table class="effort">
      <tbody>
        {EFFORT_BANDS.map((b) => (
          <tr class={b === current ? 'on' : ''}>
            <th scope="row">{b.from === b.to ? b.from : `${b.from}-${b.to}`}</th>
            <td><b>{b.label}</b> · {b.talk}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Aide pour les séances avec des séries de force, où le souffle renseigne mal sur l'effort. */
export function StrengthHint() {
  return (
    <details class="effort-more">
      <summary>Repère pour les séries de force</summary>
      <p class="muted">Compte les répétitions que tu pouvais encore faire à la fin d’une série. Ce repère vaut pour une série, pas pour toute la séance.</p>
      <table class="effort">
        <thead><tr><th scope="col">En réserve</th><th scope="col">Effort de la série</th></tr></thead>
        <tbody>{RESERVE_TO_EFFORT.map((r) => <tr><td>{r.reserve}</td><td>{r.effort}/10</td></tr>)}</tbody>
      </table>
    </details>
  );
}
