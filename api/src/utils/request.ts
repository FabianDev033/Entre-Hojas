import { HttpError } from "./http-error.js";

export const parseId = (value: string | string[] | undefined, name = "id"): number => {
  if (typeof value !== "string") {
    throw new HttpError(400, `${name} must be a single value.`);
  }
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) {
    throw new HttpError(400, `${name} must be a positive integer.`);
  }
  return id;
};
