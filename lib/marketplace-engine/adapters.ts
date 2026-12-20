import { getMarketplaceChannelStatus, REQUIRED_MARKETPLACE_CHANNELS, type RequiredMarketplaceChannel } from "./channels";
import { createSandboxListing, type SandboxListingInput } from "./listing";
import { synchronizeMarketplace } from "./sync";
import { engineFail } from "./result";
import type { MarketplaceEngineResult, SyncJobType } from "./types";

export interface SandboxChannelAdapter {
  channel: RequiredMarketplaceChannel;
  live: false;
  published: false;
  getStatus: () => ReturnType<typeof getMarketplaceChannelStatus>;
  createDraftListing: (input: Omit<SandboxListingInput, "channel">) => ReturnType<typeof createSandboxListing>;
  synchronize: (type?: SyncJobType) => ReturnType<typeof synchronizeMarketplace>;
}

function buildAdapter(channel: RequiredMarketplaceChannel): SandboxChannelAdapter {
  return {
    channel,
    live: false,
    published: false,
    getStatus: () => getMarketplaceChannelStatus(channel),
    createDraftListing: (input) => createSandboxListing({ ...input, channel }),
    synchronize: (type) => synchronizeMarketplace({ channel, type }),
  };
}

const adapters = new Map<RequiredMarketplaceChannel, SandboxChannelAdapter>(
  REQUIRED_MARKETPLACE_CHANNELS.map((channel) => [channel, buildAdapter(channel)])
);

export function getSandboxChannelAdapter(
  channel: string
): MarketplaceEngineResult<SandboxChannelAdapter> | SandboxChannelAdapter {
  const adapter = adapters.get(channel as RequiredMarketplaceChannel);
  if (!adapter) {
    return engineFail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${channel}`);
  }
  return adapter;
}

export function listSandboxChannelAdapters(): SandboxChannelAdapter[] {
  return REQUIRED_MARKETPLACE_CHANNELS.map((channel) => adapters.get(channel)!);
}

export const amazonAdapter = adapters.get("amazon")!;
export const ebayAdapter = adapters.get("ebay")!;
export const kauflandAdapter = adapters.get("kaufland")!;
export const allegroAdapter = adapters.get("allegro")!;
export const bolAdapter = adapters.get("bol")!;
export const cdiscountAdapter = adapters.get("cdiscount")!;
export const ottoAdapter = adapters.get("otto")!;
export const emagAdapter = adapters.get("emag")!;
export const skroutzAdapter = adapters.get("skroutz")!;
