/** Moves to the first field in error, once React has marked them. */
export const focusFirstError = (form: HTMLElement): void => {
  requestAnimationFrame(() => {
    form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  });
};
