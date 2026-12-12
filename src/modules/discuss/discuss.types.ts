export const CHANNEL_TYPES = ["public", "private", "direct"] as const;
export type DiscussChannelType = (typeof CHANNEL_TYPES)[number];

export const CHANNEL_TYPE_LABELS: Record<DiscussChannelType, string> = {
  public: "Public Channel",
  private: "Private Channel",
  direct: "Direct Message",
};

export const REF_MODULES = ["none", "project", "document", "ticket"] as const;
export type DiscussRefModule = (typeof REF_MODULES)[number];

export interface DiscussChannelDTO {
  id: string;
  channelCode: string;
  name: string;
  slug: string;
  channelType: DiscussChannelType;
  topic: string;
  linkedProjectId: string | null;
  linkedProjectCode: string | null;
  memberCount: number;
  messageCount: number;
  lastMessageAt: string | null;
  createdByName: string;
  createdAt: string;
}

export interface DiscussMessageDTO {
  id: string;
  channelId: string;
  authorId: string;
  authorName: string;
  authorDepartment: string;
  body: string;
  isPinned: boolean;
  refModule: DiscussRefModule;
  refCode: string | null;
  refLabel: string | null;
  createdAt: string;
  updatedAt: string;
}
