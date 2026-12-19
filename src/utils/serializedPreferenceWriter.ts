/** Serialize writes so rapid preference changes cannot finish out of order. */
export function createSerializedWriter<T>(write: (value: T) => Promise<void>): (value: T) => Promise<void> {
  let queue: Promise<void> = Promise.resolve();
  return (value: T) => {
    const operation = queue.catch(() => undefined).then(() => write(value));
    queue = operation;
    return operation;
  };
}
