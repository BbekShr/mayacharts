import { validateSpec } from "./validate.ts";

/**
 * The full text of the spec error `render(spec)` throws, or "" when validation passes (an error
 * from drawing, such as too-many-marks, already carries its text). dist/errors.js is this file
 * built without the message stripping that index.js and element.js get, so the element loads it
 * only when a spec is invalid.
 */
export const explain = (spec: unknown): string => {
  try {
    validateSpec(spec);
  } catch (e) {
    if (e instanceof Error) return e.message;
  }
  return "";
};
