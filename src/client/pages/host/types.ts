import type { HostOp } from "../../../shared/types.ts";

export type OpFn = (o: HostOp) => Promise<void>;
