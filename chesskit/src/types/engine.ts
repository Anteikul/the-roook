export interface EngineWorker {
  isReady: boolean;
  pending?: { done: Promise<string[]>; searching: boolean };
  uci(command: string): void;
  listen: (data: string) => void;
  terminate: () => void;
}

export interface WorkerJob {
  commands: string[];
  finalMessage: string;
  onNewMessage?: (messages: string[]) => void;
  resolve: (messages: string[]) => void;
}
