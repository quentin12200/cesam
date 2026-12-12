export interface BullPickerIdentity {
  nupere: string;
  nopere: string | null;
  traper: string | null;
}

function textKey(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toUpperCase();
}

function numberKey(value: string) {
  return textKey(value).replace(/[\s.-]/g, "");
}

export function bullNumbers(bull: BullPickerIdentity) {
  const ref = numberKey(bull.nupere);
  const number = /^(?:[A-Z]{2})?\d{8,15}$/.test(ref) ? ref : null;
  return { number, work: bull.traper?.trim() || (number ? null : /^\d{1,7}$/.test(ref) ? ref : null) };
}

export function bullPickerMatches(bull: BullPickerIdentity, query: string) {
  const term = textKey(query);
  if (!term) return true;
  if (textKey(bull.nopere ?? "").startsWith(term)) return true;
  const numberTerm = numberKey(term);
  if (!numberTerm) return false;
  const { number, work } = bullNumbers(bull);
  const ref = bull.nupere.startsWith("A_COMPLETER_") ? "" : numberKey(bull.nupere);
  const explicitWork = numberKey(work ?? "");
  return ref.startsWith(numberTerm) || explicitWork.startsWith(numberTerm)
    || Boolean(number && (number.replace(/^[A-Z]{2}/, "").startsWith(numberTerm)
      || (!explicitWork && number.slice(-4).startsWith(numberTerm))));
}
