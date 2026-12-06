/** The red star after a required field's label. Screen readers get the word instead, since the star alone says nothing. */
export function RequiredMark({ word }: { word: string }) {
  return (
    <>
      <span aria-hidden="true" className="ms-0.5 font-bold text-danger">
        *
      </span>
      <span className="sr-only"> ({word})</span>
    </>
  );
}
