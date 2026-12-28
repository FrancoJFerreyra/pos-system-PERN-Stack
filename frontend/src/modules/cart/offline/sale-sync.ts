import {
  listQueuedSales,
  rejectQueuedSale,
  removeQueuedSale,
} from "./sale-queue";
import type { QueuedSale } from "./sale-queue.types";

/** Sends one sale; rejects with the request error when the server does not accept it. */
export type SendSale = (sale: QueuedSale) => Promise<unknown>;

export type SyncResult = {
  sent: number;
  /** Refused by the server and kept, marked, for someone to resolve. */
  rejected: number;
  /** The run stopped early because the server could not be reached or is busy. */
  interrupted: boolean;
};

type Failure = { status?: number; name?: string };

const readFailure = (error: unknown): Failure => {
  const { response } = error as {
    response?: { status?: number; data?: { name?: string } };
  };
  return { status: response?.status, name: response?.data?.name };
};

/** No answer, or one that says "try later": the sale itself was not judged. */
const isTransient = ({ status }: Failure) =>
  status === undefined || status === 429 || status >= 500;

let running: Promise<SyncResult> | null = null;

/**
 * Sends the cashier's queued sales, the one charged first first. Asked again
 * while a run is going, it joins that run: sending twice would be harmless,
 * since the server stores a `clientId` once, but wasteful.
 */
export const syncQueuedSales = (
  userId: number,
  send: SendSale,
): Promise<SyncResult> => {
  running ??= run(userId, send).finally(() => {
    running = null;
  });
  return running;
};

const run = async (userId: number, send: SendSale): Promise<SyncResult> => {
  const result: SyncResult = { sent: 0, rejected: 0, interrupted: false };
  const queued = await listQueuedSales();
  // Another cashier's sales wait for them: the server only takes a sale from its seller.
  const mine = queued.filter(
    (sale) => sale.userId === userId && !sale.rejection,
  );

  for (const sale of mine) {
    try {
      await send(sale);
    } catch (error) {
      const failure = readFailure(error);
      if (isTransient(failure)) {
        result.interrupted = true;
        break;
      }
      await rejectQueuedSale(
        sale.clientId,
        failure.name ?? `HTTP ${failure.status}`,
      );
      result.rejected += 1;
      continue;
    }
    await removeQueuedSale(sale.clientId);
    result.sent += 1;
  }
  return result;
};
