import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

export function handleFarmClubRequest(req: IncomingMessage, res: ServerResponse): Promise<void>;
export function farmClubDevPlugin(): Plugin;
export function membershipFingerprint(mobile: string): string;
