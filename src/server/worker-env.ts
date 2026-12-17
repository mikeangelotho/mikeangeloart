import { AsyncLocalStorage } from "node:async_hooks";

export interface WorkerEnv {
  WEB3FORMS_ACCESS_KEY?: string;
  ASSETS?: { fetch(request: Request): Promise<Response> };
}

const storage = new AsyncLocalStorage<WorkerEnv>();

export function runWithWorkerEnv<T>(env: WorkerEnv, fn: () => T): T {
  return storage.run(env, fn);
}

export function currentWorkerEnv(): WorkerEnv | undefined {
  return storage.getStore();
}
