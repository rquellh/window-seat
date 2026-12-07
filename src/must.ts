/** A value that has to be there, such as an item at an index known to be in the list. Throws if it is not. */
export function must<T>(value: T): NonNullable<T> {
  if (value === undefined || value === null) {
    throw new Error('Something that has to be there is missing.');
  }
  return value;
}
