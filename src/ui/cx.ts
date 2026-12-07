/** Join class names, skipping falsy values. */
export const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(' ');
